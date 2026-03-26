const fs = require('fs');
const path = require('path');

const smokeDatabasePath = path.join(__dirname, 'data', 'bedriva-smoke.sqlite');
const port = 4100;

process.env.BEDRIVA_API_PORT = String(port);
process.env.BEDRIVA_DB_PATH = smokeDatabasePath;

const seedDriverCredentials = {
  'seed-driver-martin': {
    phone: '+254712345111',
    pin: '1111',
  },
  'seed-driver-susan': {
    phone: '+254712345222',
    pin: '2222',
  },
  'seed-driver-kevin': {
    phone: '+254712345333',
    pin: '3333',
  },
};

const adminCredentials = {
  phone: '+254700000999',
  pin: '0000',
};

if (fs.existsSync(smokeDatabasePath)) {
  fs.unlinkSync(smokeDatabasePath);
}

const { closeDatabase } = require('./db');
const { startServer } = require('./index');

async function request(pathname, options = {}) {
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  const response = await fetch(`http://127.0.0.1:${port}${pathname}`, {
    ...options,
    headers,
  });
  const raw = await response.text();
  const payload = raw ? JSON.parse(raw) : null;

  if (!response.ok) {
    throw new Error(payload?.error || `Request failed with status ${response.status}.`);
  }

  return payload;
}

async function waitFor(label, reader, { intervalMs = 150, timeoutMs = 6000 } = {}) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() <= deadline) {
    const result = await reader();

    if (result) {
      return result;
    }

    await new Promise((resolve) => setTimeout(resolve, intervalMs));
  }

  throw new Error(`Timed out while waiting for ${label}.`);
}

async function main() {
  const server = await startServer();

  try {
    const health = await request('/api/health');
    if (health.status !== 'ok') {
      throw new Error('Health check did not return ok.');
    }

    const uniqueSuffix = String(Date.now()).slice(-6);
    const phone = `0712${uniqueSuffix}`;
    const email = `smoke-${uniqueSuffix}@bedriva.local`;

    const customerAuth = await request('/api/auth/register/customer', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Smoke Test Customer',
        idNumber: '12345678',
        phone,
        email,
        profileImageUri: '',
        emergencyContactName: 'Safety Contact',
        emergencyContactPhone: '+254700111222',
        plateNumber: 'KDA123A',
        carMakeModel: 'Toyota Axio',
        carColor: 'Silver',
        carDetails: 'Automatic, 4 seats',
        carImageUri: 'https://example.com/car.jpg',
        pin: '1234',
      }),
    });

    const availableDriver = customerAuth.bootstrap.drivers.find((driver) => driver.available);
    if (!availableDriver) {
      throw new Error('No seeded driver is available for smoke testing.');
    }

    const customerToken = customerAuth.token;

    await request('/api/notifications/push-token', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        token: 'ExponentPushToken[smoke-customer-token]',
        platform: 'expo',
        deviceLabel: 'smoke-test',
      }),
    });

    const createdRequest = await request('/api/requests', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        driverId: availableDriver.id,
        pickupKey: 'westlands',
        destinationKey: 'kilimani',
        paymentMethod: 'cash',
        pickupNotes: 'Customer pickup',
        destinationNotes: 'Drop-off',
      }),
    });

    if (createdRequest.request.status !== 'pending') {
      throw new Error('Ride request was not created in pending state.');
    }

    const driverCredentials = seedDriverCredentials[availableDriver.id];
    if (!driverCredentials) {
      throw new Error(`Missing smoke credentials for driver ${availableDriver.id}.`);
    }

    const driverAuth = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        role: 'driver',
        phone: driverCredentials.phone,
        pin: driverCredentials.pin,
      }),
    });

    if (driverAuth.bootstrap.requests.length !== 1) {
      throw new Error('Driver bootstrap did not return the assigned request.');
    }

    const accepted = await request(`/api/requests/${createdRequest.request.id}/accept`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const acceptedRequest = accepted.bootstrap.requests.find(
      (entry) => entry.id === createdRequest.request.id
    );

    if (!acceptedRequest || acceptedRequest.status !== 'accepted') {
      throw new Error('Accepted request was not returned in accepted state.');
    }

    const arrived = await request(`/api/requests/${createdRequest.request.id}/arrive`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const arrivedRequest = arrived.bootstrap.requests.find(
      (entry) => entry.id === createdRequest.request.id
    );

    if (!arrivedRequest || arrivedRequest.status !== 'arrived') {
      throw new Error('Arrival confirmation did not update the request state.');
    }

    await request(`/api/requests/${createdRequest.request.id}/start`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const completed = await request(`/api/requests/${createdRequest.request.id}/complete-cash`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const completedRequest = completed.bootstrap.requests.find(
      (entry) => entry.id === createdRequest.request.id
    );
    const completedPayment = completed.bootstrap.payments.find(
      (entry) => entry.requestId === createdRequest.request.id
    );
    const completedPayout = completed.bootstrap.payouts.find(
      (entry) => entry.requestId === createdRequest.request.id
    );

    if (!completedRequest || completedRequest.status !== 'completed') {
      throw new Error('Completed request was not returned in the driver bootstrap payload.');
    }

    if (!completedPayment || completedPayment.status !== 'confirmed') {
      throw new Error('Cash payment was not confirmed in the driver bootstrap payload.');
    }

    if (!completedPayment.receiptNumber) {
      throw new Error('Cash payment did not generate a receipt number.');
    }

    if (!completedPayout || completedPayout.status !== 'paid') {
      throw new Error('Cash trip payout was not marked as paid.');
    }

    const cashReceiptState = await waitFor('cash receipt issuance', async () => {
      const bootstrap = await request('/api/bootstrap', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
      });
      const payment = bootstrap.payments.find((entry) => entry.requestId === createdRequest.request.id);

      return payment?.receiptIssuedAt ? { bootstrap, payment } : null;
    });

    if (!cashReceiptState.payment.receiptIssuedAt) {
      throw new Error('Cash receipt was not issued by the background worker.');
    }

    const sharedTrip = await request(`/api/requests/${createdRequest.request.id}/share`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        contactName: 'Family Contact',
        contactPhone: '+254711223344',
        contactEmail: 'family-share@bedriva.local',
        message: 'Please track this trip.',
      }),
    });

    const tripShare = sharedTrip.bootstrap.tripShares.find(
      (entry) => entry.requestId === createdRequest.request.id
    );

    if (!tripShare || tripShare.status !== 'active') {
      throw new Error('Trip share was not created in active state.');
    }

    const deliveredTripShare = await waitFor('trip share delivery', async () => {
      const bootstrap = await request('/api/bootstrap', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
      });
      const share = bootstrap.tripShares.find((entry) => entry.id === tripShare.id);

      return share?.deliveryStatus && share.deliveryStatus !== 'queued' ? share : null;
    });

    if (!deliveredTripShare || deliveredTripShare.deliveryStatus === 'queued') {
      throw new Error('Trip share delivery was not processed by the background worker.');
    }

    const reviewedTrip = await request(`/api/requests/${createdRequest.request.id}/review`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        rating: 4.5,
        review: 'Professional handover and safe driving.',
      }),
    });

    const tripReview = reviewedTrip.bootstrap.reviews.find(
      (entry) => entry.requestId === createdRequest.request.id
    );

    if (!tripReview || tripReview.rating !== 4.5) {
      throw new Error('Trip review was not persisted with the expected rating.');
    }

    const supportCase = await request('/api/support-reports', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        requestId: createdRequest.request.id,
        category: 'safety',
        severity: 'standard',
        subject: 'Smoke safety follow-up',
        description: 'Verifying the support reporting workflow.',
      }),
    });

    const supportReport = supportCase.bootstrap.supportReports.find(
      (entry) => entry.requestId === createdRequest.request.id
    );

    if (!supportReport || supportReport.subject !== 'Smoke safety follow-up') {
      throw new Error('Support report was not returned in bootstrap state.');
    }

    const revokedShare = await request(
      `/api/requests/${createdRequest.request.id}/shares/${tripShare.id}/revoke`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
      }
    );

    const revokedShareEntry = revokedShare.bootstrap.tripShares.find(
      (entry) => entry.id === tripShare.id
    );

    if (!revokedShareEntry || revokedShareEntry.status !== 'revoked') {
      throw new Error('Trip share was not revoked successfully.');
    }

    const rejectedRequest = await request('/api/requests', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        driverId: availableDriver.id,
        pickupKey: 'upper-hill',
        destinationKey: 'gigiri',
        paymentMethod: 'cash',
        pickupNotes: 'Second pickup',
        destinationNotes: 'Reject this job',
      }),
    });

    const rejectionReason = 'Stuck in traffic near Mombasa Road';
    const rejected = await request(`/api/requests/${rejectedRequest.request.id}/reject`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
      body: JSON.stringify({
        reason: rejectionReason,
      }),
    });

    const rejectedEntry = rejected.bootstrap.requests.find(
      (entry) => entry.id === rejectedRequest.request.id
    );

    if (!rejectedEntry || rejectedEntry.status !== 'rejected') {
      throw new Error('Rejected request was not returned in rejected state.');
    }

    if (rejectedEntry.responseNote !== rejectionReason) {
      throw new Error('Rejected request did not preserve the driver note.');
    }

    const cancelledRequest = await request('/api/requests', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        driverId: availableDriver.id,
        pickupKey: 'gigiri',
        destinationKey: 'jkia',
        paymentMethod: 'cash',
        pickupNotes: 'Third pickup',
        destinationNotes: 'Cancel this job',
      }),
    });

    const cancellationReason = 'Customer plans changed before pickup';
    const cancelled = await request(`/api/requests/${cancelledRequest.request.id}/cancel`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        reason: cancellationReason,
      }),
    });

    const cancelledEntry = cancelled.bootstrap.requests.find(
      (entry) => entry.id === cancelledRequest.request.id
    );

    if (!cancelledEntry || cancelledEntry.status !== 'cancelled') {
      throw new Error('Cancelled request was not returned in cancelled state.');
    }

    if (cancelledEntry.cancellationReason !== cancellationReason) {
      throw new Error('Cancelled request did not preserve the cancellation reason.');
    }

    const mpesaRequest = await request('/api/requests', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        driverId: availableDriver.id,
        pickupKey: 'karen',
        destinationKey: 'westlands',
        paymentMethod: 'mpesa',
        mpesaPhone: phone,
        pickupNotes: 'Fourth pickup',
        destinationNotes: 'Verify this via M-Pesa',
      }),
    });

    await request(`/api/requests/${mpesaRequest.request.id}/accept`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    await request(`/api/requests/${mpesaRequest.request.id}/arrive`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const initiatedMpesa = await request(
      `/api/requests/${mpesaRequest.request.id}/payments/mpesa/initiate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
        body: JSON.stringify({
          phone,
        }),
      }
    );

    const initiatedPayment = initiatedMpesa.bootstrap.payments.find(
      (entry) => entry.requestId === mpesaRequest.request.id
    );

    if (!initiatedPayment || initiatedPayment.status !== 'verificationPending') {
      throw new Error('M-Pesa payment was not moved into verification pending state.');
    }

    await request(`/api/requests/${mpesaRequest.request.id}/start`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const verifiedMpesa = await request(`/api/requests/${mpesaRequest.request.id}/payments/verify`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${customerToken}`,
      },
    });

    const verifiedPayment = verifiedMpesa.bootstrap.payments.find(
      (entry) => entry.requestId === mpesaRequest.request.id
    );

    if (!verifiedPayment || verifiedPayment.status !== 'confirmed') {
      throw new Error('M-Pesa payment was not verified successfully.');
    }

    if (!verifiedPayment.receiptNumber) {
      throw new Error('M-Pesa payment verification did not create a receipt.');
    }

    const mpesaReceiptState = await waitFor('mpesa receipt issuance', async () => {
      const bootstrap = await request('/api/bootstrap', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
      });
      const payment = bootstrap.payments.find((entry) => entry.requestId === mpesaRequest.request.id);

      return payment?.receiptIssuedAt ? payment : null;
    });

    if (!mpesaReceiptState || !mpesaReceiptState.receiptIssuedAt) {
      throw new Error('M-Pesa receipt was not issued by the background worker.');
    }

    const completedMpesa = await request(`/api/requests/${mpesaRequest.request.id}/complete-paid`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverAuth.token}`,
      },
    });

    const completedMpesaRequest = completedMpesa.bootstrap.requests.find(
      (entry) => entry.id === mpesaRequest.request.id
    );
    const completedMpesaPayment = completedMpesa.bootstrap.payments.find(
      (entry) => entry.requestId === mpesaRequest.request.id
    );
    const completedMpesaPayout = completedMpesa.bootstrap.payouts.find(
      (entry) => entry.requestId === mpesaRequest.request.id
    );

    if (!completedMpesaRequest || completedMpesaRequest.status !== 'completed') {
      throw new Error('Completed M-Pesa request was not returned in completed state.');
    }

    if (!completedMpesaPayment || completedMpesaPayment.status !== 'confirmed') {
      throw new Error('Completed M-Pesa request did not keep the confirmed payment record.');
    }

    if (!completedMpesaPayout || completedMpesaPayout.status !== 'pending') {
      throw new Error('M-Pesa driver payout was not created in pending settlement state.');
    }

    const processingMpesaPayout = await waitFor('background payout settlement', async () => {
      const bootstrap = await request('/api/bootstrap', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${driverAuth.token}`,
        },
      });
      const payout = bootstrap.payouts.find((entry) => entry.requestId === mpesaRequest.request.id);

      return payout?.status === 'processing' ? payout : null;
    });

    if (!processingMpesaPayout || processingMpesaPayout.status !== 'processing') {
      throw new Error('Background settlement did not move the M-Pesa payout into processing.');
    }

    const deliveredAlertState = await waitFor('alert background delivery', async () => {
      const bootstrap = await request('/api/bootstrap', {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${customerToken}`,
        },
      });
      const processedAlert = bootstrap.alerts.find((entry) => entry.status && entry.status !== 'queued');

      return processedAlert ? { bootstrap, processedAlert } : null;
    });

    const customerBootstrap = deliveredAlertState.bootstrap;

    if (!customerBootstrap.currentCustomer) {
      throw new Error('Customer bootstrap did not return the signed-in customer.');
    }

    if (!customerBootstrap.currentCustomer.emergencyContact) {
      throw new Error('Customer emergency contact was not persisted.');
    }

    const rejectedPayment = customerBootstrap.payments.find(
      (entry) => entry.requestId === rejectedRequest.request.id
    );
    const cancelledPayment = customerBootstrap.payments.find(
      (entry) => entry.requestId === cancelledRequest.request.id
    );
    const mpesaPayment = customerBootstrap.payments.find(
      (entry) => entry.requestId === mpesaRequest.request.id
    );

    if (!rejectedPayment || rejectedPayment.status !== 'cancelled') {
      throw new Error('Rejected trip payment was not cancelled.');
    }

    if (!cancelledPayment || cancelledPayment.status !== 'cancelled') {
      throw new Error('Cancelled trip payment was not cancelled.');
    }

    if (!mpesaPayment || mpesaPayment.status !== 'confirmed') {
      throw new Error('Customer bootstrap did not retain the confirmed M-Pesa payment.');
    }

    if (!customerBootstrap.reviews.find((entry) => entry.requestId === createdRequest.request.id)) {
      throw new Error('Customer bootstrap did not return the submitted trip review.');
    }

    if (
      !customerBootstrap.tripShares.find(
        (entry) => entry.requestId === createdRequest.request.id && entry.status === 'revoked'
      )
    ) {
      throw new Error('Customer bootstrap did not return the revoked trip share.');
    }

    if (
      !customerBootstrap.supportReports.find(
        (entry) => entry.requestId === createdRequest.request.id && entry.subject === 'Smoke safety follow-up'
      )
    ) {
      throw new Error('Customer bootstrap did not return the support report.');
    }

    if (!customerBootstrap.alerts.length) {
      throw new Error('Customer bootstrap did not return any notification alerts.');
    }

    const latestAlert = deliveredAlertState.processedAlert;
    if (!latestAlert.emailStatus || !latestAlert.pushStatus || !latestAlert.smsStatus) {
      throw new Error('Notification alerts did not include channel delivery statuses.');
    }

    if (latestAlert.status === 'queued') {
      throw new Error('Notification alert delivery did not complete in the background.');
    }

    const pendingDriverPhone = '0713' + Math.floor(Math.random() * 900000 + 100000);
    const pendingDriverRegistration = await request('/api/auth/register/driver', {
      method: 'POST',
      body: JSON.stringify({
        fullName: 'Pending Review Driver',
        idNumber: '33445566',
        drivingLicense: 'DL-KE-33445566',
        phone: pendingDriverPhone,
        email: `pending-${Date.now()}@bedriva.local`,
        profileImageUri: 'https://example.com/driver-profile.jpg',
        emergencyContactName: 'Pending Contact',
        emergencyContactPhone: '+254700333444',
        experienceYears: 4,
        feePerKm: 61,
        locationKey: 'kilimani',
        pin: '4444',
      }),
    });

    if (pendingDriverRegistration.bootstrap.currentDriver?.verificationStatus !== 'pendingReview') {
      throw new Error('New driver registration did not start in pending review state.');
    }

    const pendingDriverId = pendingDriverRegistration.bootstrap.currentDriver.id;

    const adminAuth = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        role: 'admin',
        phone: adminCredentials.phone,
        pin: adminCredentials.pin,
      }),
    });

    if (!adminAuth.bootstrap.currentAdmin) {
      throw new Error('Admin login did not return an admin profile.');
    }

    if (!adminAuth.bootstrap.customers.length || !adminAuth.bootstrap.drivers.length) {
      throw new Error('Admin bootstrap did not return system-wide users.');
    }

    const approvedDriver = await request(`/api/admin/drivers/${pendingDriverId}/verification`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAuth.token}`,
      },
      body: JSON.stringify({
        verificationStatus: 'verified',
        note: 'Smoke test approval',
        available: true,
      }),
    });

    const approvedDriverEntry = approvedDriver.bootstrap.drivers.find(
      (entry) => entry.id === pendingDriverId
    );

    if (!approvedDriverEntry || approvedDriverEntry.verificationStatus !== 'verified') {
      throw new Error('Admin approval did not verify the pending driver.');
    }

    const resolvedSupport = await request(`/api/admin/support-reports/${supportReport.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAuth.token}`,
      },
      body: JSON.stringify({
        status: 'resolved',
      }),
    });

    const resolvedSupportEntry = resolvedSupport.bootstrap.supportReports.find(
      (entry) => entry.id === supportReport.id
    );

    if (!resolvedSupportEntry || resolvedSupportEntry.status !== 'resolved') {
      throw new Error('Admin support resolution did not update the case status.');
    }

    const processingPayout = await request(`/api/admin/payouts/${completedMpesaPayout.id}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${adminAuth.token}`,
      },
      body: JSON.stringify({
        status: 'paid',
        note: 'Smoke test settlement completion',
      }),
    });

    const processingPayoutEntry = processingPayout.bootstrap.payouts.find(
      (entry) => entry.id === completedMpesaPayout.id
    );

    if (!processingPayoutEntry || processingPayoutEntry.status !== 'paid') {
      throw new Error('Admin payout update did not settle the payout as paid.');
    }

    const retryResult = await request(`/api/admin/alerts/${latestAlert.id}/retry`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminAuth.token}`,
      },
    });

    if (!retryResult.bootstrap.alerts.find((entry) => entry.id === latestAlert.id)) {
      throw new Error('Admin alert retry did not return the alert log.');
    }

    const approvedDriverLogin = await request('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        role: 'driver',
        phone: pendingDriverPhone,
        pin: '4444',
      }),
    });

    if (approvedDriverLogin.bootstrap.currentDriver?.verificationStatus !== 'verified') {
      throw new Error('Approved driver login did not reflect the verified status.');
    }

    console.log(
      `Smoke test passed: customer=${customerBootstrap.currentCustomer.fullName}, driver=${availableDriver.fullName}, cash=${completedRequest.status}, mpesa=${mpesaPayment.status}, review=${tripReview.rating}, support=${resolvedSupportEntry.status}, rejected=${rejectedEntry.status}, cancelled=${cancelledEntry.status}, adminDriver=${approvedDriverEntry.verificationStatus}, payout=${processingPayoutEntry.status}, alert=${latestAlert.status}, share=${deliveredTripShare.deliveryStatus}`
    );
  } finally {
    await new Promise((resolve, reject) => {
      server.close((error) => {
        if (error) {
          reject(error);
          return;
        }

        resolve();
      });
    });
    await closeDatabase();

    if (fs.existsSync(smokeDatabasePath)) {
      fs.unlinkSync(smokeDatabasePath);
    }
  }
}

main().catch((error) => {
  console.error('Bedriva backend smoke test failed.', error);
  process.exit(1);
});
