export type UserRole = 'customer' | 'driver' | 'admin';

export type LocationKey =
  | 'westlands'
  | 'upper-hill'
  | 'kilimani'
  | 'karen'
  | 'gigiri'
  | 'jkia';

export type Coordinates = {
  latitude: number;
  longitude: number;
};

export type LiveCoordinates = Coordinates & {
  heading?: number | null;
  speedKph?: number | null;
  updatedAt?: string | null;
};

export type ServiceLocation = {
  key: LocationKey;
  name: string;
  zone: string;
  address: string;
  coordinates: Coordinates;
};

export type Session = {
  role: UserRole;
  userId: string;
};

export type Place = {
  name: string;
  address: string;
  coordinates: Coordinates;
};

export type EmergencyContact = {
  name: string;
  phone: string;
};

export type VehicleProfile = {
  plateNumber: string;
  makeModel: string;
  color: string;
  details: string;
  imageUri: string;
};

export type CustomerProfile = {
  id: string;
  role: 'customer';
  fullName: string;
  idNumber?: string;
  phone: string;
  email: string;
  profileImageUri?: string;
  emergencyContact?: EmergencyContact;
  vehicle: VehicleProfile;
  createdAt: string;
  updatedAt: string;
};

export type DriverVerificationStatus = 'verified' | 'pendingReview' | 'documentsRequired';

export type DriverProfile = {
  id: string;
  role: 'driver';
  fullName: string;
  idNumber: string;
  drivingLicense: string;
  phone: string;
  email?: string;
  profileImageUri: string;
  experienceYears: number;
  feePerKm: number;
  locationKey: LocationKey;
  backgroundLocationEnabled: boolean;
  currentLocation?: LiveCoordinates;
  emergencyContact?: EmergencyContact;
  verificationStatus: DriverVerificationStatus;
  verificationNotes?: string;
  verifiedAt?: string;
  averageRating: number;
  reviewCount: number;
  available: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminProfile = {
  id: string;
  role: 'admin';
  fullName: string;
  phone: string;
  email: string;
  permissions: string[];
  createdAt: string;
  updatedAt: string;
};

export type AppUser = CustomerProfile | DriverProfile | AdminProfile;

export type PaymentMethod = 'cash' | 'mpesa';

export type RideStatus =
  | 'pending'
  | 'accepted'
  | 'arrived'
  | 'inProgress'
  | 'completed'
  | 'rejected'
  | 'cancelled';

export type RideRequest = {
  id: string;
  customerId: string;
  driverId: string;
  pickupKey?: LocationKey;
  destinationKey?: LocationKey;
  pickup: Place;
  destination: Place;
  pickupNotes?: string;
  destinationNotes?: string;
  status: RideStatus;
  paymentMethod: PaymentMethod;
  quotedDistanceKm: number;
  quotedAmountKes: number;
  estimatedDurationMinutes?: number;
  createdAt: string;
  updatedAt: string;
  acceptedAt?: string;
  arrivedAt?: string;
  startedAt?: string;
  rejectedAt?: string;
  responseNote?: string;
  cancelledAt?: string;
  cancelledBy?: UserRole;
  cancellationReason?: string;
  completedAt?: string;
};

export type PaymentStatus =
  | 'pending'
  | 'initiated'
  | 'verificationPending'
  | 'confirmed'
  | 'failed'
  | 'cancelled';

export type PaymentProvider = 'cash' | 'mpesa' | 'simulated-mpesa';

export type PaymentRecord = {
  id: string;
  requestId: string;
  method: PaymentMethod;
  provider: PaymentProvider;
  amountKes: number;
  status: PaymentStatus;
  initiatedAt?: string;
  createdAt: string;
  confirmedAt?: string;
  verifiedAt?: string;
  receiptNumber?: string;
  receiptIssuedAt?: string;
  verificationReference?: string;
  externalReference?: string;
  merchantRequestId?: string;
  checkoutRequestId?: string;
  paidPhone?: string;
  failureReason?: string;
};

export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'cancelled';

export type PayoutMethod = 'cash-handover' | 'mpesa-settlement';

export type PayoutRecord = {
  id: string;
  requestId: string;
  paymentId: string;
  driverId: string;
  method: PayoutMethod;
  status: PayoutStatus;
  grossAmountKes: number;
  platformFeeKes: number;
  driverAmountKes: number;
  reference: string;
  createdAt: string;
  updatedAt: string;
  paidAt?: string;
  note?: string;
};

export type ReviewRecord = {
  id: string;
  requestId: string;
  customerId: string;
  driverId: string;
  rating: number;
  review?: string;
  createdAt: string;
  updatedAt: string;
};

export type TripShareStatus = 'active' | 'revoked';

export type TripShareRecord = {
  id: string;
  requestId: string;
  customerId: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  message?: string;
  status: TripShareStatus;
  createdAt: string;
  updatedAt: string;
  revokedAt?: string;
};

export type SupportReportCategory =
  | 'safety'
  | 'conduct'
  | 'vehicle'
  | 'payment'
  | 'verification'
  | 'app'
  | 'other';

export type SupportReportSeverity = 'standard' | 'urgent' | 'critical';

export type SupportReportStatus = 'open' | 'inReview' | 'resolved';

export type SupportReport = {
  id: string;
  requestId?: string;
  reporterRole: UserRole;
  reporterId: string;
  category: SupportReportCategory;
  severity: SupportReportSeverity;
  subject: string;
  description: string;
  status: SupportReportStatus;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
};

export type EmailAlertKind = 'account' | 'request' | 'payment';

export type AlertChannelStatus = 'queued' | 'sent' | 'failed' | 'skipped';

export type AlertStatus = 'queued' | 'sent' | 'partial' | 'failed' | 'skipped';

export type EmailAlert = {
  id: string;
  recipientRole: UserRole;
  recipientId: string;
  to: string;
  phone?: string;
  kind: EmailAlertKind;
  subject: string;
  body: string;
  status: AlertStatus;
  emailStatus: AlertChannelStatus;
  emailSentAt?: string;
  emailError?: string;
  pushStatus: AlertChannelStatus;
  pushSentAt?: string;
  pushError?: string;
  smsStatus: AlertChannelStatus;
  smsSentAt?: string;
  smsError?: string;
  createdAt: string;
};

export type PersistedAppState = {
  session: Session | null;
  admins: AdminProfile[];
  customers: CustomerProfile[];
  drivers: DriverProfile[];
  requests: RideRequest[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  reviews: ReviewRecord[];
  tripShares: TripShareRecord[];
  supportReports: SupportReport[];
  alerts: EmailAlert[];
};

export type BootstrapPayload = PersistedAppState & {
  currentAdmin: AdminProfile | null;
  currentCustomer: CustomerProfile | null;
  currentDriver: DriverProfile | null;
};

export type AuthResponse = {
  token: string;
  bootstrap: BootstrapPayload;
};

export type UploadCategory = 'customer-profile' | 'customer-vehicle' | 'driver-profile';

export type UploadedImage = {
  imageUrl: string;
  publicId: string;
};

export type PlaceSearchResult = Place;

export type RouteStep = {
  instruction: string;
  distanceKm: number;
  durationMinutes: number;
  type: string;
};

export type RouteSummary = {
  distanceKm: number;
  durationMinutes: number;
  etaAt: string;
  coordinates: Coordinates[];
  steps: RouteStep[];
};

export type TripPreview = {
  driverToPickup: RouteSummary;
  tripRoute: RouteSummary;
  pickupDistanceKm: number;
  tripDistanceKm: number;
  driverEtaMinutes: number;
  estimatedDurationMinutes: number;
  amountKes: number;
};

export type TrackingPayload = {
  request: RideRequest;
  driver: DriverProfile;
  payment: PaymentRecord;
  payout: PayoutRecord | null;
  review: ReviewRecord | null;
  tripShares: TripShareRecord[];
  supportReports: SupportReport[];
  driverLiveLocation: LiveCoordinates | null;
  nextStop: Place | null;
  etaMinutes: number | null;
  activeRoute: RouteSummary | null;
  overviewRoute: RouteSummary | null;
};

export type CustomerRegistrationInput = {
  fullName: string;
  idNumber?: string;
  phone: string;
  email: string;
  profileImageUri?: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  plateNumber: string;
  carMakeModel: string;
  carColor: string;
  carDetails: string;
  carImageUri: string;
  pin: string;
};

export type DriverRegistrationInput = {
  fullName: string;
  idNumber: string;
  drivingLicense: string;
  phone: string;
  email?: string;
  profileImageUri: string;
  emergencyContactName?: string;
  emergencyContactPhone?: string;
  experienceYears: number;
  feePerKm: number;
  locationKey: LocationKey;
  backgroundLocationEnabled?: boolean;
  pin: string;
};

export type LoginInput = {
  role: UserRole;
  phone: string;
  pin: string;
};

export type CustomerProfileUpdate = Omit<CustomerRegistrationInput, 'pin'> & {
  pin?: string;
};

export type DriverProfileUpdate = Omit<DriverRegistrationInput, 'pin'> & {
  pin?: string;
};

export type RideRequestInput = {
  driverId: string;
  pickup: Place;
  destination: Place;
  pickupKey?: LocationKey;
  destinationKey?: LocationKey;
  paymentMethod: PaymentMethod;
  mpesaPhone?: string;
  pickupNotes?: string;
  destinationNotes?: string;
};

export type ReviewInput = {
  rating: number;
  review?: string;
};

export type TripShareInput = {
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  message?: string;
};

export type SupportReportInput = {
  requestId?: string;
  category: SupportReportCategory;
  severity: SupportReportSeverity;
  subject: string;
  description: string;
};

export type DriverVerificationUpdateInput = {
  verificationStatus: DriverVerificationStatus;
  note?: string;
  available?: boolean;
};

export type PayoutUpdateInput = {
  status: PayoutStatus;
  note?: string;
};
