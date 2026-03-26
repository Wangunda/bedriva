require('dotenv').config({ quiet: true });

const packageJson = require('../package.json');
const bcrypt = require('bcryptjs');
const cors = require('cors');
const express = require('express');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { getCloudinaryConfig, uploadImageBuffer } = require('./cloudinary');
const { all, get, initializeDatabase, now, run } = require('./db');
const { JOB_TYPES, createBackgroundJobWorker } = require('./jobs');
const {
  buildPlace,
  calculateDistanceKm,
  getDriverLiveLocation,
  getLocationByKey,
  normalizeCoordinates,
  resolvePlaceFromKey,
  resolveStoredPlace,
} = require('./locations');
const { buildDirections, buildTripPreview, reverseGeocode, searchPlaces } = require('./maps');
const {
  buildCallbackUrl,
  initiateStkPush,
  isMpesaConfigured,
  parseStkCallback,
  queryStkStatus,
} = require('./mpesa');

const app = express();
const port = Number(process.env.BEDRIVA_API_PORT || 4000);
const jwtSecret = process.env.BEDRIVA_JWT_SECRET || 'bedriva-dev-secret-change-me';
const backendApiVersion = process.env.BEDRIVA_API_VERSION || '2026.03.20';
const minimumClientVersion =
  process.env.BEDRIVA_MIN_CLIENT_VERSION || packageJson.version || '1.0.0';
const backendCapabilities = [
  'auth.login.admin',
  'uploads.image',
  'maps.search',
  'maps.reverseGeocode',
  'maps.tripPreview',
  'drivers.location.write',
  'requests.tracking',
  'notifications.pushToken.write',
  'notifications.async',
  'receipts.async',
  'tripShares.async',
  'payouts.settlement.async',
  'jobs.background',
];

app.use(cors());
app.use(express.json({ limit: '2mb' }));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 6 * 1024 * 1024,
  },
});

function createHttpError(status, message) {
  const error = new Error(message);
  error.status = status;
  return error;
}

function asyncHandler(handler) {
  return (req, res, next) => {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

function ensureText(label, value) {
  const trimmed = String(value ?? '').trim();

  if (!trimmed) {
    throw createHttpError(400, `${label} is required.`);
  }

  return trimmed;
}

function normalizeKenyanPhone(phone) {
  const digits = String(phone ?? '').replace(/\s+/g, '');

  if (/^07\d{8}$/.test(digits)) {
    return `+254${digits.slice(1)}`;
  }

  if (/^7\d{8}$/.test(digits)) {
    return `+254${digits}`;
  }

  if (/^\+2547\d{8}$/.test(digits)) {
    return digits;
  }

  throw createHttpError(400, 'Enter a valid Kenyan phone number.');
}

function normalizeOptionalKenyanPhone(phone) {
  const trimmed = String(phone ?? '').trim();
  return trimmed ? normalizeKenyanPhone(trimmed) : null;
}

function ensureEmail(email) {
  const normalized = String(email ?? '').trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw createHttpError(400, 'Enter a valid email address.');
  }

  return normalized;
}

function ensurePin(pin) {
  const normalized = String(pin ?? '').trim();

  if (!/^\d{4}$/.test(normalized)) {
    throw createHttpError(400, 'PIN must be exactly 4 digits.');
  }

  return normalized;
}

function ensureBooleanFlag(label, value, fallback = false) {
  if (value === undefined || value === null || value === '') {
    return fallback;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  if (typeof value === 'number') {
    return value !== 0;
  }

  const normalized = String(value).trim().toLowerCase();

  if (['1', 'true', 'yes', 'on'].includes(normalized)) {
    return true;
  }

  if (['0', 'false', 'no', 'off'].includes(normalized)) {
    return false;
  }

  throw createHttpError(400, `${label} must be true or false.`);
}

function ensureRating(value) {
  const rating = Number.parseFloat(String(value ?? '').trim());

  if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
    throw createHttpError(400, 'Rating must be between 1 and 5.');
  }

  return Math.round(rating * 10) / 10;
}

function ensureSupportCategory(value) {
  const normalized = String(value ?? '').trim();
  const supportedCategories = new Set([
    'safety',
    'conduct',
    'vehicle',
    'payment',
    'verification',
    'app',
    'other',
  ]);

  if (!supportedCategories.has(normalized)) {
    throw createHttpError(400, 'Support category is invalid.');
  }

  return normalized;
}

function ensureSupportSeverity(value) {
  const normalized = String(value ?? '').trim();
  const supportedSeverities = new Set(['standard', 'urgent', 'critical']);

  if (!supportedSeverities.has(normalized)) {
    throw createHttpError(400, 'Support severity is invalid.');
  }

  return normalized;
}

function ensureDriverVerificationStatus(value) {
  const normalized = String(value ?? '').trim();
  const statuses = new Set(['verified', 'pendingReview', 'documentsRequired']);

  if (!statuses.has(normalized)) {
    throw createHttpError(400, 'Driver verification status is invalid.');
  }

  return normalized;
}

function ensureSupportReportStatus(value) {
  const normalized = String(value ?? '').trim();
  const statuses = new Set(['open', 'inReview', 'resolved']);

  if (!statuses.has(normalized)) {
    throw createHttpError(400, 'Support report status is invalid.');
  }

  return normalized;
}

function ensurePayoutStatus(value) {
  const normalized = String(value ?? '').trim();
  const statuses = new Set(['pending', 'processing', 'paid', 'cancelled']);

  if (!statuses.has(normalized)) {
    throw createHttpError(400, 'Payout status is invalid.');
  }

  return normalized;
}

function parseAdminPermissions(value) {
  try {
    const parsed = JSON.parse(value || '[]');
    return Array.isArray(parsed) ? parsed.map((entry) => String(entry)) : [];
  } catch (error) {
    return [];
  }
}

function serializeReview(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    requestId: row.request_id,
    customerId: row.customer_id,
    driverId: row.driver_id,
    rating: Number(row.rating),
    review: row.review ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeTripShare(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    requestId: row.request_id,
    customerId: row.customer_id,
    contactName: row.contact_name,
    contactPhone: row.contact_phone,
    contactEmail: row.contact_email ?? undefined,
    message: row.message ?? undefined,
    status: row.status,
    deliveryStatus: row.delivery_status ?? undefined,
    emailStatus: row.email_status ?? undefined,
    emailSentAt: row.email_sent_at ?? undefined,
    emailError: row.email_error ?? undefined,
    smsStatus: row.sms_status ?? undefined,
    smsSentAt: row.sms_sent_at ?? undefined,
    smsError: row.sms_error ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    revokedAt: row.revoked_at ?? undefined,
  };
}

function serializeSupportReport(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    requestId: row.request_id ?? undefined,
    reporterRole: row.reporter_role,
    reporterId: row.reporter_id,
    category: row.category,
    severity: row.severity,
    subject: row.subject,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    resolvedAt: row.resolved_at ?? undefined,
  };
}

function ensurePaymentMethod(method) {
  const normalized = String(method ?? 'cash').trim().toLowerCase();

  if (normalized !== 'cash' && normalized !== 'mpesa') {
    throw createHttpError(400, 'Payment method must be cash or mpesa.');
  }

  return normalized;
}

function ensurePositiveNumber(label, value) {
  const parsed = Number.parseFloat(String(value ?? '').trim());

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw createHttpError(400, `${label} must be greater than zero.`);
  }

  return parsed;
}

function ensureCoordinates(label, value) {
  const coordinates = normalizeCoordinates(value);

  if (!coordinates) {
    throw createHttpError(400, `${label} coordinates are invalid.`);
  }

  return coordinates;
}

function ensurePlaceInput(label, value, fallbackKey) {
  if (value && typeof value === 'object') {
    const coordinates = ensureCoordinates(label, value.coordinates ?? value);
    return buildPlace({
      name: String(value.name ?? value.address ?? label).trim(),
      address: ensureText(`${label} address`, value.address ?? value.name ?? label),
      coordinates,
    });
  }

  const fallbackPlace = resolvePlaceFromKey(fallbackKey);

  if (!fallbackPlace) {
    throw createHttpError(400, `${label} is required.`);
  }

  return fallbackPlace;
}

function normalizeUploadCategory(category) {
  const normalized = String(category ?? '').trim();
  const categories = {
    'customer-profile': 'customers/profile',
    'customer-vehicle': 'customers/vehicle',
    'driver-profile': 'drivers/profile',
  };

  if (!categories[normalized]) {
    throw createHttpError(400, 'Upload category is invalid.');
  }

  return categories[normalized];
}

function serializeCustomer(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    role: 'customer',
    fullName: row.full_name,
    idNumber: row.id_number ?? undefined,
    phone: row.phone,
    email: row.email,
    profileImageUri: row.profile_image_uri ?? undefined,
    emergencyContact:
      row.emergency_contact_name && row.emergency_contact_phone
        ? {
            name: row.emergency_contact_name,
            phone: row.emergency_contact_phone,
          }
        : undefined,
    vehicle: {
      plateNumber: row.plate_number,
      makeModel: row.make_model,
      color: row.color,
      details: row.details,
      imageUri: row.image_uri,
    },
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeDriver(row) {
  if (!row) {
    return null;
  }

  const currentLocation = getDriverLiveLocation(row);

  return {
    id: row.id,
    role: 'driver',
    fullName: row.full_name,
    idNumber: row.id_number,
    drivingLicense: row.driving_license,
    phone: row.phone,
    email: row.email ?? undefined,
    profileImageUri: row.profile_image_uri,
    experienceYears: Number(row.experience_years),
    feePerKm: Number(row.fee_per_km),
    locationKey: row.location_key,
    emergencyContact:
      row.emergency_contact_name && row.emergency_contact_phone
        ? {
            name: row.emergency_contact_name,
            phone: row.emergency_contact_phone,
          }
        : undefined,
    verificationStatus: row.verification_status || 'verified',
    verificationNotes: row.verification_notes ?? undefined,
    verifiedAt: row.verified_at ?? undefined,
    averageRating: Number(row.average_rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    backgroundLocationEnabled: Boolean(row.background_location_enabled),
    currentLocation: currentLocation
      ? {
          latitude: currentLocation.latitude,
          longitude: currentLocation.longitude,
          heading: currentLocation.heading,
          speedKph: currentLocation.speedKph,
          updatedAt: currentLocation.updatedAt,
        }
      : undefined,
    available: Boolean(row.available),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeAdmin(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    role: 'admin',
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    permissions: parseAdminPermissions(row.permissions_text),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function serializeRequest(row) {
  const pickup = resolveStoredPlace(row, 'pickup');
  const destination = resolveStoredPlace(row, 'destination');

  return {
    id: row.id,
    customerId: row.customer_id,
    driverId: row.driver_id,
    pickupKey: row.pickup_key ?? undefined,
    destinationKey: row.destination_key ?? undefined,
    pickup,
    destination,
    pickupNotes: row.pickup_notes ?? undefined,
    destinationNotes: row.destination_notes ?? undefined,
    status: row.status,
    paymentMethod: row.payment_method,
    quotedDistanceKm: Number(row.quoted_distance_km),
    quotedAmountKes: Number(row.quoted_amount_kes),
    estimatedDurationMinutes:
      row.estimated_duration_min === null || row.estimated_duration_min === undefined
        ? undefined
        : Number(row.estimated_duration_min),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    acceptedAt: row.accepted_at ?? undefined,
    arrivedAt: row.arrived_at ?? undefined,
    startedAt: row.started_at ?? undefined,
    rejectedAt: row.rejected_at ?? undefined,
    responseNote: row.response_note ?? undefined,
    cancelledAt: row.cancelled_at ?? undefined,
    cancelledBy: row.cancelled_by ?? undefined,
    cancellationReason: row.cancellation_reason ?? undefined,
    completedAt: row.completed_at ?? undefined,
  };
}

function serializePayment(row) {
  return {
    id: row.id,
    requestId: row.request_id,
    method: row.method,
    provider: row.provider,
    amountKes: Number(row.amount_kes),
    status: row.status,
    initiatedAt: row.initiated_at ?? undefined,
    createdAt: row.created_at,
    confirmedAt: row.confirmed_at ?? undefined,
    verifiedAt: row.verified_at ?? undefined,
    receiptNumber: row.receipt_number ?? undefined,
    receiptIssuedAt: row.receipt_issued_at ?? undefined,
    verificationReference: row.verification_reference ?? undefined,
    externalReference: row.external_reference ?? undefined,
    merchantRequestId: row.merchant_request_id ?? undefined,
    checkoutRequestId: row.checkout_request_id ?? undefined,
    paidPhone: row.paid_phone ?? undefined,
    failureReason: row.failure_reason ?? undefined,
  };
}

function serializePayout(row) {
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    requestId: row.request_id,
    paymentId: row.payment_id,
    driverId: row.driver_id,
    method: row.method,
    status: row.status,
    grossAmountKes: Number(row.gross_amount_kes),
    platformFeeKes: Number(row.platform_fee_kes),
    driverAmountKes: Number(row.driver_amount_kes),
    reference: row.reference,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    paidAt: row.paid_at ?? undefined,
    note: row.notes ?? undefined,
  };
}

function serializeAlert(row) {
  return {
    id: row.id,
    recipientRole: row.recipient_role,
    recipientId: row.recipient_id,
    to: row.email || '',
    phone: row.phone ?? undefined,
    kind: row.kind,
    subject: row.subject,
    body: row.body,
    status: row.status,
    emailStatus: row.email_status,
    emailSentAt: row.email_sent_at ?? undefined,
    emailError: row.email_error ?? undefined,
    pushStatus: row.push_status,
    pushSentAt: row.push_sent_at ?? undefined,
    pushError: row.push_error ?? undefined,
    smsStatus: row.sms_status,
    smsSentAt: row.sms_sent_at ?? undefined,
    smsError: row.sms_error ?? undefined,
    createdAt: row.created_at,
  };
}

function generateReceiptNumber(prefix = 'BDV') {
  const timestamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const random = Math.floor(Math.random() * 10000)
    .toString()
    .padStart(4, '0');

  return `${prefix}-${timestamp}-${random}`;
}

function getPayoutReference(requestId) {
  return `PO-${String(requestId).slice(0, 8).toUpperCase()}`;
}

async function upsertPayoutForRequest({
  requestId,
  paymentId,
  driverId,
  amountKes,
  method,
  status,
  paidAt = null,
  note = null,
}) {
  const timestamp = now();
  const existing = await get('SELECT id, reference FROM payouts WHERE request_id = ?', [requestId]);
  const payoutId = existing?.id || uuidv4();
  const reference = existing?.reference || getPayoutReference(requestId);
  const grossAmountKes = Number(amountKes);
  const platformFeeKes = 0;
  const driverAmountKes = grossAmountKes - platformFeeKes;

  if (existing) {
    await run(
      `
        UPDATE payouts
        SET
          payment_id = ?,
          driver_id = ?,
          method = ?,
          status = ?,
          gross_amount_kes = ?,
          platform_fee_kes = ?,
          driver_amount_kes = ?,
          notes = ?,
          updated_at = ?,
          paid_at = ?
        WHERE request_id = ?
      `,
      [
        paymentId,
        driverId,
        method,
        status,
        grossAmountKes,
        platformFeeKes,
        driverAmountKes,
        note,
        timestamp,
        paidAt,
        requestId,
      ]
    );
    return payoutId;
  }

  await run(
    `
      INSERT INTO payouts (
        id,
        request_id,
        payment_id,
        driver_id,
        method,
        status,
        gross_amount_kes,
        platform_fee_kes,
        driver_amount_kes,
        reference,
        notes,
        created_at,
        updated_at,
        paid_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `,
    [
      payoutId,
      requestId,
      paymentId,
      driverId,
      method,
      status,
      grossAmountKes,
      platformFeeKes,
      driverAmountKes,
      reference,
      note,
      timestamp,
      timestamp,
      paidAt,
    ]
  );

  return payoutId;
}

async function cancelPayoutForRequest(requestId, note) {
  await run(
    `
      UPDATE payouts
      SET
        status = 'cancelled',
        notes = ?,
        updated_at = ?,
        paid_at = NULL
      WHERE request_id = ?
    `,
    [note, now(), requestId]
  );
}

function isVerificationStillPending(resultDesc) {
  return /processing|pending|queue|request is being processed|initiated/i.test(
    String(resultDesc || '')
  );
}

async function markMpesaPaymentConfirmed({ payment, request, provider, verificationResult }) {
  const confirmedAt = now();
  const receiptNumber = payment.receipt_number || generateReceiptNumber('BDV-MPESA');
  const verificationReference =
    verificationResult.providerReceiptNumber ||
    verificationResult.externalReference ||
    payment.checkout_request_id ||
    payment.external_reference ||
    receiptNumber;

  await run(
    `
      UPDATE payments
      SET
        provider = ?,
        status = 'confirmed',
        initiated_at = COALESCE(initiated_at, ?),
        confirmed_at = ?,
        verified_at = ?,
        receipt_number = ?,
        receipt_issued_at = NULL,
        verification_reference = ?,
        external_reference = ?,
        paid_phone = COALESCE(?, paid_phone),
        failure_reason = NULL
      WHERE id = ?
    `,
    [
      provider,
      confirmedAt,
      confirmedAt,
      confirmedAt,
      receiptNumber,
      verificationReference,
      verificationResult.externalReference || payment.external_reference,
      verificationResult.phoneNumber,
      payment.id,
    ]
  );

  await upsertPayoutForRequest({
    requestId: request.id,
    paymentId: payment.id,
    driverId: request.driver_id,
    amountKes: payment.amount_kes,
    method: 'mpesa-settlement',
    status: 'pending',
    note: 'Awaiting driver payout settlement from Bedriva collections.',
  });

  return {
    confirmedAt,
    receiptNumber,
  };
}

async function markMpesaPaymentFailed(paymentId, reason) {
  await run(
    `
      UPDATE payments
      SET
        status = 'failed',
        verified_at = ?,
        failure_reason = ?
      WHERE id = ?
    `,
    [now(), reason, paymentId]
  );
}

async function markMpesaPaymentVerificationPending(paymentId, reason) {
  await run(
    `
      UPDATE payments
      SET
        status = 'verificationPending',
        failure_reason = ?
      WHERE id = ?
    `,
    [reason, paymentId]
  );
}

async function getCustomerProfile(customerId) {
  const row = await get(
    `
      SELECT
        c.id,
        c.full_name,
        c.id_number,
        c.phone,
        c.email,
        c.profile_image_uri,
        c.emergency_contact_name,
        c.emergency_contact_phone,
        c.created_at,
        c.updated_at,
        v.plate_number,
        v.make_model,
        v.color,
        v.details,
        v.image_uri
      FROM customers c
      INNER JOIN vehicles v ON v.customer_id = c.id
      WHERE c.id = ?
    `,
    [customerId]
  );

  return serializeCustomer(row);
}

async function getAdminProfile(adminId) {
  return serializeAdmin(await get('SELECT * FROM admins WHERE id = ?', [adminId]));
}

async function getActorProfile(role, userId) {
  if (role === 'customer') {
    return getCustomerProfile(userId);
  }

  if (role === 'driver') {
    return getDriverProfile(userId);
  }

  if (role === 'admin') {
    return getAdminProfile(userId);
  }

  return null;
}

async function getAllCustomerProfiles() {
  return (
    await all(
      `
        SELECT
          c.id,
          c.full_name,
          c.id_number,
          c.phone,
          c.email,
          c.profile_image_uri,
          c.emergency_contact_name,
          c.emergency_contact_phone,
          c.created_at,
          c.updated_at,
          v.plate_number,
          v.make_model,
          v.color,
          v.details,
          v.image_uri
        FROM customers c
        INNER JOIN vehicles v ON v.customer_id = c.id
        ORDER BY c.created_at DESC, c.full_name ASC
      `
    )
  ).map(serializeCustomer);
}

async function getAllDriverProfiles() {
  return (
    await all(
      `
        SELECT
          d.*,
          COALESCE(stats.average_rating, 0) AS average_rating,
          COALESCE(stats.review_count, 0) AS review_count
        FROM drivers d
        LEFT JOIN (
          SELECT
            driver_id,
            AVG(rating) AS average_rating,
            COUNT(*) AS review_count
          FROM ride_reviews
          GROUP BY driver_id
        ) stats ON stats.driver_id = d.id
        ORDER BY d.available DESC, d.full_name ASC
      `
    )
  ).map(serializeDriver);
}

async function getDriverProfile(driverId) {
  return serializeDriver(
    await get(
      `
        SELECT
          d.*,
          COALESCE(stats.average_rating, 0) AS average_rating,
          COALESCE(stats.review_count, 0) AS review_count
        FROM drivers d
        LEFT JOIN (
          SELECT
            driver_id,
            AVG(rating) AS average_rating,
            COUNT(*) AS review_count
          FROM ride_reviews
          GROUP BY driver_id
        ) stats ON stats.driver_id = d.id
        WHERE d.id = ?
      `,
      [driverId]
    )
  );
}

function createToken(session) {
  return jwt.sign(session, jwtSecret, { expiresIn: '7d' });
}

function requireAuth(req, res, next) {
  const header = req.headers.authorization || '';

  if (!header.startsWith('Bearer ')) {
    next(createHttpError(401, 'Authentication required.'));
    return;
  }

  try {
    const payload = jwt.verify(header.slice(7), jwtSecret);
    req.auth = {
      role: payload.role,
      userId: payload.userId,
    };
    next();
  } catch (error) {
    next(createHttpError(401, 'Session expired or invalid.'));
  }
}

async function insertAlert({ recipientRole, recipientId, to, phone, kind, subject, body }) {
  const alertId = uuidv4();
  const emailStatus = to ? 'queued' : 'skipped';
  const smsStatus = phone ? 'queued' : 'skipped';

  await run(
    `
      INSERT INTO alerts (
        id,
        recipient_role,
        recipient_id,
        email,
        phone,
        kind,
        subject,
        body,
        status,
        email_status,
        push_status,
        sms_status,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, 'queued', ?, ?)
    `,
    [
      alertId,
      recipientRole,
      recipientId,
      to || '',
      phone || null,
      kind,
      subject,
      body,
      emailStatus,
      smsStatus,
      now(),
    ]
  );

  return alertId;
}

async function insertBackgroundJob({ maxAttempts = 5, payload, runAfter = null, type }) {
  const timestamp = now();
  const jobId = uuidv4();

  await run(
    `
      INSERT INTO background_jobs (
        id,
        type,
        status,
        payload_json,
        attempt_count,
        max_attempts,
        run_after,
        created_at,
        updated_at
      )
      VALUES (?, ?, 'queued', ?, 0, ?, ?, ?, ?)
    `,
    [
      jobId,
      type,
      JSON.stringify(payload || {}),
      Math.max(1, Number(maxAttempts) || 1),
      runAfter || timestamp,
      timestamp,
      timestamp,
    ]
  );

  return jobId;
}

async function queueAlertDeliveryJobs(alertIds) {
  if (!Array.isArray(alertIds) || !alertIds.length) {
    return [];
  }

  return Promise.all(
    alertIds.map((alertId) =>
      insertBackgroundJob({
        maxAttempts: 4,
        payload: { alertId },
        type: JOB_TYPES.ALERT_DELIVERY,
      })
    )
  );
}

async function queueReceiptIssuance(paymentId) {
  if (!paymentId) {
    return null;
  }

  return insertBackgroundJob({
    maxAttempts: 4,
    payload: { paymentId },
    type: JOB_TYPES.RECEIPT_ISSUE,
  });
}

async function queueTripShareDelivery({ body, contactEmail, contactPhone, shareId, subject }) {
  if (!shareId) {
    return null;
  }

  return insertBackgroundJob({
    maxAttempts: 4,
    payload: {
      body,
      contactEmail: contactEmail || null,
      contactPhone: contactPhone || null,
      shareId,
      subject,
    },
    type: JOB_TYPES.TRIP_SHARE_DELIVERY,
  });
}

async function queuePayoutSettlement(payoutId) {
  if (!payoutId) {
    return null;
  }

  return insertBackgroundJob({
    maxAttempts: 3,
    payload: { payoutId },
    runAfter: new Date(Date.now() + 1500).toISOString(),
    type: JOB_TYPES.PAYOUT_SETTLEMENT,
  });
}

async function buildBootstrap(session) {
  const currentCustomer = session.role === 'customer' ? await getCustomerProfile(session.userId) : null;
  const currentDriver = session.role === 'driver' ? await getDriverProfile(session.userId) : null;
  const currentAdmin = session.role === 'admin' ? await getAdminProfile(session.userId) : null;
  const customers =
    session.role === 'admin' ? await getAllCustomerProfiles() : currentCustomer ? [currentCustomer] : [];
  const drivers = await getAllDriverProfiles();
  const admins = currentAdmin ? [currentAdmin] : [];

  const requests =
    session.role === 'admin'
      ? (await all('SELECT * FROM ride_requests ORDER BY created_at DESC')).map(serializeRequest)
      : (
          await all(
            `
              SELECT *
              FROM ride_requests
              WHERE ${session.role === 'customer' ? 'customer_id' : 'driver_id'} = ?
              ORDER BY created_at DESC
            `,
            [session.userId]
          )
        ).map(serializeRequest);
  const payments =
    session.role === 'admin'
      ? (await all('SELECT * FROM payments ORDER BY created_at DESC')).map(serializePayment)
      : (
          await all(
            `
              SELECT p.*
              FROM payments p
              INNER JOIN ride_requests r ON r.id = p.request_id
              WHERE ${session.role === 'customer' ? 'r.customer_id' : 'r.driver_id'} = ?
              ORDER BY p.created_at DESC
            `,
            [session.userId]
          )
        ).map(serializePayment);
  const payouts =
    session.role === 'admin'
      ? (await all('SELECT * FROM payouts ORDER BY created_at DESC')).map(serializePayout)
      : session.role === 'driver'
        ? (
            await all(
              `
                SELECT *
                FROM payouts
                WHERE driver_id = ?
                ORDER BY created_at DESC
              `,
              [session.userId]
            )
          ).map(serializePayout)
        : [];
  const reviews =
    session.role === 'admin'
      ? (await all('SELECT * FROM ride_reviews ORDER BY created_at DESC')).map(serializeReview)
      : (
          await all(
            `
              SELECT rr.*
              FROM ride_reviews rr
              INNER JOIN ride_requests r ON r.id = rr.request_id
              WHERE ${session.role === 'customer' ? 'rr.customer_id' : 'rr.driver_id'} = ?
              ORDER BY rr.created_at DESC
            `,
            [session.userId]
          )
        ).map(serializeReview);
  const tripShares =
    session.role === 'admin'
      ? (await all('SELECT * FROM trip_shares ORDER BY created_at DESC')).map(serializeTripShare)
      : session.role === 'customer'
        ? (
            await all(
              `
                SELECT *
                FROM trip_shares
                WHERE customer_id = ?
                ORDER BY created_at DESC
              `,
              [session.userId]
            )
          ).map(serializeTripShare)
        : (
            await all(
              `
                SELECT ts.*
                FROM trip_shares ts
                INNER JOIN ride_requests r ON r.id = ts.request_id
                WHERE r.driver_id = ?
                ORDER BY ts.created_at DESC
              `,
              [session.userId]
            )
          ).map(serializeTripShare);
  const supportReports =
    session.role === 'admin'
      ? (await all('SELECT * FROM support_reports ORDER BY created_at DESC')).map(serializeSupportReport)
      : (
          await all(
            `
              SELECT sr.*
              FROM support_reports sr
              LEFT JOIN ride_requests r ON r.id = sr.request_id
              WHERE sr.reporter_id = ?
                 OR (${session.role === 'customer' ? 'r.customer_id' : 'r.driver_id'} = ?)
              ORDER BY sr.created_at DESC
            `,
            [session.userId, session.userId]
          )
        ).map(serializeSupportReport);
  const alerts =
    session.role === 'admin'
      ? (await all('SELECT * FROM alerts ORDER BY created_at DESC')).map(serializeAlert)
      : (
          await all('SELECT * FROM alerts WHERE recipient_id = ? ORDER BY created_at DESC', [
            session.userId,
          ])
        ).map(serializeAlert);

  return {
    session,
    admins,
    customers,
    drivers,
    requests,
    payments,
    payouts,
    reviews,
    tripShares,
    supportReports,
    alerts,
    currentCustomer,
    currentDriver,
    currentAdmin,
  };
}

async function buildTrackingPayload(requestRow) {
  const request = serializeRequest(requestRow);
  const driverRow = await get(
    `
      SELECT
        d.*,
        COALESCE(stats.average_rating, 0) AS average_rating,
        COALESCE(stats.review_count, 0) AS review_count
      FROM drivers d
      LEFT JOIN (
        SELECT
          driver_id,
          AVG(rating) AS average_rating,
          COUNT(*) AS review_count
        FROM ride_reviews
        GROUP BY driver_id
      ) stats ON stats.driver_id = d.id
      WHERE d.id = ?
    `,
    [requestRow.driver_id]
  );
  const paymentRow = await get('SELECT * FROM payments WHERE request_id = ?', [requestRow.id]);
  const payoutRow = await get('SELECT * FROM payouts WHERE request_id = ?', [requestRow.id]);
  const reviewRow = await get('SELECT * FROM ride_reviews WHERE request_id = ?', [requestRow.id]);
  const shareRows = await all(
    'SELECT * FROM trip_shares WHERE request_id = ? ORDER BY created_at DESC',
    [requestRow.id]
  );
  const supportReportRows = await all(
    'SELECT * FROM support_reports WHERE request_id = ? ORDER BY created_at DESC',
    [requestRow.id]
  );

  if (!request.pickup || !request.destination || !driverRow || !paymentRow) {
    throw createHttpError(400, 'Tracking data is incomplete for this request.');
  }

  const driver = serializeDriver(driverRow);
  const driverLiveLocation = getDriverLiveLocation(driverRow);
  const driverPlace = driverLiveLocation
    ? buildPlace({
        name: driverRow.full_name,
        address: 'Driver live location',
        coordinates: driverLiveLocation,
      })
    : null;

  let activeRoute = null;
  let nextStop = null;
  let etaMinutes = null;

  if (request.status === 'accepted' && driverPlace) {
    activeRoute = await buildDirections(driverPlace, request.pickup);
    nextStop = request.pickup;
    etaMinutes = activeRoute.durationMinutes;
  } else if (request.status === 'arrived') {
    nextStop = request.pickup;
    etaMinutes = 0;
  } else if (request.status === 'inProgress' && driverPlace) {
    activeRoute = await buildDirections(driverPlace, request.destination);
    nextStop = request.destination;
    etaMinutes = activeRoute.durationMinutes;
  }

  const overviewRoute = await buildDirections(request.pickup, request.destination);

  return {
    request,
    driver,
    payment: serializePayment(paymentRow),
    payout: serializePayout(payoutRow),
    review: serializeReview(reviewRow),
    tripShares: shareRows.map(serializeTripShare),
    supportReports: supportReportRows.map(serializeSupportReport),
    driverLiveLocation: driverLiveLocation
      ? {
          latitude: driverLiveLocation.latitude,
          longitude: driverLiveLocation.longitude,
          heading: driverLiveLocation.heading,
          speedKph: driverLiveLocation.speedKph,
          updatedAt: driverLiveLocation.updatedAt,
        }
      : null,
    nextStop,
    etaMinutes,
    activeRoute,
    overviewRoute,
  };
}

async function withTransaction(handler) {
  await run('BEGIN TRANSACTION');

  try {
    const result = await handler();
    await run('COMMIT');
    return result;
  } catch (error) {
    try {
      await run('ROLLBACK');
    } catch (rollbackError) {
      console.error('Failed to rollback transaction', rollbackError);
    }

    throw error;
  }
}

function canAccessRequest(request, auth) {
  if (auth.role === 'admin') {
    return true;
  }

  if (auth.role === 'customer') {
    return request.customer_id === auth.userId;
  }

  return request.driver_id === auth.userId;
}

function isClosedRequestStatus(status) {
  return status === 'completed' || status === 'cancelled' || status === 'rejected';
}

function ensureRequestOwner(request, auth, role) {
  if (auth.role !== role) {
    throw createHttpError(
      403,
      `Only ${role === 'driver' ? 'drivers' : 'customers'} can perform this action.`
    );
  }

  const ownsRequest =
    role === 'driver' ? request.driver_id === auth.userId : request.customer_id === auth.userId;

  if (!ownsRequest) {
    throw createHttpError(403, 'You do not have access to this request.');
  }
}

function requireAdmin(req, res, next) {
  if (req.auth?.role !== 'admin') {
    next(createHttpError(403, 'Only admins can access this back-office action.'));
    return;
  }

  next();
}

function ensureRequestStatus(request, allowedStatuses, actionLabel) {
  if (allowedStatuses.includes(request.status)) {
    return;
  }

  throw createHttpError(
    400,
    `${actionLabel} is only available when the request is ${allowedStatuses.join(' or ')}.`
  );
}

function appendOptionalReason(message, reason) {
  return reason ? `${message} Reason: ${reason}` : message;
}

app.get(
  '/api/health',
  asyncHandler(async (req, res) => {
    res.json({
      status: 'ok',
      service: 'bedriva-api',
      timestamp: now(),
      appVersion: packageJson.version,
      apiVersion: backendApiVersion,
      minimumClientVersion,
      capabilities: backendCapabilities,
    });
  })
);

app.get(
  '/api/maps/search',
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = String(req.query.query ?? '').trim();
    const focus =
      req.query.focusLat !== undefined && req.query.focusLng !== undefined
        ? ensureCoordinates('Focus point', {
            latitude: req.query.focusLat,
            longitude: req.query.focusLng,
          })
        : null;

    if (!query) {
      res.json({ results: [] });
      return;
    }

    const results = await searchPlaces(query, focus);
    res.json({ results });
  })
);

app.post(
  '/api/maps/reverse-geocode',
  requireAuth,
  asyncHandler(async (req, res) => {
    const coordinates = ensureCoordinates('Coordinates', req.body.coordinates ?? req.body);
    const place = await reverseGeocode(coordinates);
    res.json({ place });
  })
);

app.post(
  '/api/maps/trip-preview',
  requireAuth,
  asyncHandler(async (req, res) => {
    const driverId = ensureText('Driver', req.body.driverId);
    const pickup = ensurePlaceInput('Pickup location', req.body.pickup, req.body.pickupKey);
    const destination = ensurePlaceInput(
      'Destination',
      req.body.destination,
      req.body.destinationKey
    );

    if (calculateDistanceKm(pickup.coordinates, destination.coordinates) < 0.05) {
      throw createHttpError(400, 'Pickup and destination must be different.');
    }

    const driver = await get('SELECT * FROM drivers WHERE id = ?', [driverId]);

    if (!driver) {
      throw createHttpError(404, 'Driver not found.');
    }

    if (driver.verification_status !== 'verified') {
      throw createHttpError(400, 'That driver is not currently verified for trips.');
    }

    if (!driver.available) {
      throw createHttpError(400, 'That driver is no longer available.');
    }

    const preview = await buildTripPreview(driver, pickup, destination);

    res.json({
      driver: serializeDriver(driver),
      pickup,
      destination,
      preview,
    });
  })
);

app.post(
  '/api/uploads/image',
  upload.single('file'),
  asyncHandler(async (req, res) => {
    if (!req.file) {
      throw createHttpError(400, 'Select an image to upload.');
    }

    if (!req.file.mimetype?.startsWith('image/')) {
      throw createHttpError(400, 'Only image files are supported for upload.');
    }

    if (!getCloudinaryConfig()) {
      throw createHttpError(
        503,
        'Cloud upload is not configured. Add the Bedriva Cloudinary variables to the backend environment first.'
      );
    }

    const folder = normalizeUploadCategory(req.body.category);
    const uploaded = await uploadImageBuffer({
      buffer: req.file.buffer,
      fileName: req.file.originalname,
      folder,
      mimeType: req.file.mimetype,
    });

    res.status(201).json(uploaded);
  })
);

app.post(
  '/api/auth/register/customer',
  asyncHandler(async (req, res) => {
    const fullName = ensureText('Full name', req.body.fullName);
    const idNumber = String(req.body.idNumber ?? '').trim() || null;
    const phone = normalizeKenyanPhone(req.body.phone);
    const email = ensureEmail(req.body.email);
    const profileImageUri = String(req.body.profileImageUri ?? '').trim() || null;
    const emergencyContactName = String(req.body.emergencyContactName ?? '').trim() || null;
    const emergencyContactPhone = normalizeOptionalKenyanPhone(req.body.emergencyContactPhone);
    const plateNumber = ensureText('Number plate', req.body.plateNumber).toUpperCase();
    const carMakeModel = ensureText('Car make and model', req.body.carMakeModel);
    const carColor = ensureText('Car color', req.body.carColor);
    const carDetails = ensureText('Car details', req.body.carDetails);
    const carImageUri = ensureText('Car image', req.body.carImageUri);
    const pinHash = bcrypt.hashSync(ensurePin(req.body.pin), 10);

    if (await get('SELECT id FROM customers WHERE phone = ?', [phone])) {
      throw createHttpError(400, 'A customer account with that phone number already exists.');
    }

    if (await get('SELECT id FROM customers WHERE email = ?', [email])) {
      throw createHttpError(400, 'A customer account with that email already exists.');
    }

    const id = uuidv4();
    const timestamp = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          INSERT INTO customers (
            id,
            full_name,
            id_number,
            phone,
            email,
            profile_image_uri,
            emergency_contact_name,
            emergency_contact_phone,
            pin_hash,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          id,
          fullName,
          idNumber,
          phone,
          email,
          profileImageUri,
          emergencyContactName,
          emergencyContactPhone,
          pinHash,
          timestamp,
          timestamp,
        ]
      );

      await run(
        `
          INSERT INTO vehicles (
            customer_id,
            plate_number,
            make_model,
            color,
            details,
            image_uri
          )
          VALUES (?, ?, ?, ?, ?, ?)
        `,
        [id, plateNumber, carMakeModel, carColor, carDetails, carImageUri]
      );

      alertIds.push(
        await insertAlert({
        recipientRole: 'customer',
        recipientId: id,
        to: email,
        phone,
        kind: 'account',
        subject: 'Bedriva account activated',
        body: `Hello ${fullName}, your customer account is ready. Add an emergency contact any time to enable safer trip sharing.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    const session = { role: 'customer', userId: id };
    res.status(201).json({
      token: createToken(session),
      bootstrap: await buildBootstrap(session),
    });
  })
);

app.post(
  '/api/auth/register/driver',
  asyncHandler(async (req, res) => {
    const fullName = ensureText('Full name', req.body.fullName);
    const idNumber = ensureText('ID number', req.body.idNumber);
    const drivingLicense = ensureText('Driving license', req.body.drivingLicense);
    const phone = normalizeKenyanPhone(req.body.phone);
    const email = String(req.body.email ?? '').trim() ? ensureEmail(req.body.email) : null;
    const profileImageUri = ensureText('Profile image', req.body.profileImageUri);
    const emergencyContactName = String(req.body.emergencyContactName ?? '').trim() || null;
    const emergencyContactPhone = normalizeOptionalKenyanPhone(req.body.emergencyContactPhone);
    const experienceYears = ensurePositiveNumber('Driving experience', req.body.experienceYears);
    const feePerKm = ensurePositiveNumber('Charge per kilometre', req.body.feePerKm);
    const locationKey = ensureText('Primary service zone', req.body.locationKey);
    const backgroundLocationEnabled = ensureBooleanFlag(
      'Background location tracking',
      req.body.backgroundLocationEnabled,
      false
    );
    const pinHash = bcrypt.hashSync(ensurePin(req.body.pin), 10);

    if (await get('SELECT id FROM drivers WHERE phone = ?', [phone])) {
      throw createHttpError(400, 'A driver account with that phone number already exists.');
    }

    if (email && (await get('SELECT id FROM drivers WHERE email = ?', [email]))) {
      throw createHttpError(400, 'A driver account with that email already exists.');
    }

    const id = uuidv4();
    const timestamp = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          INSERT INTO drivers (
            id,
            full_name,
            id_number,
            driving_license,
            phone,
            email,
            profile_image_uri,
            emergency_contact_name,
            emergency_contact_phone,
            verification_status,
            verification_notes,
            verified_at,
            experience_years,
            fee_per_km,
            location_key,
            available,
            background_location_enabled,
            pin_hash,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [
          id,
          fullName,
          idNumber,
          drivingLicense,
          phone,
          email,
          profileImageUri,
          emergencyContactName,
          emergencyContactPhone,
          'pendingReview',
          'Awaiting Bedriva admin approval before the driver can receive trips.',
          null,
          experienceYears,
          feePerKm,
          locationKey,
          0,
          backgroundLocationEnabled ? 1 : 0,
          pinHash,
          timestamp,
          timestamp,
        ]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: id,
          to: email,
          phone,
          kind: 'account',
          subject: 'Bedriva driver profile submitted',
          body: `Hello ${fullName}, your Bedriva driver profile is under admin review for ${getLocationByKey(locationKey)?.name || locationKey}. You can sign in, but trips will only appear after approval.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    const session = { role: 'driver', userId: id };
    res.status(201).json({
      token: createToken(session),
      bootstrap: await buildBootstrap(session),
    });
  })
);

app.post(
  '/api/auth/login',
  asyncHandler(async (req, res) => {
    const role = ensureText('Role', req.body.role);
    const phone = normalizeKenyanPhone(req.body.phone);
    const pin = ensurePin(req.body.pin);

    if (role !== 'customer' && role !== 'driver' && role !== 'admin') {
      throw createHttpError(400, 'Role must be customer, driver, or admin.');
    }

    const table =
      role === 'customer' ? 'customers' : role === 'driver' ? 'drivers' : 'admins';
    const row = await get(`SELECT id, pin_hash FROM ${table} WHERE phone = ?`, [phone]);

    if (!row || !bcrypt.compareSync(pin, row.pin_hash)) {
      throw createHttpError(
        401,
        `${role === 'customer' ? 'Customer' : role === 'driver' ? 'Driver' : 'Admin'} account not found for that phone and PIN.`
      );
    }

    const session = { role, userId: row.id };
    res.json({
      token: createToken(session),
      bootstrap: await buildBootstrap(session),
    });
  })
);

app.post(
  '/api/auth/logout',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.status(204).send();
  })
);

app.get(
  '/api/bootstrap',
  requireAuth,
  asyncHandler(async (req, res) => {
    res.json(await buildBootstrap(req.auth));
  })
);

app.patch(
  '/api/admin/drivers/:driverId/verification',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [req.params.driverId]);

    if (!driver) {
      throw createHttpError(404, 'Driver profile not found.');
    }

    const verificationStatus = ensureDriverVerificationStatus(req.body.verificationStatus);
    const timestamp = now();
    const note =
      String(req.body.note ?? '').trim() ||
      (verificationStatus === 'verified'
        ? 'Approved by Bedriva admin for live trips.'
        : verificationStatus === 'documentsRequired'
          ? 'Additional documents are required before approval.'
          : 'Driver profile is under Bedriva admin review.');
    const available =
      verificationStatus === 'verified'
        ? req.body.available === undefined
          ? driver.available
          : req.body.available
            ? 1
            : 0
        : 0;
    const verifiedAt = verificationStatus === 'verified' ? driver.verified_at || timestamp : null;
    const alertIds = [];

    await run(
      `
        UPDATE drivers
        SET
          verification_status = ?,
          verification_notes = ?,
          verified_at = ?,
          available = ?,
          updated_at = ?
        WHERE id = ?
      `,
      [verificationStatus, note, verifiedAt, available, timestamp, driver.id]
    );

    alertIds.push(
      await insertAlert({
        recipientRole: 'driver',
        recipientId: driver.id,
        to: driver.email,
        phone: driver.phone,
        kind: 'account',
        subject:
          verificationStatus === 'verified'
            ? 'Driver profile approved'
            : verificationStatus === 'documentsRequired'
              ? 'Driver documents required'
              : 'Driver review updated',
        body:
          verificationStatus === 'verified'
            ? `Bedriva admin approved your driver profile. You can now go available and receive trips. ${note}`
            : verificationStatus === 'documentsRequired'
              ? `Bedriva admin needs more information before your profile can go live. ${note}`
              : `Bedriva admin moved your profile into review. ${note}`,
      })
    );

    await queueAlertDeliveryJobs(alertIds);

    res.json({
      driver: await getDriverProfile(driver.id),
      bootstrap: await buildBootstrap(req.auth),
    });
  })
);

app.patch(
  '/api/admin/support-reports/:reportId',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const report = await get('SELECT * FROM support_reports WHERE id = ?', [req.params.reportId]);

    if (!report) {
      throw createHttpError(404, 'Support report not found.');
    }

    const status = ensureSupportReportStatus(req.body.status);
    const timestamp = now();
    const resolvedAt = status === 'resolved' ? report.resolved_at || timestamp : null;
    const alertIds = [];

    await run(
      `
        UPDATE support_reports
        SET
          status = ?,
          updated_at = ?,
          resolved_at = ?
        WHERE id = ?
      `,
      [status, timestamp, resolvedAt, report.id]
    );

    const reporter = await getActorProfile(report.reporter_role, report.reporter_id);

    if (reporter) {
      alertIds.push(
        await insertAlert({
          recipientRole: report.reporter_role,
          recipientId: report.reporter_id,
          to: reporter.email,
          phone: reporter.phone,
          kind: 'request',
          subject: 'Support case updated',
          body: `Bedriva admin changed support case ${report.id.slice(0, 8).toUpperCase()} to ${status}.`,
        })
      );
    }

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.patch(
  '/api/admin/payouts/:payoutId',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const payout = await get('SELECT * FROM payouts WHERE id = ?', [req.params.payoutId]);

    if (!payout) {
      throw createHttpError(404, 'Payout record not found.');
    }

    const status = ensurePayoutStatus(req.body.status);
    const timestamp = now();
    const note = String(req.body.note ?? '').trim() || payout.notes || null;
    const paidAt = status === 'paid' ? payout.paid_at || timestamp : null;
    const alertIds = [];

    await run(
      `
        UPDATE payouts
        SET
          status = ?,
          notes = ?,
          updated_at = ?,
          paid_at = ?
        WHERE id = ?
      `,
      [status, note, timestamp, paidAt, payout.id]
    );

    const driver = await getDriverProfile(payout.driver_id);

    if (driver) {
      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'payment',
          subject: 'Payout status updated',
          body: `Bedriva admin marked payout ${payout.reference} as ${status}.${note ? ` ${note}` : ''}`,
        })
      );
    }

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/admin/alerts/:alertId/retry',
  requireAuth,
  requireAdmin,
  asyncHandler(async (req, res) => {
    const alert = await get('SELECT * FROM alerts WHERE id = ?', [req.params.alertId]);

    if (!alert) {
      throw createHttpError(404, 'Alert record not found.');
    }

    await run(
      `
        UPDATE alerts
        SET
          status = 'queued',
          email_status = CASE WHEN email IS NOT NULL AND TRIM(email) <> '' THEN 'queued' ELSE 'skipped' END,
          email_sent_at = NULL,
          email_error = NULL,
          push_status = 'queued',
          push_sent_at = NULL,
          push_error = NULL,
          sms_status = CASE WHEN phone IS NOT NULL AND TRIM(phone) <> '' THEN 'queued' ELSE 'skipped' END,
          sms_sent_at = NULL,
          sms_error = NULL
        WHERE id = ?
      `,
      [alert.id]
    );

    await queueAlertDeliveryJobs([alert.id]);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/notifications/push-token',
  requireAuth,
  asyncHandler(async (req, res) => {
    const token = ensureText('Push token', req.body.token);
    const platform = ensureText('Platform', req.body.platform);
    const deviceLabel = String(req.body.deviceLabel ?? '').trim() || null;
    const timestamp = now();

    await run(
      `
        INSERT INTO push_tokens (
          token,
          user_id,
          user_role,
          platform,
          device_label,
          created_at,
          updated_at,
          last_seen_at
        )
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(token) DO UPDATE SET
          user_id = excluded.user_id,
          user_role = excluded.user_role,
          platform = excluded.platform,
          device_label = excluded.device_label,
          updated_at = excluded.updated_at,
          last_seen_at = excluded.last_seen_at
      `,
      [
        token,
        req.auth.userId,
        req.auth.role,
        platform,
        deviceLabel,
        timestamp,
        timestamp,
        timestamp,
      ]
    );

    res.status(204).send();
  })
);

app.post(
  '/api/notifications/push-token/remove',
  requireAuth,
  asyncHandler(async (req, res) => {
    const token = ensureText('Push token', req.body.token);

    await run('DELETE FROM push_tokens WHERE token = ? AND user_id = ? AND user_role = ?', [
      token,
      req.auth.userId,
      req.auth.role,
    ]);

    res.status(204).send();
  })
);

app.post(
  '/api/payments/mpesa/callback',
  asyncHandler(async (req, res) => {
    const callbackResult = parseStkCallback(req.body);

    if (!callbackResult) {
      res.status(202).json({ received: false });
      return;
    }

    const payment = await get(
      `
        SELECT *
        FROM payments
        WHERE checkout_request_id = ?
           OR merchant_request_id = ?
           OR external_reference = ?
        ORDER BY created_at DESC
        LIMIT 1
      `,
      [
        callbackResult.externalReference,
        callbackResult.externalReference,
        callbackResult.externalReference,
      ]
    );

    if (!payment) {
      res.json({ received: true, matched: false });
      return;
    }

    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [payment.request_id]);

    if (!request) {
      res.json({ received: true, matched: false });
      return;
    }

    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);
    const alertIds = [];

    await withTransaction(async () => {
      if (callbackResult.success) {
        const confirmation = await markMpesaPaymentConfirmed({
          payment,
          request,
          provider: payment.provider === 'simulated-mpesa' ? 'simulated-mpesa' : 'mpesa',
          verificationResult: callbackResult,
        });

        if (customer && driver) {
          alertIds.push(
            await insertAlert({
              recipientRole: 'customer',
              recipientId: customer.id,
              to: customer.email,
              phone: customer.phone,
              kind: 'payment',
              subject: 'M-Pesa callback verified',
              body: `Bedriva received your M-Pesa confirmation. Receipt ${confirmation.receiptNumber} has been issued for this trip.`,
            })
          );

          alertIds.push(
            await insertAlert({
              recipientRole: 'driver',
              recipientId: driver.id,
              to: driver.email,
              phone: driver.phone,
              kind: 'payment',
              subject: 'Customer M-Pesa callback received',
              body: `Bedriva received the M-Pesa payment callback for the trip with ${customer.fullName}.`,
            })
          );
        }
      } else if (isVerificationStillPending(callbackResult.resultDesc)) {
        await markMpesaPaymentVerificationPending(
          payment.id,
          callbackResult.resultDesc || 'Awaiting M-Pesa confirmation.'
        );
      } else {
        await markMpesaPaymentFailed(
          payment.id,
          callbackResult.resultDesc || 'M-Pesa callback reported a failure.'
        );
      }
    });

    await Promise.all([queueAlertDeliveryJobs(alertIds), queueReceiptIssuance(payment.id)]);

    res.json({ received: true, matched: true });
  })
);

app.post(
  '/api/requests/:requestId/review',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'customer');
    ensureRequestStatus(request, ['completed'], 'Trip review');

    const existingReview = await get('SELECT id FROM ride_reviews WHERE request_id = ?', [request.id]);

    if (existingReview) {
      throw createHttpError(400, 'A review has already been submitted for this trip.');
    }

    const customer = await getCustomerProfile(request.customer_id);
    const driver = await getDriverProfile(request.driver_id);

    if (!customer || !driver) {
      throw createHttpError(400, 'Trip review participants are incomplete.');
    }

    const reviewId = uuidv4();
    const rating = ensureRating(req.body.rating);
    const reviewText = String(req.body.review ?? '').trim() || null;
    const timestamp = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          INSERT INTO ride_reviews (
            id,
            request_id,
            customer_id,
            driver_id,
            rating,
            review,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `,
        [reviewId, request.id, customer.id, driver.id, rating, reviewText, timestamp, timestamp]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Trip review recorded',
          body: `Your ${rating.toFixed(1)} star review for ${driver.fullName} has been saved to the Bedriva trust record.`,
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'request',
          subject: 'New customer review received',
          body: reviewText
            ? `${customer.fullName} left a ${rating.toFixed(1)} star review: ${reviewText}`
            : `${customer.fullName} left a ${rating.toFixed(1)} star review for your completed trip.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/share',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'customer');

    if (request.status === 'rejected' || request.status === 'cancelled') {
      throw createHttpError(400, 'Only active or completed trips can be shared.');
    }

    const customer = await getCustomerProfile(request.customer_id);
    const driver = await getDriverProfile(request.driver_id);
    const requestDetails = serializeRequest(request);

    if (!customer || !driver) {
      throw createHttpError(400, 'Trip sharing data is incomplete.');
    }

    const shareId = uuidv4();
    const contactName = ensureText('Contact name', req.body.contactName);
    const contactPhone = normalizeKenyanPhone(req.body.contactPhone);
    const rawContactEmail = String(req.body.contactEmail ?? '').trim().toLowerCase();
    const contactEmail = rawContactEmail ? ensureEmail(rawContactEmail) : null;
    const message = String(req.body.message ?? '').trim() || null;
    const timestamp = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          INSERT INTO trip_shares (
            id,
            request_id,
            customer_id,
            contact_name,
            contact_phone,
            contact_email,
            message,
            status,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)
        `,
        [
          shareId,
          request.id,
          customer.id,
          contactName,
          contactPhone,
          contactEmail,
          message,
          timestamp,
          timestamp,
        ]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Trip share sent',
          body: `Bedriva recorded a trip share for ${contactName}. They can use the shared trip summary for the route from ${requestDetails.pickup.name} to ${requestDetails.destination.name}.`,
        })
      );
    });

    const shareBody = [
      `Bedriva trip share for ${customer.fullName}.`,
      `Driver: ${driver.fullName}.`,
      `Route: ${requestDetails.pickup.name} to ${requestDetails.destination.name}.`,
      `Current status: ${request.status}.`,
      message ? `Message: ${message}` : null,
    ]
      .filter(Boolean)
      .join('\n');

    await Promise.all([
      queueAlertDeliveryJobs(alertIds),
      queueTripShareDelivery({
        body: shareBody,
        contactEmail,
        contactPhone,
        shareId,
        subject: `Bedriva trip shared by ${customer.fullName}`,
      }),
    ]);

    res.status(201).json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/shares/:shareId/revoke',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'customer');

    const share = await get(
      'SELECT * FROM trip_shares WHERE id = ? AND request_id = ? AND customer_id = ?',
      [req.params.shareId, request.id, req.auth.userId]
    );

    if (!share) {
      throw createHttpError(404, 'Trip share record not found.');
    }

    await run(
      `
        UPDATE trip_shares
        SET
          status = 'revoked',
          revoked_at = ?,
          updated_at = ?
        WHERE id = ?
      `,
      [now(), now(), share.id]
    );

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/support-reports',
  requireAuth,
  asyncHandler(async (req, res) => {
    const requestId = String(req.body.requestId ?? '').trim() || null;
    const category = ensureSupportCategory(req.body.category);
    const severity = ensureSupportSeverity(req.body.severity);
    const subject = ensureText('Subject', req.body.subject);
    const description = ensureText('Description', req.body.description);
    const reportId = uuidv4();
    const timestamp = now();
    const alertIds = [];

    if (requestId) {
      const request = await get('SELECT * FROM ride_requests WHERE id = ?', [requestId]);

      if (!request) {
        throw createHttpError(404, 'Linked ride request not found.');
      }

      if (!canAccessRequest(request, req.auth)) {
        throw createHttpError(403, 'You do not have access to the linked request.');
      }
    }

    await withTransaction(async () => {
      await run(
        `
          INSERT INTO support_reports (
            id,
            request_id,
            reporter_role,
            reporter_id,
            category,
            severity,
            subject,
            description,
            status,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)
        `,
        [
          reportId,
          requestId,
          req.auth.role,
          req.auth.userId,
          category,
          severity,
          subject,
          description,
          timestamp,
          timestamp,
        ]
      );

      const reporter = await getActorProfile(req.auth.role, req.auth.userId);

      if (reporter) {
        alertIds.push(
          await insertAlert({
            recipientRole: req.auth.role,
            recipientId: req.auth.userId,
            to: reporter.email,
            phone: reporter.phone,
            kind: 'request',
            subject: 'Support case logged',
            body: `Bedriva recorded support case ${reportId.slice(0, 8).toUpperCase()} with ${severity} priority under ${category}.`,
          })
        );
      }
    });

    await queueAlertDeliveryJobs(alertIds);

    res.status(201).json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.patch(
  '/api/customers/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.auth.role !== 'customer') {
      throw createHttpError(403, 'Only customers can update this profile.');
    }

    if (!(await getCustomerProfile(req.auth.userId))) {
      throw createHttpError(404, 'Customer profile not found.');
    }

    const fullName = ensureText('Full name', req.body.fullName);
    const idNumber = String(req.body.idNumber ?? '').trim() || null;
    const phone = normalizeKenyanPhone(req.body.phone);
    const email = ensureEmail(req.body.email);
    const profileImageUri = String(req.body.profileImageUri ?? '').trim() || null;
    const emergencyContactName = String(req.body.emergencyContactName ?? '').trim() || null;
    const emergencyContactPhone = normalizeOptionalKenyanPhone(req.body.emergencyContactPhone);
    const plateNumber = ensureText('Number plate', req.body.plateNumber).toUpperCase();
    const carMakeModel = ensureText('Car make and model', req.body.carMakeModel);
    const carColor = ensureText('Car color', req.body.carColor);
    const carDetails = ensureText('Car details', req.body.carDetails);
    const carImageUri = ensureText('Car image', req.body.carImageUri);
    const newPin = String(req.body.pin ?? '').trim();
    const pinHash = newPin ? bcrypt.hashSync(ensurePin(newPin), 10) : null;

    if (
      await get('SELECT id FROM customers WHERE phone = ? AND id != ?', [phone, req.auth.userId])
    ) {
      throw createHttpError(400, 'That phone number is already in use by another customer.');
    }

    if (
      await get('SELECT id FROM customers WHERE email = ? AND id != ?', [email, req.auth.userId])
    ) {
      throw createHttpError(400, 'That email is already in use by another customer.');
    }

    await withTransaction(async () => {
      await run(
        `
          UPDATE customers
          SET
            full_name = ?,
            id_number = ?,
            phone = ?,
            email = ?,
            profile_image_uri = ?,
            emergency_contact_name = ?,
            emergency_contact_phone = ?,
            pin_hash = COALESCE(?, pin_hash),
            updated_at = ?
          WHERE id = ?
        `,
        [
          fullName,
          idNumber,
          phone,
          email,
          profileImageUri,
          emergencyContactName,
          emergencyContactPhone,
          pinHash,
          now(),
          req.auth.userId,
        ]
      );

      await run(
        `
          UPDATE vehicles
          SET
            plate_number = ?,
            make_model = ?,
            color = ?,
            details = ?,
            image_uri = ?
          WHERE customer_id = ?
        `,
        [plateNumber, carMakeModel, carColor, carDetails, carImageUri, req.auth.userId]
      );
    });

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.patch(
  '/api/drivers/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.auth.role !== 'driver') {
      throw createHttpError(403, 'Only drivers can update this profile.');
    }

    if (!(await get('SELECT id FROM drivers WHERE id = ?', [req.auth.userId]))) {
      throw createHttpError(404, 'Driver profile not found.');
    }

    const fullName = ensureText('Full name', req.body.fullName);
    const idNumber = ensureText('ID number', req.body.idNumber);
    const drivingLicense = ensureText('Driving license', req.body.drivingLicense);
    const phone = normalizeKenyanPhone(req.body.phone);
    const email = String(req.body.email ?? '').trim() ? ensureEmail(req.body.email) : null;
    const profileImageUri = ensureText('Profile image', req.body.profileImageUri);
    const emergencyContactName = String(req.body.emergencyContactName ?? '').trim() || null;
    const emergencyContactPhone = normalizeOptionalKenyanPhone(req.body.emergencyContactPhone);
    const experienceYears = ensurePositiveNumber('Driving experience', req.body.experienceYears);
    const feePerKm = ensurePositiveNumber('Charge per kilometre', req.body.feePerKm);
    const locationKey = ensureText('Primary service zone', req.body.locationKey);
    const backgroundLocationEnabled = ensureBooleanFlag(
      'Background location tracking',
      req.body.backgroundLocationEnabled,
      false
    );
    const newPin = String(req.body.pin ?? '').trim();
    const pinHash = newPin ? bcrypt.hashSync(ensurePin(newPin), 10) : null;

    if (
      await get('SELECT id FROM drivers WHERE phone = ? AND id != ?', [phone, req.auth.userId])
    ) {
      throw createHttpError(400, 'That phone number is already in use by another driver.');
    }

    if (
      email &&
      (await get('SELECT id FROM drivers WHERE email = ? AND id != ?', [email, req.auth.userId]))
    ) {
      throw createHttpError(400, 'That email is already in use by another driver.');
    }

    await run(
      `
        UPDATE drivers
        SET
          full_name = ?,
          id_number = ?,
          driving_license = ?,
          phone = ?,
          email = ?,
          profile_image_uri = ?,
          emergency_contact_name = ?,
          emergency_contact_phone = ?,
          experience_years = ?,
          fee_per_km = ?,
          location_key = ?,
          background_location_enabled = ?,
          pin_hash = COALESCE(?, pin_hash),
          updated_at = ?
        WHERE id = ?
      `,
      [
        fullName,
        idNumber,
        drivingLicense,
        phone,
        email,
        profileImageUri,
        emergencyContactName,
        emergencyContactPhone,
        experienceYears,
        feePerKm,
        locationKey,
        backgroundLocationEnabled ? 1 : 0,
        pinHash,
        now(),
        req.auth.userId,
      ]
    );

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.patch(
  '/api/drivers/me/availability',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.auth.role !== 'driver') {
      throw createHttpError(403, 'Only drivers can update availability.');
    }

    if (req.body.available) {
      const activeAssignment = await get(
        `
          SELECT id
          FROM ride_requests
          WHERE driver_id = ?
            AND status NOT IN ('completed', 'cancelled', 'rejected')
        `,
        [req.auth.userId]
      );

      if (activeAssignment) {
        throw createHttpError(
          400,
          'Finish, reject, or cancel the current assignment before becoming available again.'
        );
      }
    }

    await run('UPDATE drivers SET available = ?, updated_at = ? WHERE id = ?', [
      req.body.available ? 1 : 0,
      now(),
      req.auth.userId,
    ]);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.patch(
  '/api/drivers/me/location',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.auth.role !== 'driver') {
      throw createHttpError(403, 'Only drivers can update live location.');
    }

    const coordinates = ensureCoordinates('Driver location', req.body.coordinates ?? req.body);
    const heading =
      req.body.heading === null || req.body.heading === undefined || req.body.heading === ''
        ? null
        : Number(req.body.heading);
    const speedKph =
      req.body.speedKph === null || req.body.speedKph === undefined || req.body.speedKph === ''
        ? null
        : Number(req.body.speedKph);

    await run(
      `
        UPDATE drivers
        SET
          current_lat = ?,
          current_lng = ?,
          current_heading = ?,
          current_speed_kph = ?,
          last_location_at = ?,
          updated_at = ?
        WHERE id = ?
      `,
      [
        coordinates.latitude,
        coordinates.longitude,
        Number.isFinite(heading) ? heading : null,
        Number.isFinite(speedKph) ? speedKph : null,
        now(),
        now(),
        req.auth.userId,
      ]
    );

    res.json({ driver: await getDriverProfile(req.auth.userId) });
  })
);

app.post(
  '/api/requests',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (req.auth.role !== 'customer') {
      throw createHttpError(403, 'Only customers can create driver requests.');
    }

    const pickupKey = String(req.body.pickupKey ?? '').trim() || null;
    const destinationKey = String(req.body.destinationKey ?? '').trim() || null;
    const pickup = ensurePlaceInput('Pickup location', req.body.pickup, pickupKey);
    const destination = ensurePlaceInput('Destination', req.body.destination, destinationKey);
    const pickupNotes = String(req.body.pickupNotes ?? '').trim() || null;
    const destinationNotes = String(req.body.destinationNotes ?? '').trim() || null;
    const driverId = ensureText('Driver', req.body.driverId);
    const paymentMethod = ensurePaymentMethod(req.body.paymentMethod);

    if (calculateDistanceKm(pickup.coordinates, destination.coordinates) < 0.05) {
      throw createHttpError(400, 'Pickup and destination must be different.');
    }

    if (
      await get(
        `
          SELECT id
          FROM ride_requests
          WHERE customer_id = ?
            AND status NOT IN ('completed', 'cancelled', 'rejected')
        `,
        [req.auth.userId]
      )
    ) {
      throw createHttpError(400, 'You already have an active driver request.');
    }

    const driver = await get('SELECT * FROM drivers WHERE id = ?', [driverId]);

    if (!driver) {
      throw createHttpError(404, 'Driver not found.');
    }

    if (driver.verification_status !== 'verified') {
      throw createHttpError(400, 'That driver is not currently verified for trips.');
    }

    if (!driver.available) {
      throw createHttpError(400, 'That driver is no longer available.');
    }

    const customer = await getCustomerProfile(req.auth.userId);
    if (!customer) {
      throw createHttpError(404, 'Customer profile not found.');
    }

    const mpesaPhone =
      paymentMethod === 'mpesa'
        ? normalizeKenyanPhone(req.body.mpesaPhone || customer.phone)
        : null;

    const quote = await buildTripPreview(driver, pickup, destination);
    const requestId = uuidv4();
    const paymentId = uuidv4();
    const timestamp = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          INSERT INTO ride_requests (
            id,
            customer_id,
            driver_id,
            pickup_key,
            destination_key,
            pickup_name,
            pickup_address,
            pickup_lat,
            pickup_lng,
            destination_name,
            destination_address,
            destination_lat,
            destination_lng,
            pickup_notes,
            destination_notes,
            status,
            payment_method,
            quoted_distance_km,
            quoted_amount_kes,
            estimated_duration_min,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?)
        `,
        [
          requestId,
          req.auth.userId,
          driverId,
          pickupKey,
          destinationKey,
          pickup.name,
          pickup.address,
          pickup.coordinates.latitude,
          pickup.coordinates.longitude,
          destination.name,
          destination.address,
          destination.coordinates.latitude,
          destination.coordinates.longitude,
          pickupNotes,
          destinationNotes,
          paymentMethod,
          quote.tripDistanceKm,
          quote.amountKes,
          quote.estimatedDurationMinutes,
          timestamp,
          timestamp,
        ]
      );

      await run(
        `
          INSERT INTO payments (
            id,
            request_id,
            method,
            provider,
            amount_kes,
            status,
            paid_phone,
            created_at
          )
          VALUES (?, ?, ?, ?, ?, 'pending', ?, ?)
        `,
        [
          paymentId,
          requestId,
          paymentMethod,
          paymentMethod === 'mpesa' ? (isMpesaConfigured() ? 'mpesa' : 'simulated-mpesa') : 'cash',
          quote.amountKes,
          mpesaPhone,
          timestamp,
        ]
      );

      await run('UPDATE drivers SET available = 0, updated_at = ? WHERE id = ?', [
        timestamp,
        driverId,
      ]);

      alertIds.push(
        await insertAlert({
        recipientRole: 'customer',
        recipientId: req.auth.userId,
        to: customer.email,
        phone: customer.phone,
        kind: 'request',
        subject: 'Driver request submitted',
        body: `${driver.full_name} has received your request from ${pickup.name} to ${destination.name}. The driver must accept before the trip can begin. Selected payment method: ${paymentMethod === 'mpesa' ? 'M-Pesa' : 'Cash'} for KES ${quote.amountKes}.`,
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'request',
          subject: 'New trip request awaiting response',
          body: `Review the request from ${customer.fullName} for a cash trip from ${pickup.name} to ${destination.name}, then accept or reject it in Bedriva.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.status(201).json({
      request: serializeRequest(await get('SELECT * FROM ride_requests WHERE id = ?', [requestId])),
      bootstrap: await buildBootstrap(req.auth),
    });
  })
);

app.get(
  '/api/requests/:requestId/tracking',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    if (!canAccessRequest(request, req.auth)) {
      throw createHttpError(403, 'You do not have access to this request.');
    }

    res.json(await buildTrackingPayload(request));
  })
);

app.post(
  '/api/requests/:requestId/accept',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'driver');
    ensureRequestStatus(request, ['pending'], 'Trip acceptance');

    const requestDetails = serializeRequest(request);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!customer || !driver) {
      throw createHttpError(400, 'Ride request participants are incomplete.');
    }

    const acceptedAt = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'accepted',
            accepted_at = COALESCE(accepted_at, ?),
            updated_at = ?
          WHERE id = ?
        `,
        [acceptedAt, acceptedAt, request.id]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Driver accepted your trip',
          body: `${driver.full_name} accepted your trip from ${requestDetails.pickup.name} to ${requestDetails.destination.name} and is now heading to the pickup point.`,
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'request',
          subject: 'Trip accepted',
          body: `You accepted the request for ${customer.fullName}. Head to ${requestDetails.pickup.name} and confirm arrival once you meet the customer.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/reject',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'driver');
    ensureRequestStatus(request, ['pending'], 'Trip rejection');

    const reason = String(req.body.reason ?? '').trim() || null;
    const requestDetails = serializeRequest(request);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!customer || !driver) {
      throw createHttpError(400, 'Ride request participants are incomplete.');
    }

    const rejectedAt = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'rejected',
            rejected_at = ?,
            response_note = ?,
            updated_at = ?
          WHERE id = ?
        `,
        [rejectedAt, reason, rejectedAt, request.id]
      );

      await run(
        `
          UPDATE payments
          SET
            status = 'cancelled',
            confirmed_at = NULL,
            verified_at = NULL,
            receipt_number = NULL,
            receipt_issued_at = NULL,
            verification_reference = NULL,
            failure_reason = COALESCE(?, failure_reason)
          WHERE request_id = ?
        `,
        [reason, request.id]
      );

      await cancelPayoutForRequest(request.id, reason);

      await run('UPDATE drivers SET available = 1, updated_at = ? WHERE id = ?', [
        rejectedAt,
        driver.id,
      ]);

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Driver could not take your trip',
          body: appendOptionalReason(
            `${driver.full_name} declined your trip from ${requestDetails.pickup.name} to ${requestDetails.destination.name}. You can request another driver now.`,
            reason
          ),
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'request',
          subject: 'Trip request rejected',
          body: appendOptionalReason(
            `You rejected the request from ${customer.fullName} for ${requestDetails.pickup.name} to ${requestDetails.destination.name}.`,
            reason
          ),
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/arrive',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'driver');
    ensureRequestStatus(request, ['accepted'], 'Arrival confirmation');

    const requestDetails = serializeRequest(request);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!customer || !driver) {
      throw createHttpError(400, 'Ride request participants are incomplete.');
    }

    const arrivedAt = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'arrived',
            arrived_at = COALESCE(arrived_at, ?),
            updated_at = ?
          WHERE id = ?
        `,
        [arrivedAt, arrivedAt, request.id]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Driver has arrived',
          body: `${driver.full_name} has arrived at ${requestDetails.pickup.name}. Meet your driver and begin the handover when ready.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/start',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'driver');
    ensureRequestStatus(request, ['arrived'], 'Trip start');

    const requestDetails = serializeRequest(request);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!customer || !driver) {
      throw createHttpError(400, 'Ride request participants are incomplete.');
    }

    const startedAt = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'inProgress',
            started_at = COALESCE(started_at, ?),
            updated_at = ?
          WHERE id = ?
        `,
        [startedAt, startedAt, req.params.requestId]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Trip is now in progress',
          body: `${driver.full_name} has started driving toward ${requestDetails.destination.name}. Cash will be collected when the trip is complete.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/cancel',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    if (!canAccessRequest(request, req.auth)) {
      throw createHttpError(403, 'You do not have access to this request.');
    }

    if (isClosedRequestStatus(request.status)) {
      throw createHttpError(400, 'This request is already closed.');
    }

    const reason = ensureText('Cancellation reason', req.body.reason);
    const requestDetails = serializeRequest(request);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!customer || !driver) {
      throw createHttpError(400, 'Ride request participants are incomplete.');
    }

    const cancelledAt = now();
    const alertIds = [];
    const actorMessage =
      req.auth.role === 'customer'
        ? `${customer.fullName} cancelled the trip`
        : `${driver.full_name} cancelled the trip`;

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'cancelled',
            cancelled_at = ?,
            cancelled_by = ?,
            cancellation_reason = ?,
            updated_at = ?
          WHERE id = ?
        `,
        [cancelledAt, req.auth.role, reason, cancelledAt, request.id]
      );

      await run(
        `
          UPDATE payments
          SET
            status = 'cancelled',
            confirmed_at = NULL,
            verified_at = NULL,
            receipt_number = NULL,
            receipt_issued_at = NULL,
            verification_reference = NULL,
            failure_reason = COALESCE(?, failure_reason)
          WHERE request_id = ?
        `,
        [reason, request.id]
      );

      await cancelPayoutForRequest(request.id, reason);

      await run('UPDATE drivers SET available = 1, updated_at = ? WHERE id = ?', [
        cancelledAt,
        driver.id,
      ]);

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'request',
          subject: 'Trip cancelled',
          body: appendOptionalReason(
            `${actorMessage} for the route from ${requestDetails.pickup.name} to ${requestDetails.destination.name}.`,
            reason
          ),
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'request',
          subject: 'Trip cancelled',
          body: appendOptionalReason(
            `${actorMessage} for the route from ${requestDetails.pickup.name} to ${requestDetails.destination.name}.`,
            reason
          ),
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/payments/mpesa/initiate',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'customer');
    ensureRequestStatus(request, ['arrived', 'inProgress'], 'M-Pesa payment initiation');

    const payment = await get('SELECT * FROM payments WHERE request_id = ?', [request.id]);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!payment || !customer || !driver) {
      throw createHttpError(400, 'Ride payment record is incomplete.');
    }

    if (payment.method !== 'mpesa') {
      throw createHttpError(400, 'This trip is not configured for M-Pesa payment.');
    }

    if (payment.status === 'confirmed') {
      res.json({ bootstrap: await buildBootstrap(req.auth) });
      return;
    }

    if (payment.status === 'cancelled') {
      throw createHttpError(400, 'This payment has already been cancelled.');
    }

    const requestDetails = serializeRequest(request);
    const paidPhone = normalizeKenyanPhone(req.body.phone || payment.paid_phone || customer.phone);
    const initiation = await initiateStkPush({
      amount: payment.amount_kes,
      phone: paidPhone,
      accountReference: `${customer.vehicle.plateNumber}-${request.id.slice(0, 6).toUpperCase()}`,
      transactionDesc: `Bedriva driver trip ${requestDetails.pickup.name} to ${requestDetails.destination.name}`,
    });
    const initiatedAt = initiation.initiatedAt || now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE payments
          SET
            provider = ?,
            status = 'verificationPending',
            initiated_at = ?,
            paid_phone = ?,
            merchant_request_id = ?,
            checkout_request_id = ?,
            external_reference = ?,
            failure_reason = NULL
          WHERE id = ?
        `,
        [
          initiation.provider,
          initiatedAt,
          paidPhone,
          initiation.merchantRequestId,
          initiation.checkoutRequestId,
          initiation.externalReference,
          payment.id,
        ]
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'payment',
          subject: 'M-Pesa prompt sent',
          body: `An M-Pesa payment prompt for KES ${payment.amount_kes} was sent to ${paidPhone}. Approve it on your phone to complete the Bedriva trip payment.`,
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'payment',
          subject: 'Customer M-Pesa prompt started',
          body: `${customer.fullName} has been asked to approve an M-Pesa payment of KES ${payment.amount_kes} for the Bedriva trip.`,
        })
      );
    });

    await queueAlertDeliveryJobs(alertIds);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/payments/verify',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    if (!canAccessRequest(request, req.auth)) {
      throw createHttpError(403, 'You do not have access to this request.');
    }

    const payment = await get('SELECT * FROM payments WHERE request_id = ?', [request.id]);
    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);

    if (!payment || !customer || !driver) {
      throw createHttpError(400, 'Ride payment record is incomplete.');
    }

    if (payment.method !== 'mpesa') {
      throw createHttpError(400, 'This trip is not configured for M-Pesa payment.');
    }

    if (payment.status === 'confirmed') {
      res.json({ bootstrap: await buildBootstrap(req.auth) });
      return;
    }

    if (!payment.checkout_request_id) {
      throw createHttpError(400, 'No M-Pesa checkout request has been initiated for this trip.');
    }

    const verification = await queryStkStatus({
      checkoutRequestId: payment.checkout_request_id,
    });
    const alertIds = [];

    await withTransaction(async () => {
      if (verification.success) {
        const confirmation = await markMpesaPaymentConfirmed({
          payment,
          request,
          provider: payment.provider === 'simulated-mpesa' ? 'simulated-mpesa' : 'mpesa',
          verificationResult: verification,
        });

        alertIds.push(
          await insertAlert({
            recipientRole: 'customer',
            recipientId: customer.id,
            to: customer.email,
            phone: customer.phone,
            kind: 'payment',
            subject: 'M-Pesa payment verified',
            body: `Your M-Pesa payment of KES ${payment.amount_kes} has been verified. Receipt ${confirmation.receiptNumber} is now available for this trip.`,
          })
        );

        alertIds.push(
          await insertAlert({
            recipientRole: 'driver',
            recipientId: driver.id,
            to: driver.email,
            phone: driver.phone,
            kind: 'payment',
            subject: 'Customer payment verified',
            body: `M-Pesa payment for the trip with ${customer.fullName} has been verified. Driver payout is now tracked in Bedriva.`,
          })
        );
      } else if (isVerificationStillPending(verification.resultDesc)) {
        await markMpesaPaymentVerificationPending(
          payment.id,
          verification.resultDesc || 'Awaiting M-Pesa confirmation.'
        );
      } else {
        await markMpesaPaymentFailed(
          payment.id,
          verification.resultDesc || 'M-Pesa payment could not be verified.'
        );

        alertIds.push(
          await insertAlert({
            recipientRole: 'customer',
            recipientId: customer.id,
            to: customer.email,
            phone: customer.phone,
            kind: 'payment',
            subject: 'M-Pesa payment needs attention',
            body: verification.resultDesc || 'Bedriva could not verify the M-Pesa payment yet. Try initiating the prompt again.',
          })
        );
      }
    });

    await Promise.all([queueAlertDeliveryJobs(alertIds), queueReceiptIssuance(payment.id)]);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/complete-paid',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'driver');
    ensureRequestStatus(request, ['inProgress'], 'Trip completion');

    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);
    const payment = await get('SELECT * FROM payments WHERE request_id = ?', [request.id]);

    if (!customer || !driver || !payment) {
      throw createHttpError(400, 'Ride payment record is incomplete.');
    }

    if (payment.method !== 'mpesa') {
      throw createHttpError(400, 'Use the cash completion flow for cash trips.');
    }

    if (payment.status !== 'confirmed') {
      throw createHttpError(400, 'Verify the M-Pesa payment before completing the trip.');
    }

    const completedAt = now();
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'completed',
            updated_at = ?,
            completed_at = ?
          WHERE id = ?
        `,
        [completedAt, completedAt, request.id]
      );

      await run('UPDATE drivers SET available = 1, updated_at = ? WHERE id = ?', [
        completedAt,
        driver.id,
      ]);

      await upsertPayoutForRequest({
        requestId: request.id,
        paymentId: payment.id,
        driverId: driver.id,
        amountKes: payment.amount_kes,
        method: 'mpesa-settlement',
        status: 'pending',
        note: 'Awaiting M-Pesa payout settlement to the driver.',
      });

      alertIds.push(
        await insertAlert({
          recipientRole: 'customer',
          recipientId: customer.id,
          to: customer.email,
          phone: customer.phone,
          kind: 'payment',
          subject: 'Trip closed with M-Pesa receipt',
          body: `Your trip with ${driver.full_name} is complete. Bedriva receipt ${payment.receipt_number || generateReceiptNumber('BDV-MPESA')} has been recorded for the payment of KES ${payment.amount_kes}.`,
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'payment',
          subject: 'Trip closed and payout pending',
          body: `The trip with ${customer.fullName} is complete. Customer payment was verified by M-Pesa and your payout is now tracked as pending settlement.`,
        })
      );
    });

    const payout = await get('SELECT id FROM payouts WHERE request_id = ?', [request.id]);

    await Promise.all([
      queueAlertDeliveryJobs(alertIds),
      queueReceiptIssuance(payment.id),
      payout ? queuePayoutSettlement(payout.id) : Promise.resolve(null),
    ]);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.post(
  '/api/requests/:requestId/complete-cash',
  requireAuth,
  asyncHandler(async (req, res) => {
    const request = await get('SELECT * FROM ride_requests WHERE id = ?', [req.params.requestId]);

    if (!request) {
      throw createHttpError(404, 'Ride request not found.');
    }

    ensureRequestOwner(request, req.auth, 'driver');
    ensureRequestStatus(request, ['inProgress'], 'Cash completion');

    const customer = await getCustomerProfile(request.customer_id);
    const driver = await get('SELECT * FROM drivers WHERE id = ?', [request.driver_id]);
    const payment = await get('SELECT * FROM payments WHERE request_id = ?', [request.id]);

    if (!customer || !driver || !payment) {
      throw createHttpError(400, 'Ride payment record is incomplete.');
    }

    if (payment.method !== 'cash') {
      throw createHttpError(400, 'This trip requires M-Pesa verification before completion.');
    }

    const completedAt = now();
    const receiptNumber = payment.receipt_number || generateReceiptNumber('BDV-CASH');
    const alertIds = [];

    await withTransaction(async () => {
      await run(
        `
          UPDATE ride_requests
          SET
            status = 'completed',
            updated_at = ?,
            completed_at = ?
          WHERE id = ?
        `,
        [completedAt, completedAt, request.id]
      );

      await run(
        `
          UPDATE payments
          SET
            provider = 'cash',
            status = 'confirmed',
            confirmed_at = ?,
            verified_at = ?,
            receipt_number = ?,
            receipt_issued_at = NULL,
            verification_reference = ?,
            external_reference = NULL,
            failure_reason = NULL
          WHERE request_id = ?
        `,
        [completedAt, completedAt, receiptNumber, 'cash-handover', request.id]
      );

      await upsertPayoutForRequest({
        requestId: request.id,
        paymentId: payment.id,
        driverId: driver.id,
        amountKes: payment.amount_kes,
        method: 'cash-handover',
        status: 'paid',
        paidAt: completedAt,
        note: 'Cash collected directly by the driver.',
      });

      await run('UPDATE drivers SET available = 1, updated_at = ? WHERE id = ?', [
        completedAt,
        driver.id,
      ]);

      alertIds.push(
        await insertAlert({
        recipientRole: 'customer',
        recipientId: customer.id,
        to: customer.email,
        phone: customer.phone,
        kind: 'payment',
        subject: 'Cash payment received',
        body: `Your cash payment of KES ${payment.amount_kes} for the Bedriva trip with ${driver.full_name} has been marked as received.`,
        })
      );

      alertIds.push(
        await insertAlert({
          recipientRole: 'driver',
          recipientId: driver.id,
          to: driver.email,
          phone: driver.phone,
          kind: 'payment',
          subject: 'Cash trip closed',
          body: `Cash collection for the trip with ${customer.fullName} has been confirmed at KES ${payment.amount_kes}.`,
        })
      );
    });

    await Promise.all([queueAlertDeliveryJobs(alertIds), queueReceiptIssuance(payment.id)]);

    res.json({ bootstrap: await buildBootstrap(req.auth) });
  })
);

app.use((error, req, res, next) => {
  if (error?.code === 'LIMIT_FILE_SIZE') {
    res.status(400).json({ error: 'Image files must be 6 MB or smaller.' });
    return;
  }

  if (error?.code === 'SQLITE_CONSTRAINT') {
    res.status(400).json({ error: 'That value already exists in the database.' });
    return;
  }

  const status = error?.status || 500;
  const message = error?.message || 'Internal server error.';

  if (status >= 500) {
    console.error(error);
  }

  res.status(status).json({ error: message });
});

async function startServer() {
  await initializeDatabase();
  const backgroundJobWorker = createBackgroundJobWorker();
  await backgroundJobWorker.start();

  return new Promise((resolve, reject) => {
    const server = app
      .listen(port, () => {
        console.log(`Bedriva API listening on http://localhost:${port}`);
        const originalClose = server.close.bind(server);

        server.close = (callback) => {
          backgroundJobWorker
            .stop()
            .then(() => originalClose(callback))
            .catch((error) => {
              if (typeof callback === 'function') {
                callback(error);
                return;
              }

              server.emit('error', error);
            });

          return server;
        };

        resolve(server);
      })
      .once('error', async (error) => {
        try {
          await backgroundJobWorker.stop();
        } catch (stopError) {
          // Preserve the original startup failure.
        }

        reject(error);
      });
  });
}

if (require.main === module) {
  startServer().catch((error) => {
    console.error('Failed to start Bedriva API', error);
    process.exit(1);
  });
}

module.exports = {
  app,
  startServer,
};
