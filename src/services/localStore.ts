import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Storage keys ──────────────────────────────────────────────
const KEYS = {
  seeded:    'bedriva:local:seeded',
  customers: 'bedriva:local:customers',
  drivers:   'bedriva:local:drivers',
  requests:  'bedriva:local:requests',
  payments:  'bedriva:local:payments',
  payouts:   'bedriva:local:payouts',
  reviews:   'bedriva:local:reviews',
  shares:    'bedriva:local:shares',
  reports:   'bedriva:local:reports',
  alerts:    'bedriva:local:alerts',
} as const;

// ── Internal stored types (snake_case for storage, include private fields) ────

export type StoredCustomer = {
  id: string;
  fullName: string;
  idNumber?: string;
  phone: string;
  email: string;
  profileImageUri?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  pinHash: string;
  plateNumber?: string;
  carMakeModel?: string;
  carColor?: string;
  carDetails?: string;
  carImageUri?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredDriver = {
  id: string;
  fullName: string;
  idNumber: string;
  drivingLicense: string;
  phone: string;
  email?: string;
  profileImageUri?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  verificationStatus: 'verified' | 'pendingReview' | 'documentsRequired';
  verificationNotes?: string;
  verifiedAt?: string;
  experienceYears: number;
  feePerKm: number;
  locationKey: string;
  backgroundLocationEnabled: boolean;
  currentLat?: number;
  currentLng?: number;
  currentHeading?: number | null;
  currentSpeedKph?: number | null;
  lastLocationAt?: string;
  available: boolean;
  averageRating: number;
  reviewCount: number;
  pinHash: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredRequest = {
  id: string;
  customerId: string;
  driverId?: string;
  pickupKey?: string;
  destinationKey?: string;
  pickupName: string;
  pickupAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationName: string;
  destinationAddress: string;
  destinationLat: number;
  destinationLng: number;
  pickupNotes?: string;
  destinationNotes?: string;
  status: string;
  paymentMethod: string;
  quotedDistanceKm: number;
  quotedAmountKes: number;
  estimatedDurationMinutes?: number;
  acceptedAt?: string;
  arrivedAt?: string;
  startedAt?: string;
  rejectedAt?: string;
  responseNote?: string;
  cancelledAt?: string;
  cancelledBy?: string;
  cancellationReason?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredPayment = {
  id: string;
  requestId: string;
  method: string;
  provider: string;
  amountKes: number;
  status: string;
  initiatedAt?: string;
  confirmedAt?: string;
  verifiedAt?: string;
  receiptNumber?: string;
  failureReason?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredPayout = {
  id: string;
  requestId: string;
  paymentId: string;
  driverId: string;
  method: string;
  status: string;
  grossAmountKes: number;
  platformFeeKes: number;
  driverAmountKes: number;
  reference: string;
  note?: string;
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredReview = {
  id: string;
  requestId: string;
  customerId: string;
  driverId: string;
  rating: number;
  review?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredShare = {
  id: string;
  requestId: string;
  customerId: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  message?: string;
  status: string;
  revokedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredReport = {
  id: string;
  requestId?: string;
  reporterRole: string;
  reporterId: string;
  category: string;
  severity: string;
  subject: string;
  description: string;
  status: string;
  resolvedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type StoredAlert = {
  id: string;
  recipientRole: string;
  recipientId: string;
  to: string;
  phone?: string;
  kind: string;
  subject: string;
  body: string;
  status: string;
  emailStatus: string;
  pushStatus: string;
  smsStatus: string;
  createdAt: string;
};

// ── Generic helpers ───────────────────────────────────────────

function ts() { return new Date().toISOString(); }

async function getAll<T>(key: string): Promise<T[]> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return [];
    return JSON.parse(raw) as T[];
  } catch {
    return [];
  }
}

async function setAll<T>(key: string, items: T[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(items));
}

// ── Public store API ──────────────────────────────────────────

export const localStore = {
  // ── Seed flag ───────────────────────────────────────────────
  isSeeded: async () => (await AsyncStorage.getItem(KEYS.seeded)) === 'true',
  markSeeded: () => AsyncStorage.setItem(KEYS.seeded, 'true'),

  // ── Customers ───────────────────────────────────────────────
  getCustomers: () => getAll<StoredCustomer>(KEYS.customers),
  saveCustomers: (items: StoredCustomer[]) => setAll(KEYS.customers, items),

  async addCustomer(c: StoredCustomer) {
    const all = await localStore.getCustomers();
    await localStore.saveCustomers([...all, c]);
  },

  async updateCustomer(id: string, patch: Partial<StoredCustomer>) {
    const all = await localStore.getCustomers();
    await localStore.saveCustomers(
      all.map(c => c.id === id ? { ...c, ...patch, updatedAt: ts() } : c)
    );
  },

  async getCustomerById(id: string): Promise<StoredCustomer | null> {
    return (await localStore.getCustomers()).find(c => c.id === id) ?? null;
  },

  async getCustomerByPhone(phone: string): Promise<StoredCustomer | null> {
    return (await localStore.getCustomers()).find(c => c.phone === phone) ?? null;
  },

  async getCustomerByEmail(email: string): Promise<StoredCustomer | null> {
    return (await localStore.getCustomers()).find(c => c.email === email) ?? null;
  },

  // ── Drivers ─────────────────────────────────────────────────
  getDrivers: () => getAll<StoredDriver>(KEYS.drivers),
  saveDrivers: (items: StoredDriver[]) => setAll(KEYS.drivers, items),

  async addDriver(d: StoredDriver) {
    const all = await localStore.getDrivers();
    await localStore.saveDrivers([...all, d]);
  },

  async updateDriver(id: string, patch: Partial<StoredDriver>) {
    const all = await localStore.getDrivers();
    await localStore.saveDrivers(
      all.map(d => d.id === id ? { ...d, ...patch, updatedAt: ts() } : d)
    );
  },

  async getDriverById(id: string): Promise<StoredDriver | null> {
    return (await localStore.getDrivers()).find(d => d.id === id) ?? null;
  },

  async getDriverByPhone(phone: string): Promise<StoredDriver | null> {
    return (await localStore.getDrivers()).find(d => d.phone === phone) ?? null;
  },

  async getDriverByEmail(email: string): Promise<StoredDriver | null> {
    return (await localStore.getDrivers()).find(d => d.email === email) ?? null;
  },

  // ── Requests ────────────────────────────────────────────────
  getRequests: () => getAll<StoredRequest>(KEYS.requests),
  saveRequests: (items: StoredRequest[]) => setAll(KEYS.requests, items),

  async addRequest(r: StoredRequest) {
    const all = await localStore.getRequests();
    await localStore.saveRequests([...all, r]);
  },

  async updateRequest(id: string, patch: Partial<StoredRequest>) {
    const all = await localStore.getRequests();
    await localStore.saveRequests(
      all.map(r => r.id === id ? { ...r, ...patch, updatedAt: ts() } : r)
    );
  },

  async getRequestById(id: string): Promise<StoredRequest | null> {
    return (await localStore.getRequests()).find(r => r.id === id) ?? null;
  },

  // ── Payments ────────────────────────────────────────────────
  getPayments: () => getAll<StoredPayment>(KEYS.payments),
  savePayments: (items: StoredPayment[]) => setAll(KEYS.payments, items),

  async addPayment(p: StoredPayment) {
    const all = await localStore.getPayments();
    await localStore.savePayments([...all, p]);
  },

  async updatePayment(id: string, patch: Partial<StoredPayment>) {
    const all = await localStore.getPayments();
    await localStore.savePayments(
      all.map(p => p.id === id ? { ...p, ...patch, updatedAt: ts() } : p)
    );
  },

  async getPaymentByRequestId(requestId: string): Promise<StoredPayment | null> {
    return (await localStore.getPayments()).find(p => p.requestId === requestId) ?? null;
  },

  // ── Payouts ─────────────────────────────────────────────────
  getPayouts: () => getAll<StoredPayout>(KEYS.payouts),
  savePayouts: (items: StoredPayout[]) => setAll(KEYS.payouts, items),

  async addPayout(p: StoredPayout) {
    const all = await localStore.getPayouts();
    await localStore.savePayouts([...all, p]);
  },

  async updatePayout(id: string, patch: Partial<StoredPayout>) {
    const all = await localStore.getPayouts();
    await localStore.savePayouts(
      all.map(p => p.id === id ? { ...p, ...patch, updatedAt: ts() } : p)
    );
  },

  async getPayoutByRequestId(requestId: string): Promise<StoredPayout | null> {
    return (await localStore.getPayouts()).find(p => p.requestId === requestId) ?? null;
  },

  // ── Reviews ─────────────────────────────────────────────────
  getReviews: () => getAll<StoredReview>(KEYS.reviews),
  saveReviews: (items: StoredReview[]) => setAll(KEYS.reviews, items),

  async addReview(r: StoredReview) {
    const all = await localStore.getReviews();
    await localStore.saveReviews([...all, r]);
  },

  async getReviewByRequestId(requestId: string): Promise<StoredReview | null> {
    return (await localStore.getReviews()).find(r => r.requestId === requestId) ?? null;
  },

  // ── Trip shares ─────────────────────────────────────────────
  getShares: () => getAll<StoredShare>(KEYS.shares),
  saveShares: (items: StoredShare[]) => setAll(KEYS.shares, items),

  async addShare(s: StoredShare) {
    const all = await localStore.getShares();
    await localStore.saveShares([...all, s]);
  },

  async updateShare(id: string, patch: Partial<StoredShare>) {
    const all = await localStore.getShares();
    await localStore.saveShares(
      all.map(s => s.id === id ? { ...s, ...patch, updatedAt: ts() } : s)
    );
  },

  // ── Support reports ─────────────────────────────────────────
  getReports: () => getAll<StoredReport>(KEYS.reports),
  saveReports: (items: StoredReport[]) => setAll(KEYS.reports, items),

  async addReport(r: StoredReport) {
    const all = await localStore.getReports();
    await localStore.saveReports([...all, r]);
  },

  // ── Alerts ──────────────────────────────────────────────────
  getAlerts: () => getAll<StoredAlert>(KEYS.alerts),
  saveAlerts: (items: StoredAlert[]) => setAll(KEYS.alerts, items),

  async addAlert(a: StoredAlert) {
    const all = await localStore.getAlerts();
    await localStore.saveAlerts([...all, a]);
  },
};
