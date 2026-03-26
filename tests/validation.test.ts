import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeKenyanPhone,
  validateCustomerRegistrationForm,
  validateDriverRegistrationForm,
  validateLoginForm,
  validateRideRequestForm,
} from '../src/utils/validation';

test('normalizeKenyanPhone converts local Kenyan format to E.164', () => {
  assert.equal(normalizeKenyanPhone('0712 345 678'), '+254712345678');
  assert.equal(normalizeKenyanPhone('254712345678'), '+254712345678');
});

test('validateLoginForm normalizes phone and rejects invalid pin', () => {
  const valid = validateLoginForm({
    role: 'customer',
    phone: '0712 345 678',
    pin: '1234',
  });
  const invalid = validateLoginForm({
    role: 'driver',
    phone: '0712 345 678',
    pin: '12',
  });

  assert.equal(valid.isValid, true);
  assert.equal(valid.normalized.phone, '+254712345678');
  assert.equal(invalid.isValid, false);
  assert.equal(invalid.fieldErrors.pin, 'PIN must be exactly 4 digits.');
});

test('validateCustomerRegistrationForm catches missing vehicle image and invalid email', () => {
  const result = validateCustomerRegistrationForm({
    fullName: 'Alice Wanjiku',
    idNumber: '',
    phone: '0712345678',
    email: 'alice-at-mail',
    profileImageUri: '',
    emergencyContactName: '',
    emergencyContactPhone: '',
    plateNumber: 'KDA 123A',
    carMakeModel: 'Toyota Axio',
    carColor: 'Silver',
    carDetails: 'Automatic saloon with tracker installed',
    carImageUri: '',
    pin: '1234',
  });

  assert.equal(result.isValid, false);
  assert.equal(result.fieldErrors.email, 'Enter a valid email address.');
  assert.equal(
    result.fieldErrors.carImageUri,
    'Upload the customer vehicle image before continuing.'
  );
});

test('validateDriverRegistrationForm parses numeric fields and optional email', () => {
  const result = validateDriverRegistrationForm({
    fullName: 'Brian Otieno',
    idNumber: '12345678',
    drivingLicense: 'DL-KE-123456',
    phone: '0712 555 111',
    email: '',
    profileImageUri: 'https://cdn.example.com/driver.jpg',
    emergencyContactName: 'Janet Akinyi',
    emergencyContactPhone: '0712555000',
    experienceYears: '7',
    feePerKm: '85.5',
    locationKey: 'westlands',
    pin: '4321',
  });

  assert.equal(result.isValid, true);
  assert.equal(result.normalized.phone, '+254712555111');
  assert.equal(result.normalized.experienceYears, 7);
  assert.equal(result.normalized.feePerKm, 85.5);
  assert.equal(result.normalized.emergencyContactPhone, '+254712555000');
});

test('validateRideRequestForm requires distinct endpoints and mpesa phone when needed', () => {
  const samePlace = {
    name: 'Westlands',
    address: 'Westlands, Nairobi',
    coordinates: { latitude: -1.2675, longitude: 36.8108 },
  };

  const result = validateRideRequestForm({
    driverId: 'driver-1',
    pickup: samePlace,
    destination: samePlace,
    pickupKey: 'westlands',
    destinationKey: 'westlands',
    paymentMethod: 'mpesa',
    mpesaPhone: '',
    pickupNotes: '',
    destinationNotes: '',
  });

  assert.equal(result.isValid, false);
  assert.equal(result.fieldErrors.destination, 'Pickup and destination cannot be the same place.');
  assert.equal(result.fieldErrors.mpesaPhone, 'Enter a valid Kenyan phone number.');
});
