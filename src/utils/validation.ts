import type {
  CustomerRegistrationInput,
  DriverRegistrationInput,
  LocationKey,
  LoginInput,
  PaymentMethod,
  Place,
  RideRequestInput,
  UserRole,
} from '../types';

export type ValidationResult<TFields extends string, TNormalized> = {
  isValid: boolean;
  fieldErrors: Partial<Record<TFields, string>>;
  formError?: string;
  normalized: TNormalized;
};

export type LoginField = 'phone' | 'pin';
export type CustomerRegistrationField =
  | 'fullName'
  | 'idNumber'
  | 'phone'
  | 'email'
  | 'emergencyContactName'
  | 'emergencyContactPhone'
  | 'plateNumber'
  | 'carMakeModel'
  | 'carColor'
  | 'carDetails'
  | 'carImageUri'
  | 'pin';
export type DriverRegistrationField =
  | 'fullName'
  | 'idNumber'
  | 'drivingLicense'
  | 'phone'
  | 'email'
  | 'emergencyContactName'
  | 'emergencyContactPhone'
  | 'profileImageUri'
  | 'experienceYears'
  | 'feePerKm'
  | 'locationKey'
  | 'pin';
export type RideRequestField = 'driverId' | 'pickup' | 'destination' | 'mpesaPhone';

export type CustomerRegistrationFormInput = {
  fullName: string;
  idNumber: string;
  phone: string;
  email: string;
  profileImageUri: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  plateNumber: string;
  carMakeModel: string;
  carColor: string;
  carDetails: string;
  carImageUri: string;
  pin: string;
};

export type DriverRegistrationFormInput = {
  fullName: string;
  idNumber: string;
  drivingLicense: string;
  phone: string;
  email: string;
  profileImageUri: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  experienceYears: string;
  feePerKm: string;
  locationKey: LocationKey;
  pin: string;
};

export type RideRequestFormInput = {
  driverId: string;
  pickup: Place | null;
  destination: Place | null;
  pickupKey?: LocationKey | null;
  destinationKey?: LocationKey | null;
  paymentMethod: PaymentMethod;
  mpesaPhone: string;
  pickupNotes: string;
  destinationNotes: string;
};

function toTrimmedValue(value: string | undefined | null) {
  return value?.trim() ?? '';
}

function getOptionalText(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : undefined;
}

function getOptionalPhone(value: string) {
  const trimmed = value.trim();
  return trimmed ? normalizeKenyanPhone(trimmed) : undefined;
}

function countFieldErrors(fieldErrors: Record<string, string | undefined>) {
  return Object.values(fieldErrors).filter(Boolean).length;
}

function buildFormError(fieldErrors: Record<string, string | undefined>) {
  const issueCount = countFieldErrors(fieldErrors);

  if (issueCount === 0) {
    return undefined;
  }

  if (issueCount === 1) {
    return Object.values(fieldErrors).find(Boolean);
  }

  return `Resolve the ${issueCount} highlighted fields to continue.`;
}

export function normalizeKenyanPhone(phone: string) {
  const digits = phone.replace(/[^\d+]/g, '');

  if (/^0[17]\d{8}$/.test(digits)) {
    return `+254${digits.slice(1)}`;
  }

  if (/^[17]\d{8}$/.test(digits)) {
    return `+254${digits}`;
  }

  if (/^254[17]\d{8}$/.test(digits)) {
    return `+${digits}`;
  }

  if (/^\+254[17]\d{8}$/.test(digits)) {
    return digits;
  }

  throw new Error('Enter a valid Kenyan phone number.');
}

export function ensureEmail(email: string) {
  const normalized = email.trim().toLowerCase();

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
    throw new Error('Enter a valid email address.');
  }

  return normalized;
}

export function ensurePin(pin: string) {
  const trimmed = pin.trim();

  if (!/^\d{4}$/.test(trimmed)) {
    throw new Error('PIN must be exactly 4 digits.');
  }

  return trimmed;
}

export function ensureRequiredText(label: string, value: string) {
  const trimmed = value.trim();

  if (!trimmed) {
    throw new Error(`${label} is required.`);
  }

  return trimmed;
}

export function ensurePositiveNumber(label: string, value: string | number) {
  const parsed =
    typeof value === 'number' ? value : Number.parseFloat(String(value).trim());

  if (!Number.isFinite(parsed) || parsed <= 0) {
    throw new Error(`${label} must be greater than zero.`);
  }

  return parsed;
}

export function validateLoginForm(input: LoginInput): ValidationResult<LoginField, LoginInput> {
  const fieldErrors: Partial<Record<LoginField, string>> = {};

  let phone = input.phone.trim();
  let pin = input.pin.trim();

  try {
    phone = normalizeKenyanPhone(phone);
  } catch (error) {
    fieldErrors.phone = error instanceof Error ? error.message : 'Enter a valid phone number.';
  }

  try {
    pin = ensurePin(pin);
  } catch (error) {
    fieldErrors.pin = error instanceof Error ? error.message : 'Enter a valid PIN.';
  }

  return {
    isValid: countFieldErrors(fieldErrors) === 0,
    fieldErrors,
    formError: buildFormError(fieldErrors),
    normalized: {
      role: input.role as UserRole,
      phone,
      pin,
    },
  };
}

export function validateCustomerRegistrationForm(
  input: CustomerRegistrationFormInput
): ValidationResult<CustomerRegistrationField, CustomerRegistrationInput> {
  const fieldErrors: Partial<Record<CustomerRegistrationField, string>> = {};

  const fullName = toTrimmedValue(input.fullName);
  const idNumber = toTrimmedValue(input.idNumber);
  const email = toTrimmedValue(input.email);
  const plateNumber = toTrimmedValue(input.plateNumber).toUpperCase();
  const carMakeModel = toTrimmedValue(input.carMakeModel);
  const carColor = toTrimmedValue(input.carColor);
  const carDetails = toTrimmedValue(input.carDetails);
  const carImageUri = toTrimmedValue(input.carImageUri);
  const profileImageUri = toTrimmedValue(input.profileImageUri);
  const emergencyContactName = toTrimmedValue(input.emergencyContactName);
  const emergencyContactPhone = toTrimmedValue(input.emergencyContactPhone);

  if (fullName.split(/\s+/).filter(Boolean).length < 2) {
    fieldErrors.fullName = 'Enter the customer full name.';
  }

  if (idNumber && !/^\d{6,10}$/.test(idNumber)) {
    fieldErrors.idNumber = 'ID number must be 6 to 10 digits when provided.';
  }

  let phone = input.phone.trim();
  try {
    phone = normalizeKenyanPhone(phone);
  } catch (error) {
    fieldErrors.phone = error instanceof Error ? error.message : 'Enter a valid phone number.';
  }

  let normalizedEmail = email;
  try {
    normalizedEmail = ensureEmail(email);
  } catch (error) {
    fieldErrors.email = error instanceof Error ? error.message : 'Enter a valid email address.';
  }

  if (!plateNumber) {
    fieldErrors.plateNumber = 'Number plate is required.';
  }

  if (!carMakeModel) {
    fieldErrors.carMakeModel = 'Car make and model is required.';
  }

  if (!carColor) {
    fieldErrors.carColor = 'Car color is required.';
  }

  if (carDetails.length < 8) {
    fieldErrors.carDetails = 'Add a few details about the car for the driver.';
  }

  if (!carImageUri) {
    fieldErrors.carImageUri = 'Upload the customer vehicle image before continuing.';
  }

  if (emergencyContactName || emergencyContactPhone) {
    if (!emergencyContactName) {
      fieldErrors.emergencyContactName = 'Add the emergency contact name.';
    }

    try {
      getOptionalPhone(emergencyContactPhone);
    } catch (error) {
      fieldErrors.emergencyContactPhone =
        error instanceof Error ? error.message : 'Enter a valid emergency contact phone number.';
    }
  }

  let pin = input.pin.trim();
  try {
    pin = ensurePin(pin);
  } catch (error) {
    fieldErrors.pin = error instanceof Error ? error.message : 'Enter a valid PIN.';
  }

  return {
    isValid: countFieldErrors(fieldErrors) === 0,
    fieldErrors,
    formError: buildFormError(fieldErrors),
    normalized: {
      fullName,
      idNumber: getOptionalText(idNumber),
      phone,
      email: normalizedEmail,
      profileImageUri: getOptionalText(profileImageUri),
      emergencyContactName: getOptionalText(emergencyContactName),
      emergencyContactPhone: getOptionalPhone(emergencyContactPhone),
      plateNumber,
      carMakeModel,
      carColor,
      carDetails,
      carImageUri,
      pin,
    },
  };
}

export function validateDriverRegistrationForm(
  input: DriverRegistrationFormInput
): ValidationResult<DriverRegistrationField, DriverRegistrationInput> {
  const fieldErrors: Partial<Record<DriverRegistrationField, string>> = {};

  const fullName = toTrimmedValue(input.fullName);
  const idNumber = toTrimmedValue(input.idNumber);
  const drivingLicense = toTrimmedValue(input.drivingLicense).toUpperCase();
  const profileImageUri = toTrimmedValue(input.profileImageUri);
  const emergencyContactName = toTrimmedValue(input.emergencyContactName);
  const emergencyContactPhone = toTrimmedValue(input.emergencyContactPhone);

  if (fullName.split(/\s+/).filter(Boolean).length < 2) {
    fieldErrors.fullName = 'Enter the driver full name.';
  }

  if (!/^\d{6,10}$/.test(idNumber)) {
    fieldErrors.idNumber = 'ID number must be 6 to 10 digits.';
  }

  if (drivingLicense.length < 6) {
    fieldErrors.drivingLicense = 'Enter the driving licence number.';
  }

  let phone = input.phone.trim();
  try {
    phone = normalizeKenyanPhone(phone);
  } catch (error) {
    fieldErrors.phone = error instanceof Error ? error.message : 'Enter a valid phone number.';
  }

  let email = toTrimmedValue(input.email);
  if (email) {
    try {
      email = ensureEmail(email);
    } catch (error) {
      fieldErrors.email = error instanceof Error ? error.message : 'Enter a valid email address.';
    }
  }

  if (emergencyContactName || emergencyContactPhone) {
    if (!emergencyContactName) {
      fieldErrors.emergencyContactName = 'Add the emergency contact name.';
    }

    try {
      getOptionalPhone(emergencyContactPhone);
    } catch (error) {
      fieldErrors.emergencyContactPhone =
        error instanceof Error ? error.message : 'Enter a valid emergency contact phone number.';
    }
  }

  if (!profileImageUri) {
    fieldErrors.profileImageUri = 'Upload a driver profile photo before continuing.';
  }

  const experienceYears = Number.parseInt(input.experienceYears.trim(), 10);
  if (!Number.isFinite(experienceYears) || experienceYears <= 0) {
    fieldErrors.experienceYears = 'Driving experience must be at least 1 year.';
  }

  const feePerKm = Number.parseFloat(input.feePerKm.trim());
  if (!Number.isFinite(feePerKm) || feePerKm <= 0) {
    fieldErrors.feePerKm = 'Charge per kilometre must be greater than zero.';
  }

  if (!input.locationKey) {
    fieldErrors.locationKey = 'Select the driver primary service zone.';
  }

  let pin = input.pin.trim();
  try {
    pin = ensurePin(pin);
  } catch (error) {
    fieldErrors.pin = error instanceof Error ? error.message : 'Enter a valid PIN.';
  }

  return {
    isValid: countFieldErrors(fieldErrors) === 0,
    fieldErrors,
    formError: buildFormError(fieldErrors),
    normalized: {
      fullName,
      idNumber,
      drivingLicense,
      phone,
      email: getOptionalText(email),
      profileImageUri,
      emergencyContactName: getOptionalText(emergencyContactName),
      emergencyContactPhone: getOptionalPhone(emergencyContactPhone),
      experienceYears: Number.isFinite(experienceYears) ? experienceYears : 0,
      feePerKm: Number.isFinite(feePerKm) ? feePerKm : 0,
      locationKey: input.locationKey,
      pin,
    },
  };
}

export function validateRideRequestForm(
  input: RideRequestFormInput
): ValidationResult<RideRequestField, RideRequestInput> {
  const fieldErrors: Partial<Record<RideRequestField, string>> = {};

  if (!input.driverId.trim()) {
    fieldErrors.driverId = 'Select an available driver before sending the request.';
  }

  if (!input.pickup) {
    fieldErrors.pickup = 'Choose the pickup location.';
  }

  if (!input.destination) {
    fieldErrors.destination = 'Choose the destination.';
  }

  if (
    input.pickup &&
    input.destination &&
    input.pickup.address.trim().toLowerCase() === input.destination.address.trim().toLowerCase()
  ) {
    fieldErrors.destination = 'Pickup and destination cannot be the same place.';
  }

  let mpesaPhone = input.mpesaPhone.trim();
  if (input.paymentMethod === 'mpesa') {
    try {
      mpesaPhone = normalizeKenyanPhone(mpesaPhone);
    } catch (error) {
      fieldErrors.mpesaPhone =
        error instanceof Error ? error.message : 'Enter a valid M-Pesa phone number.';
    }
  } else {
    mpesaPhone = '';
  }

  return {
    isValid: countFieldErrors(fieldErrors) === 0,
    fieldErrors,
    formError: buildFormError(fieldErrors),
    normalized: {
      driverId: input.driverId.trim(),
      pickup: input.pickup as Place,
      destination: input.destination as Place,
      pickupKey: input.pickupKey ?? undefined,
      destinationKey: input.destinationKey ?? undefined,
      paymentMethod: input.paymentMethod,
      mpesaPhone: input.paymentMethod === 'mpesa' ? mpesaPhone : undefined,
      pickupNotes: getOptionalText(input.pickupNotes),
      destinationNotes: getOptionalText(input.destinationNotes),
    },
  };
}
