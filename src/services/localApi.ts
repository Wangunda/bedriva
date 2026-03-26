/**
 * Local API — a complete offline replacement for api.ts.
 *
 * All data is stored in AsyncStorage via localStore.ts.
 * No network calls are made. bcryptjs handles PIN hashing.
 * Seeded demo data is inserted on first launch.
 */
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';

import { localStore } from './localStore';
import type {
  StoredCustomer,
  StoredDriver,
  StoredPayment,
  StoredPayout,
  StoredReport,
  StoredRequest,
  StoredReview,
  StoredShare,
} from './localStore';
import { SERVICE_LOCATIONS, serviceLocationToPlace } from '../constants/locations';
import { calculateDistanceKm } from '../utils/geo';
import { ApiError } from './apiErrors';
import type {
  AuthResponse,
  BootstrapPayload,
  CustomerProfile,
  CustomerProfileUpdate,
  CustomerRegistrationInput,
  DriverProfile,
  DriverProfileUpdate,
  DriverRegistrationInput,
  LoginInput,
  PaymentRecord,
  PayoutRecord,
  Place,
  PlaceSearchResult,
  ReviewInput,
  ReviewRecord,
  RideRequest,
  RideRequestInput,
  SupportReport,
  SupportReportInput,
  TrackingPayload,
  TripShareInput,
  TripShareRecord,
  UploadCategory,
  UploadedImage,
} from '../types';
import type { ImagePickerAsset } from 'expo-image-picker';

// ── Helpers ───────────────────────────────────────────────────

function ts() {
  return new Date().toISOString();
}

function hashPin(pin: string): string {
  return bcrypt.hashSync(pin, 6);
}

function checkPin(pin: string, hash: string): boolean {
  return bcrypt.compareSync(pin, hash);
}

function normalizePhone(phone: string): string {
  const d = String(phone ?? '').replace(/\s+/g, '');
  if (/^07\d{8}$/.test(d)) return `+254${d.slice(1)}`;
  if (/^7\d{8}$/.test(d)) return `+254${d}`;
  if (/^\+2547\d{8}$/.test(d)) return d;
  return d;
}

// ── Token ─────────────────────────────────────────────────────

const TOKEN_PREFIX = 'local:';

function makeToken(userId: string, role: string): string {
  return `${TOKEN_PREFIX}${userId}:${role}`;
}

export function parseLocalToken(token: string | null): { userId: string; role: string } | null {
  if (!token?.startsWith(TOKEN_PREFIX)) return null;
  const rest = token.slice(TOKEN_PREFIX.length);
  const idx = rest.indexOf(':');
  if (idx < 0) return null;
  return { userId: rest.slice(0, idx), role: rest.slice(idx + 1) };
}

function requireSession(token: string | null): { userId: string; role: string } {
  const s = parseLocalToken(token);
  if (!s) throw new ApiError('Session expired.', { code: 'auth', status: 401, path: '/', method: 'GET' });
  return s;
}

// ── Demo seed ─────────────────────────────────────────────────

async function ensureSeeded(): Promise<void> {
  if (await localStore.isSeeded()) return;

  const now = ts();
  const driver1: StoredDriver = {
    id: 'demo-driver-1',
    fullName: 'Martin Njoroge',
    idNumber: '12345678',
    drivingLicense: 'DL-MN-2020',
    phone: '+254712345111',
    email: 'martin@bedriva.co.ke',
    profileImageUri: '',
    emergencyContactName: 'Jane Njoroge',
    emergencyContactPhone: '+254712345112',
    verificationStatus: 'verified',
    verifiedAt: now,
    experienceYears: 5,
    feePerKm: 50,
    locationKey: 'westlands',
    backgroundLocationEnabled: false,
    currentLat: -1.2676,
    currentLng: 36.8108,
    currentHeading: null,
    currentSpeedKph: null,
    lastLocationAt: now,
    available: true,
    averageRating: 4.8,
    reviewCount: 24,
    pinHash: hashPin('1111'),
    createdAt: now,
    updatedAt: now,
  };
  const driver2: StoredDriver = {
    id: 'demo-driver-2',
    fullName: 'Alice Wanjiku',
    idNumber: '23456789',
    drivingLicense: 'DL-AW-2021',
    phone: '+254712345222',
    email: 'alice@bedriva.co.ke',
    profileImageUri: '',
    emergencyContactName: 'Bob Wanjiku',
    emergencyContactPhone: '+254712345223',
    verificationStatus: 'verified',
    verifiedAt: now,
    experienceYears: 3,
    feePerKm: 55,
    locationKey: 'kilimani',
    backgroundLocationEnabled: false,
    currentLat: -1.2921,
    currentLng: 36.7838,
    currentHeading: null,
    currentSpeedKph: null,
    lastLocationAt: now,
    available: true,
    averageRating: 4.5,
    reviewCount: 12,
    pinHash: hashPin('2222'),
    createdAt: now,
    updatedAt: now,
  };
  const driver3: StoredDriver = {
    id: 'demo-driver-3',
    fullName: 'Peter Kamau',
    idNumber: '34567890',
    drivingLicense: 'DL-PK-2019',
    phone: '+254712345333',
    email: 'peter@bedriva.co.ke',
    profileImageUri: '',
    verificationStatus: 'pendingReview',
    experienceYears: 7,
    feePerKm: 45,
    locationKey: 'upper-hill',
    backgroundLocationEnabled: false,
    available: false,
    averageRating: 0,
    reviewCount: 0,
    pinHash: hashPin('3333'),
    createdAt: now,
    updatedAt: now,
  };
  const customer1: StoredCustomer = {
    id: 'demo-customer-1',
    fullName: 'Demo Customer',
    phone: '+254712345678',
    email: 'customer@bedriva.co.ke',
    profileImageUri: '',
    plateNumber: 'KDA 123A',
    carMakeModel: 'Toyota Corolla',
    carColor: 'Silver',
    carDetails: '2018 model, automatic',
    carImageUri: '',
    pinHash: hashPin('1234'),
    createdAt: now,
    updatedAt: now,
  };

  await localStore.saveDrivers([driver1, driver2, driver3]);
  await localStore.saveCustomers([customer1]);
  await localStore.markSeeded();
}

// ── Type converters ───────────────────────────────────────────

function toCustomerProfile(c: StoredCustomer): CustomerProfile {
  return {
    id: c.id,
    role: 'customer',
    fullName: c.fullName,
    idNumber: c.idNumber,
    phone: c.phone,
    email: c.email,
    profileImageUri: c.profileImageUri,
    emergencyContact: c.emergencyContactName
      ? { name: c.emergencyContactName, phone: c.emergencyContactPhone ?? '' }
      : undefined,
    vehicle: {
      plateNumber: c.plateNumber ?? '',
      makeModel: c.carMakeModel ?? '',
      color: c.carColor ?? '',
      details: c.carDetails ?? '',
      imageUri: c.carImageUri ?? '',
    },
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

function toDriverProfile(d: StoredDriver): DriverProfile {
  return {
    id: d.id,
    role: 'driver',
    fullName: d.fullName,
    idNumber: d.idNumber,
    drivingLicense: d.drivingLicense,
    phone: d.phone,
    email: d.email,
    profileImageUri: d.profileImageUri ?? '',
    experienceYears: d.experienceYears,
    feePerKm: d.feePerKm,
    locationKey: d.locationKey as DriverProfile['locationKey'],
    backgroundLocationEnabled: d.backgroundLocationEnabled,
    currentLocation:
      d.currentLat != null && d.currentLng != null
        ? {
            latitude: d.currentLat,
            longitude: d.currentLng,
            heading: d.currentHeading,
            speedKph: d.currentSpeedKph,
            updatedAt: d.lastLocationAt,
          }
        : undefined,
    emergencyContact: d.emergencyContactName
      ? { name: d.emergencyContactName, phone: d.emergencyContactPhone ?? '' }
      : undefined,
    verificationStatus: d.verificationStatus,
    verificationNotes: d.verificationNotes,
    verifiedAt: d.verifiedAt,
    averageRating: d.averageRating,
    reviewCount: d.reviewCount,
    available: d.available,
    createdAt: d.createdAt,
    updatedAt: d.updatedAt,
  };
}

function toRideRequest(r: StoredRequest): RideRequest {
  return {
    id: r.id,
    customerId: r.customerId,
    driverId: r.driverId ?? '',
    pickupKey: r.pickupKey as RideRequest['pickupKey'],
    destinationKey: r.destinationKey as RideRequest['destinationKey'],
    pickup: {
      name: r.pickupName,
      address: r.pickupAddress,
      coordinates: { latitude: r.pickupLat, longitude: r.pickupLng },
    },
    destination: {
      name: r.destinationName,
      address: r.destinationAddress,
      coordinates: { latitude: r.destinationLat, longitude: r.destinationLng },
    },
    pickupNotes: r.pickupNotes,
    destinationNotes: r.destinationNotes,
    status: r.status as RideRequest['status'],
    paymentMethod: r.paymentMethod as RideRequest['paymentMethod'],
    quotedDistanceKm: r.quotedDistanceKm,
    quotedAmountKes: r.quotedAmountKes,
    estimatedDurationMinutes: r.estimatedDurationMinutes,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
    acceptedAt: r.acceptedAt,
    arrivedAt: r.arrivedAt,
    startedAt: r.startedAt,
    rejectedAt: r.rejectedAt,
    responseNote: r.responseNote,
    cancelledAt: r.cancelledAt,
    cancelledBy: r.cancelledBy as RideRequest['cancelledBy'],
    cancellationReason: r.cancellationReason,
    completedAt: r.completedAt,
  };
}

function toPaymentRecord(p: StoredPayment): PaymentRecord {
  return {
    id: p.id,
    requestId: p.requestId,
    method: p.method as PaymentRecord['method'],
    provider: p.provider as PaymentRecord['provider'],
    amountKes: p.amountKes,
    status: p.status as PaymentRecord['status'],
    initiatedAt: p.initiatedAt,
    confirmedAt: p.confirmedAt,
    verifiedAt: p.verifiedAt,
    receiptNumber: p.receiptNumber,
    failureReason: p.failureReason,
    createdAt: p.createdAt,
  };
}

function toPayoutRecord(p: StoredPayout): PayoutRecord {
  return {
    id: p.id,
    requestId: p.requestId,
    paymentId: p.paymentId,
    driverId: p.driverId,
    method: p.method as PayoutRecord['method'],
    status: p.status as PayoutRecord['status'],
    grossAmountKes: p.grossAmountKes,
    platformFeeKes: p.platformFeeKes,
    driverAmountKes: p.driverAmountKes,
    reference: p.reference,
    note: p.note,
    paidAt: p.paidAt,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
  };
}

function toReviewRecord(r: StoredReview): ReviewRecord {
  return {
    id: r.id,
    requestId: r.requestId,
    customerId: r.customerId,
    driverId: r.driverId,
    rating: r.rating,
    review: r.review,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

function toTripShare(s: StoredShare): TripShareRecord {
  return {
    id: s.id,
    requestId: s.requestId,
    customerId: s.customerId,
    contactName: s.contactName,
    contactPhone: s.contactPhone,
    contactEmail: s.contactEmail,
    message: s.message,
    status: s.status as TripShareRecord['status'],
    revokedAt: s.revokedAt,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

function toSupportReport(r: StoredReport): SupportReport {
  return {
    id: r.id,
    requestId: r.requestId,
    reporterRole: r.reporterRole as SupportReport['reporterRole'],
    reporterId: r.reporterId,
    category: r.category as SupportReport['category'],
    severity: r.severity as SupportReport['severity'],
    subject: r.subject,
    description: r.description,
    status: r.status as SupportReport['status'],
    resolvedAt: r.resolvedAt,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  };
}

// ── Bootstrap builder ─────────────────────────────────────────

async function buildBootstrap(userId: string, role: string): Promise<BootstrapPayload> {
  await ensureSeeded();

  const [
    allCustomers,
    allDrivers,
    allRequests,
    allPayments,
    allPayouts,
    allReviews,
    allShares,
    allReports,
    allAlerts,
  ] = await Promise.all([
    localStore.getCustomers(),
    localStore.getDrivers(),
    localStore.getRequests(),
    localStore.getPayments(),
    localStore.getPayouts(),
    localStore.getReviews(),
    localStore.getShares(),
    localStore.getReports(),
    localStore.getAlerts(),
  ]);

  const session = { role: role as BootstrapPayload['session']['role'], userId };

  if (role === 'customer') {
    const myRequests = allRequests.filter(r => r.customerId === userId);
    const myReqIds = new Set(myRequests.map(r => r.id));
    const me = allCustomers.find(c => c.id === userId)!;

    return {
      session,
      admins: [],
      customers: me ? [toCustomerProfile(me)] : [],
      drivers: allDrivers.filter(d => d.verificationStatus === 'verified').map(toDriverProfile),
      requests: myRequests.map(toRideRequest),
      payments: allPayments.filter(p => myReqIds.has(p.requestId)).map(toPaymentRecord),
      payouts: [],
      reviews: allReviews.filter(r => myReqIds.has(r.requestId)).map(toReviewRecord),
      tripShares: allShares.filter(s => myReqIds.has(s.requestId)).map(toTripShare),
      supportReports: allReports.filter(r => r.reporterId === userId).map(toSupportReport),
      alerts: allAlerts
        .filter(a => a.recipientId === userId)
        .map(a => ({
          id: a.id,
          recipientRole: a.recipientRole as any,
          recipientId: a.recipientId,
          to: a.to,
          phone: a.phone,
          kind: a.kind as any,
          subject: a.subject,
          body: a.body,
          status: a.status as any,
          emailStatus: a.emailStatus as any,
          pushStatus: a.pushStatus as any,
          smsStatus: a.smsStatus as any,
          createdAt: a.createdAt,
        })),
      currentAdmin: null,
      currentCustomer: me ? toCustomerProfile(me) : null,
      currentDriver: null,
    };
  }

  if (role === 'driver') {
    const me = allDrivers.find(d => d.id === userId)!;
    const myDriverRequests = allRequests.filter(r => r.driverId === userId);
    const pendingRequests = allRequests.filter(r => r.status === 'pending' && r.driverId !== userId);
    const visibleRequests = [
      ...myDriverRequests,
      ...pendingRequests.filter(pr => !myDriverRequests.some(mr => mr.id === pr.id)),
    ];
    const myReqIds = new Set(myDriverRequests.map(r => r.id));

    return {
      session,
      admins: [],
      customers: allCustomers.map(toCustomerProfile),
      drivers: allDrivers.map(toDriverProfile),
      requests: visibleRequests.map(toRideRequest),
      payments: allPayments.filter(p => myReqIds.has(p.requestId)).map(toPaymentRecord),
      payouts: allPayouts.filter(p => p.driverId === userId).map(toPayoutRecord),
      reviews: allReviews.filter(r => r.driverId === userId).map(toReviewRecord),
      tripShares: [],
      supportReports: allReports.filter(r => r.reporterId === userId).map(toSupportReport),
      alerts: allAlerts
        .filter(a => a.recipientId === userId)
        .map(a => ({
          id: a.id,
          recipientRole: a.recipientRole as any,
          recipientId: a.recipientId,
          to: a.to,
          phone: a.phone,
          kind: a.kind as any,
          subject: a.subject,
          body: a.body,
          status: a.status as any,
          emailStatus: a.emailStatus as any,
          pushStatus: a.pushStatus as any,
          smsStatus: a.smsStatus as any,
          createdAt: a.createdAt,
        })),
      currentAdmin: null,
      currentCustomer: null,
      currentDriver: me ? toDriverProfile(me) : null,
    };
  }

  return {
    session,
    admins: [],
    customers: [],
    drivers: [],
    requests: [],
    payments: [],
    payouts: [],
    reviews: [],
    tripShares: [],
    supportReports: [],
    alerts: [],
    currentAdmin: null,
    currentCustomer: null,
    currentDriver: null,
  };
}

function withBootstrap(userId: string, role: string) {
  return buildBootstrap(userId, role).then(bootstrap => ({ bootstrap }));
}

// ── Payout helper ─────────────────────────────────────────────

async function createPayoutForRequest(
  requestId: string,
  paymentId: string,
  driverId: string,
  amountKes: number,
  method: 'cash-handover' | 'mpesa-settlement'
): Promise<void> {
  const existing = await localStore.getPayoutByRequestId(requestId);
  if (existing) return;

  const gross = amountKes;
  const fee = Math.ceil(gross * 0.1);
  const net = gross - fee;
  const now = ts();

  const payout: StoredPayout = {
    id: uuidv4(),
    requestId,
    paymentId,
    driverId,
    method,
    status: 'pending',
    grossAmountKes: gross,
    platformFeeKes: fee,
    driverAmountKes: net,
    reference: `PAY-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addPayout(payout);
}

// ── Exported API functions ────────────────────────────────────

export async function uploadImage(
  asset: ImagePickerAsset,
  _category: UploadCategory
): Promise<UploadedImage> {
  // In local mode return the local URI — no cloud upload
  return { imageUrl: asset.uri, publicId: `local:${uuidv4()}` };
}

export async function registerCustomer(input: CustomerRegistrationInput): Promise<AuthResponse> {
  await ensureSeeded();
  const phone = normalizePhone(input.phone);
  const email = input.email.toLowerCase().trim();

  if (await localStore.getCustomerByPhone(phone)) {
    throw new ApiError('A customer with this phone number already exists.', {
      code: 'conflict',
      status: 409,
      path: '/auth/register/customer',
      method: 'POST',
    });
  }
  if (await localStore.getCustomerByEmail(email)) {
    throw new ApiError('A customer with this email already exists.', {
      code: 'conflict',
      status: 409,
      path: '/auth/register/customer',
      method: 'POST',
    });
  }

  const now = ts();
  const id = uuidv4();
  const customer: StoredCustomer = {
    id,
    fullName: input.fullName.trim(),
    idNumber: input.idNumber?.trim(),
    phone,
    email,
    profileImageUri: input.profileImageUri,
    emergencyContactName: input.emergencyContactName?.trim(),
    emergencyContactPhone: input.emergencyContactPhone
      ? normalizePhone(input.emergencyContactPhone)
      : undefined,
    pinHash: hashPin(input.pin),
    plateNumber: input.plateNumber?.trim(),
    carMakeModel: input.carMakeModel?.trim(),
    carColor: input.carColor?.trim(),
    carDetails: input.carDetails?.trim(),
    carImageUri: input.carImageUri,
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addCustomer(customer);

  const token = makeToken(id, 'customer');
  const bootstrap = await buildBootstrap(id, 'customer');
  return { token, bootstrap };
}

export async function registerDriver(input: DriverRegistrationInput): Promise<AuthResponse> {
  await ensureSeeded();
  const phone = normalizePhone(input.phone);
  const email = input.email ? input.email.toLowerCase().trim() : undefined;

  if (await localStore.getDriverByPhone(phone)) {
    throw new ApiError('A driver with this phone number already exists.', {
      code: 'conflict',
      status: 409,
      path: '/auth/register/driver',
      method: 'POST',
    });
  }
  if (email && (await localStore.getDriverByEmail(email))) {
    throw new ApiError('A driver with this email already exists.', {
      code: 'conflict',
      status: 409,
      path: '/auth/register/driver',
      method: 'POST',
    });
  }

  const now = ts();
  const id = uuidv4();
  const locationCoords = SERVICE_LOCATIONS.find(l => l.key === input.locationKey)?.coordinates;

  const driver: StoredDriver = {
    id,
    fullName: input.fullName.trim(),
    idNumber: input.idNumber.trim(),
    drivingLicense: input.drivingLicense.trim(),
    phone,
    email,
    profileImageUri: input.profileImageUri,
    emergencyContactName: input.emergencyContactName?.trim(),
    emergencyContactPhone: input.emergencyContactPhone
      ? normalizePhone(input.emergencyContactPhone)
      : undefined,
    verificationStatus: 'pendingReview',
    experienceYears: input.experienceYears,
    feePerKm: input.feePerKm,
    locationKey: input.locationKey,
    backgroundLocationEnabled: input.backgroundLocationEnabled ?? false,
    currentLat: locationCoords?.latitude,
    currentLng: locationCoords?.longitude,
    available: false,
    averageRating: 0,
    reviewCount: 0,
    pinHash: hashPin(input.pin),
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addDriver(driver);

  const token = makeToken(id, 'driver');
  const bootstrap = await buildBootstrap(id, 'driver');
  return { token, bootstrap };
}

export async function login(input: LoginInput): Promise<AuthResponse> {
  await ensureSeeded();
  const phone = normalizePhone(input.phone);

  if (input.role === 'customer') {
    const c = await localStore.getCustomerByPhone(phone);
    if (!c || !checkPin(input.pin, c.pinHash)) {
      throw new ApiError('Incorrect phone number or PIN.', {
        code: 'auth',
        status: 401,
        path: '/auth/login',
        method: 'POST',
      });
    }
    const token = makeToken(c.id, 'customer');
    const bootstrap = await buildBootstrap(c.id, 'customer');
    return { token, bootstrap };
  }

  if (input.role === 'driver') {
    const d = await localStore.getDriverByPhone(phone);
    if (!d || !checkPin(input.pin, d.pinHash)) {
      throw new ApiError('Incorrect phone number or PIN.', {
        code: 'auth',
        status: 401,
        path: '/auth/login',
        method: 'POST',
      });
    }
    const token = makeToken(d.id, 'driver');
    const bootstrap = await buildBootstrap(d.id, 'driver');
    return { token, bootstrap };
  }

  throw new ApiError('Admin sign-in is available at the Bedriva web dashboard.', {
    code: 'auth',
    status: 401,
    path: '/auth/login',
    method: 'POST',
  });
}

export async function logout(_token: string): Promise<void> {
  // Nothing to invalidate in local mode
}

export async function fetchBootstrap(token: string): Promise<BootstrapPayload> {
  const s = requireSession(token);
  return buildBootstrap(s.userId, s.role);
}

export async function updateCustomerProfile(
  input: CustomerProfileUpdate,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId } = requireSession(token);
  const phone = normalizePhone(input.phone);
  const email = input.email.toLowerCase().trim();

  // Check for phone/email conflicts with other customers
  const all = await localStore.getCustomers();
  const conflictPhone = all.find(c => c.phone === phone && c.id !== userId);
  const conflictEmail = all.find(c => c.email === email && c.id !== userId);
  if (conflictPhone) throw new ApiError('Phone number is already in use.', { code: 'conflict', status: 409, path: '/customers/me', method: 'PATCH' });
  if (conflictEmail) throw new ApiError('Email address is already in use.', { code: 'conflict', status: 409, path: '/customers/me', method: 'PATCH' });

  const patch: Partial<StoredCustomer> = {
    fullName: input.fullName.trim(),
    idNumber: input.idNumber?.trim(),
    phone,
    email,
    profileImageUri: input.profileImageUri,
    emergencyContactName: input.emergencyContactName?.trim(),
    emergencyContactPhone: input.emergencyContactPhone
      ? normalizePhone(input.emergencyContactPhone)
      : undefined,
    plateNumber: input.plateNumber?.trim(),
    carMakeModel: input.carMakeModel?.trim(),
    carColor: input.carColor?.trim(),
    carDetails: input.carDetails?.trim(),
    carImageUri: input.carImageUri,
  };
  if (input.pin) patch.pinHash = hashPin(input.pin);

  await localStore.updateCustomer(userId, patch);
  return withBootstrap(userId, 'customer');
}

export async function updateDriverProfile(
  input: DriverProfileUpdate,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId } = requireSession(token);
  const phone = normalizePhone(input.phone);
  const email = input.email ? input.email.toLowerCase().trim() : undefined;

  const all = await localStore.getDrivers();
  const conflictPhone = all.find(d => d.phone === phone && d.id !== userId);
  if (conflictPhone) throw new ApiError('Phone number is already in use.', { code: 'conflict', status: 409, path: '/drivers/me', method: 'PATCH' });
  if (email) {
    const conflictEmail = all.find(d => d.email === email && d.id !== userId);
    if (conflictEmail) throw new ApiError('Email address is already in use.', { code: 'conflict', status: 409, path: '/drivers/me', method: 'PATCH' });
  }

  const patch: Partial<StoredDriver> = {
    fullName: input.fullName.trim(),
    idNumber: input.idNumber.trim(),
    drivingLicense: input.drivingLicense.trim(),
    phone,
    email,
    profileImageUri: input.profileImageUri,
    emergencyContactName: input.emergencyContactName?.trim(),
    emergencyContactPhone: input.emergencyContactPhone
      ? normalizePhone(input.emergencyContactPhone)
      : undefined,
    experienceYears: input.experienceYears,
    feePerKm: input.feePerKm,
    locationKey: input.locationKey,
    backgroundLocationEnabled: input.backgroundLocationEnabled ?? false,
  };
  if (input.pin) patch.pinHash = hashPin(input.pin);

  await localStore.updateDriver(userId, patch);
  return withBootstrap(userId, 'driver');
}

export async function toggleDriverAvailability(
  available: boolean,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId } = requireSession(token);
  await localStore.updateDriver(userId, { available });
  return withBootstrap(userId, 'driver');
}

export async function createRideRequest(
  input: RideRequestInput,
  token: string
): Promise<{ request: RideRequest; bootstrap: BootstrapPayload }> {
  const { userId } = requireSession(token);

  const pickup = input.pickup;
  const dest = input.destination;
  const distKm = calculateDistanceKm(pickup.coordinates, dest.coordinates);
  const driver = await localStore.getDriverById(input.driverId);
  const feePerKm = driver?.feePerKm ?? 50;
  const amountKes = Math.ceil(Math.max(distKm, 1) * feePerKm);
  const etaMin = Math.max(2, Math.ceil((distKm / 25) * 60));
  const now = ts();
  const id = uuidv4();

  const req: StoredRequest = {
    id,
    customerId: userId,
    driverId: input.driverId,
    pickupKey: input.pickupKey,
    destinationKey: input.destinationKey,
    pickupName: pickup.name,
    pickupAddress: pickup.address,
    pickupLat: pickup.coordinates.latitude,
    pickupLng: pickup.coordinates.longitude,
    destinationName: dest.name,
    destinationAddress: dest.address,
    destinationLat: dest.coordinates.latitude,
    destinationLng: dest.coordinates.longitude,
    pickupNotes: input.pickupNotes,
    destinationNotes: input.destinationNotes,
    status: 'pending',
    paymentMethod: input.paymentMethod,
    quotedDistanceKm: distKm,
    quotedAmountKes: amountKes,
    estimatedDurationMinutes: etaMin,
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addRequest(req);

  const bootstrap = await buildBootstrap(userId, 'customer');
  return { request: toRideRequest(req), bootstrap };
}

export async function acceptRideRequest(
  requestId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  await localStore.updateRequest(requestId, { status: 'accepted', acceptedAt: ts() });
  return withBootstrap(userId, role);
}

export async function rejectRideRequest(
  requestId: string,
  reason: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  await localStore.updateRequest(requestId, {
    status: 'rejected',
    rejectedAt: ts(),
    responseNote: reason,
  });
  return withBootstrap(userId, role);
}

export async function markDriverArrived(
  requestId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  await localStore.updateRequest(requestId, { status: 'arrived', arrivedAt: ts() });
  return withBootstrap(userId, role);
}

export async function markRideInProgress(
  requestId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  await localStore.updateRequest(requestId, { status: 'inProgress', startedAt: ts() });
  return withBootstrap(userId, role);
}

export async function initiateMpesaPayment(
  requestId: string,
  _phone: string | undefined,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const req = await localStore.getRequestById(requestId);
  if (!req) throw new ApiError('Request not found.', { code: 'notFound', status: 404, path: `/requests/${requestId}/payments/mpesa/initiate`, method: 'POST' });

  const existing = await localStore.getPaymentByRequestId(requestId);
  const now = ts();

  if (existing) {
    await localStore.updatePayment(existing.id, { status: 'initiated', initiatedAt: now });
  } else {
    const payment: StoredPayment = {
      id: uuidv4(),
      requestId,
      method: 'mpesa',
      provider: 'simulated-mpesa',
      amountKes: req.quotedAmountKes,
      status: 'initiated',
      initiatedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    await localStore.addPayment(payment);
  }

  return withBootstrap(userId, role);
}

export async function verifyRidePayment(
  requestId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const req = await localStore.getRequestById(requestId);
  if (!req) throw new ApiError('Request not found.', { code: 'notFound', status: 404, path: `/requests/${requestId}/payments/verify`, method: 'POST' });

  const payment = await localStore.getPaymentByRequestId(requestId);
  if (!payment) throw new ApiError('Payment not found.', { code: 'notFound', status: 404, path: `/requests/${requestId}/payments/verify`, method: 'POST' });

  const now = ts();
  await localStore.updatePayment(payment.id, {
    status: 'confirmed',
    confirmedAt: now,
    verifiedAt: now,
    receiptNumber: `SIM-${Date.now()}`,
  });

  // Automatically complete the ride on payment verification
  await localStore.updateRequest(requestId, { status: 'completed', completedAt: now });

  // Create payout for driver
  if (req.driverId) {
    await createPayoutForRequest(requestId, payment.id, req.driverId, req.quotedAmountKes, 'mpesa-settlement');
  }

  return withBootstrap(userId, role);
}

export async function cancelRideRequest(
  requestId: string,
  reason: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  await localStore.updateRequest(requestId, {
    status: 'cancelled',
    cancelledAt: ts(),
    cancelledBy: role,
    cancellationReason: reason,
  });
  return withBootstrap(userId, role);
}

export async function completePaidRide(
  requestId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const req = await localStore.getRequestById(requestId);
  if (!req) throw new ApiError('Request not found.', { code: 'notFound', status: 404, path: `/requests/${requestId}/complete-paid`, method: 'POST' });

  const now = ts();
  const payment = await localStore.getPaymentByRequestId(requestId);
  if (payment) {
    await localStore.updatePayment(payment.id, { status: 'confirmed', confirmedAt: now, receiptNumber: `RCP-${Date.now()}` });
    if (req.driverId) {
      await createPayoutForRequest(requestId, payment.id, req.driverId, req.quotedAmountKes, 'mpesa-settlement');
    }
  }

  await localStore.updateRequest(requestId, { status: 'completed', completedAt: now });
  return withBootstrap(userId, role);
}

export async function completeRideWithCash(
  requestId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const req = await localStore.getRequestById(requestId);
  if (!req) throw new ApiError('Request not found.', { code: 'notFound', status: 404, path: `/requests/${requestId}/complete-cash`, method: 'POST' });

  const now = ts();
  const payment: StoredPayment = {
    id: uuidv4(),
    requestId,
    method: 'cash',
    provider: 'cash',
    amountKes: req.quotedAmountKes,
    status: 'confirmed',
    confirmedAt: now,
    receiptNumber: `CASH-${Date.now()}`,
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addPayment(payment);
  await localStore.updateRequest(requestId, { status: 'completed', completedAt: now });
  if (req.driverId) {
    await createPayoutForRequest(requestId, payment.id, req.driverId, req.quotedAmountKes, 'cash-handover');
  }

  return withBootstrap(userId, role);
}

export async function submitRideReview(
  requestId: string,
  input: ReviewInput,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const req = await localStore.getRequestById(requestId);
  if (!req) throw new ApiError('Request not found.', { code: 'notFound', status: 404, path: `/requests/${requestId}/review`, method: 'POST' });

  const now = ts();
  const review: StoredReview = {
    id: uuidv4(),
    requestId,
    customerId: userId,
    driverId: req.driverId ?? '',
    rating: input.rating,
    review: input.review,
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addReview(review);

  // Recalculate driver rating
  if (req.driverId) {
    const allReviews = await localStore.getReviews();
    const driverReviews = allReviews.filter(r => r.driverId === req.driverId);
    const avg = driverReviews.reduce((sum, r) => sum + r.rating, 0) / driverReviews.length;
    await localStore.updateDriver(req.driverId, {
      averageRating: Math.round(avg * 10) / 10,
      reviewCount: driverReviews.length,
    });
  }

  return withBootstrap(userId, role);
}

export async function shareTrip(
  requestId: string,
  input: TripShareInput,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const now = ts();
  const share: StoredShare = {
    id: uuidv4(),
    requestId,
    customerId: userId,
    contactName: input.contactName,
    contactPhone: input.contactPhone,
    contactEmail: input.contactEmail,
    message: input.message,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addShare(share);
  return withBootstrap(userId, role);
}

export async function revokeTripShare(
  requestId: string,
  shareId: string,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  await localStore.updateShare(shareId, { status: 'revoked', revokedAt: ts() });
  return withBootstrap(userId, role);
}

export async function createSupportReport(
  input: SupportReportInput,
  token: string
): Promise<{ bootstrap: BootstrapPayload }> {
  const { userId, role } = requireSession(token);
  const now = ts();
  const report: StoredReport = {
    id: uuidv4(),
    requestId: input.requestId,
    reporterRole: role,
    reporterId: userId,
    category: input.category,
    severity: input.severity,
    subject: input.subject,
    description: input.description,
    status: 'open',
    createdAt: now,
    updatedAt: now,
  };
  await localStore.addReport(report);
  return withBootstrap(userId, role);
}

export async function searchPlaces(
  query: string,
  _token: string,
  _focus?: { latitude: number; longitude: number }
): Promise<PlaceSearchResult[]> {
  const q = query.toLowerCase().trim();
  const results = q
    ? SERVICE_LOCATIONS.filter(
        l =>
          l.name.toLowerCase().includes(q) ||
          l.address.toLowerCase().includes(q) ||
          l.zone.toLowerCase().includes(q)
      )
    : SERVICE_LOCATIONS;
  return results.map(serviceLocationToPlace);
}

export async function reverseGeocodeLocation(
  coordinates: { latitude: number; longitude: number },
  _token: string
): Promise<Place> {
  let nearest: { loc: typeof SERVICE_LOCATIONS[0]; dist: number } | null = null;
  for (const loc of SERVICE_LOCATIONS) {
    const dist = calculateDistanceKm(coordinates, loc.coordinates);
    if (!nearest || dist < nearest.dist) nearest = { loc, dist };
  }
  if (nearest && nearest.dist < 5) {
    return serviceLocationToPlace(nearest.loc);
  }
  return {
    name: 'Current location',
    address: `${coordinates.latitude.toFixed(4)}, ${coordinates.longitude.toFixed(4)}`,
    coordinates,
  };
}

export async function previewTrip(
  input: RideRequestInput,
  _token: string
): Promise<{
  driver: DriverProfile;
  pickup: Place;
  destination: Place;
  preview: {
    driverToPickup: { distanceKm: number; durationMinutes: number; etaAt: string; coordinates: { latitude: number; longitude: number }[]; steps: { instruction: string; distanceKm: number; durationMinutes: number; type: string }[] };
    tripRoute: { distanceKm: number; durationMinutes: number; etaAt: string; coordinates: { latitude: number; longitude: number }[]; steps: { instruction: string; distanceKm: number; durationMinutes: number; type: string }[] };
    pickupDistanceKm: number;
    tripDistanceKm: number;
    driverEtaMinutes: number;
    estimatedDurationMinutes: number;
    amountKes: number;
  };
}> {
  const driver = await localStore.getDriverById(input.driverId);
  if (!driver) {
    throw new ApiError('Driver not found.', {
      code: 'notFound',
      status: 404,
      path: '/maps/trip-preview',
      method: 'POST',
    });
  }

  const pickupCoords = input.pickup.coordinates;
  const destCoords = input.destination.coordinates;
  const driverCoords =
    driver.currentLat != null && driver.currentLng != null
      ? { latitude: driver.currentLat, longitude: driver.currentLng }
      : SERVICE_LOCATIONS.find(l => l.key === driver.locationKey)?.coordinates ?? pickupCoords;

  const AVG_SPEED = 25;
  const pickupDistKm = calculateDistanceKm(driverCoords, pickupCoords);
  const tripDistKm = calculateDistanceKm(pickupCoords, destCoords);
  const driverEtaMin = Math.max(1, Math.ceil((pickupDistKm / AVG_SPEED) * 60));
  const tripDurMin = Math.max(2, Math.ceil((tripDistKm / AVG_SPEED) * 60));
  const amountKes = Math.ceil(Math.max(tripDistKm, 1) * driver.feePerKm);
  const etaAt = new Date(Date.now() + (driverEtaMin + tripDurMin) * 60000).toISOString();

  const preview = {
    driverToPickup: {
      distanceKm: pickupDistKm,
      durationMinutes: driverEtaMin,
      etaAt,
      coordinates: [driverCoords, pickupCoords],
      steps: [
        {
          instruction: 'Head to pickup point',
          distanceKm: pickupDistKm,
          durationMinutes: driverEtaMin,
          type: 'driving',
        },
      ],
    },
    tripRoute: {
      distanceKm: tripDistKm,
      durationMinutes: tripDurMin,
      etaAt,
      coordinates: [pickupCoords, destCoords],
      steps: [
        {
          instruction: 'Drive to destination',
          distanceKm: tripDistKm,
          durationMinutes: tripDurMin,
          type: 'driving',
        },
      ],
    },
    pickupDistanceKm: pickupDistKm,
    tripDistanceKm: tripDistKm,
    driverEtaMinutes: driverEtaMin,
    estimatedDurationMinutes: tripDurMin,
    amountKes,
  };

  return {
    driver: toDriverProfile(driver),
    pickup: input.pickup,
    destination: input.destination,
    preview,
  };
}

export async function updateDriverLocation(
  input: {
    coordinates: { latitude: number; longitude: number };
    heading?: number | null;
    speedKph?: number | null;
  },
  token: string
): Promise<DriverProfile | null> {
  const { userId } = requireSession(token);
  await localStore.updateDriver(userId, {
    currentLat: input.coordinates.latitude,
    currentLng: input.coordinates.longitude,
    currentHeading: input.heading ?? null,
    currentSpeedKph: input.speedKph ?? null,
    lastLocationAt: ts(),
  });
  const updated = await localStore.getDriverById(userId);
  return updated ? toDriverProfile(updated) : null;
}

export async function fetchRequestTracking(
  requestId: string,
  token: string
): Promise<TrackingPayload> {
  const { userId, role } = requireSession(token);
  const req = await localStore.getRequestById(requestId);
  if (!req) {
    throw new ApiError('Request not found.', {
      code: 'notFound',
      status: 404,
      path: `/requests/${requestId}/tracking`,
      method: 'GET',
    });
  }

  const driver = req.driverId ? await localStore.getDriverById(req.driverId) : null;
  const payment = await localStore.getPaymentByRequestId(requestId);
  const payout = await localStore.getPayoutByRequestId(requestId);
  const review = await localStore.getReviewByRequestId(requestId);
  const allShares = await localStore.getShares();
  const allReports = await localStore.getReports();

  const rideRequest = toRideRequest(req);
  const driverProfile = driver ? toDriverProfile(driver) : null;
  const driverLiveLocation = driver?.currentLat != null
    ? {
        latitude: driver.currentLat,
        longitude: driver.currentLng!,
        heading: driver.currentHeading,
        speedKph: driver.currentSpeedKph,
        updatedAt: driver.lastLocationAt,
      }
    : null;

  const pickupCoords = { latitude: req.pickupLat, longitude: req.pickupLng };
  const destCoords = { latitude: req.destinationLat, longitude: req.destinationLng };
  const driverCoords = driverLiveLocation ?? pickupCoords;

  const isActive = ['accepted', 'arrived', 'inProgress'].includes(req.status);
  const nextStop =
    req.status === 'accepted' || req.status === 'arrived'
      ? rideRequest.pickup
      : req.status === 'inProgress'
        ? rideRequest.destination
        : null;

  const etaMinutes = isActive && nextStop
    ? Math.max(1, Math.ceil((calculateDistanceKm(driverCoords, nextStop.coordinates) / 25) * 60))
    : null;

  const activeRoute = isActive
    ? {
        distanceKm: calculateDistanceKm(driverCoords, nextStop?.coordinates ?? destCoords),
        durationMinutes: etaMinutes ?? 1,
        etaAt: new Date(Date.now() + (etaMinutes ?? 1) * 60000).toISOString(),
        coordinates: [driverCoords, nextStop?.coordinates ?? destCoords],
        steps: [],
      }
    : null;

  const overviewRoute = {
    distanceKm: calculateDistanceKm(pickupCoords, destCoords),
    durationMinutes: req.estimatedDurationMinutes ?? 10,
    etaAt: new Date(Date.now() + (req.estimatedDurationMinutes ?? 10) * 60000).toISOString(),
    coordinates: [pickupCoords, destCoords],
    steps: [],
  };

  return {
    request: rideRequest,
    driver: driverProfile!,
    payment: payment ? toPaymentRecord(payment) : (null as any),
    payout: payout ? toPayoutRecord(payout) : null,
    review: review ? toReviewRecord(review) : null,
    tripShares: allShares.filter(s => s.requestId === requestId).map(toTripShare),
    supportReports: allReports.filter(r => r.requestId === requestId).map(toSupportReport),
    driverLiveLocation,
    nextStop,
    etaMinutes,
    activeRoute,
    overviewRoute,
  };
}

export async function registerPushToken(): Promise<void> {
  // No-op in local mode
}

export async function unregisterPushToken(): Promise<void> {
  // No-op in local mode
}
