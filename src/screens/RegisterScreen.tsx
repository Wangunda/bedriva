import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import ImageUploadField from '../components/ImageUploadField';
import Input from '../components/Input';
import { SERVICE_LOCATIONS } from '../constants/locations';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useReliabilityContext } from '../context/ReliabilityContext';
import { RootStackParamList } from '../navigation';
import { getErrorMessage } from '../services/apiErrors';
import { LocationKey } from '../types';
import {
  validateCustomerRegistrationForm,
  validateDriverRegistrationForm,
} from '../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'Register'>;
type RegistrationRole = 'customer' | 'driver';

export default function RegisterScreen({ navigation, route }: Props) {
  const { width } = useWindowDimensions();
  const isCompact = width < 520;
  const stackRoleButtons = width < 390;
  const [role, setRole] = useState<RegistrationRole>(
    route.params?.role === 'driver' ? 'driver' : 'customer'
  );
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [didAttemptSubmit, setDidAttemptSubmit] = useState(false);

  const [customerFullName, setCustomerFullName] = useState('');
  const [customerIdNumber, setCustomerIdNumber] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerEmergencyContactName, setCustomerEmergencyContactName] = useState('');
  const [customerEmergencyContactPhone, setCustomerEmergencyContactPhone] = useState('');
  const [customerPlate, setCustomerPlate] = useState('');
  const [customerCarModel, setCustomerCarModel] = useState('');
  const [customerCarColor, setCustomerCarColor] = useState('');
  const [customerCarDetails, setCustomerCarDetails] = useState('');
  const [customerCarImage, setCustomerCarImage] = useState('');
  const [customerProfileImage, setCustomerProfileImage] = useState('');
  const [customerPin, setCustomerPin] = useState('');
  const [customerCarImageUploading, setCustomerCarImageUploading] = useState(false);
  const [customerProfileImageUploading, setCustomerProfileImageUploading] = useState(false);

  const [driverFullName, setDriverFullName] = useState('');
  const [driverIdNumber, setDriverIdNumber] = useState('');
  const [driverLicense, setDriverLicense] = useState('');
  const [driverPhone, setDriverPhone] = useState('');
  const [driverEmail, setDriverEmail] = useState('');
  const [driverEmergencyContactName, setDriverEmergencyContactName] = useState('');
  const [driverEmergencyContactPhone, setDriverEmergencyContactPhone] = useState('');
  const [driverProfileImage, setDriverProfileImage] = useState('');
  const [driverExperienceYears, setDriverExperienceYears] = useState('');
  const [driverFeePerKm, setDriverFeePerKm] = useState('');
  const [driverLocationKey, setDriverLocationKey] = useState<LocationKey>('westlands');
  const [driverPin, setDriverPin] = useState('');
  const [driverProfileImageUploading, setDriverProfileImageUploading] = useState(false);

  const { registerCustomer, registerDriver } = useAppContext();
  const { network } = useReliabilityContext();
  const hasPendingUpload =
    role === 'customer'
      ? customerCarImageUploading || customerProfileImageUploading
      : driverProfileImageUploading;
  const customerValidation = validateCustomerRegistrationForm({
    fullName: customerFullName,
    idNumber: customerIdNumber,
    phone: customerPhone,
    email: customerEmail,
    profileImageUri: customerProfileImage,
    emergencyContactName: customerEmergencyContactName,
    emergencyContactPhone: customerEmergencyContactPhone,
    plateNumber: customerPlate,
    carMakeModel: customerCarModel,
    carColor: customerCarColor,
    carDetails: customerCarDetails,
    carImageUri: customerCarImage,
    pin: customerPin,
  });
  const driverValidation = validateDriverRegistrationForm({
    fullName: driverFullName,
    idNumber: driverIdNumber,
    drivingLicense: driverLicense,
    phone: driverPhone,
    email: driverEmail,
    profileImageUri: driverProfileImage,
    emergencyContactName: driverEmergencyContactName,
    emergencyContactPhone: driverEmergencyContactPhone,
    experienceYears: driverExperienceYears,
    feePerKm: driverFeePerKm,
    locationKey: driverLocationKey,
    pin: driverPin,
  });
  const activeValidation = role === 'customer' ? customerValidation : driverValidation;
  const showValidation = didAttemptSubmit;
  const isNetworkUnavailable =
    network.isInternetReachable === false || network.isBackendReachable === false;
  const readinessMessage = hasPendingUpload
    ? 'Finish the active image upload before creating the account.'
    : isNetworkUnavailable
      ? 'Connection unavailable. Reconnect before creating the account.'
      : didAttemptSubmit && !activeValidation.isValid
        ? activeValidation.formError ?? null
        : null;

  function handleRoleChange(nextRole: RegistrationRole) {
    if (nextRole === role) {
      return;
    }

    setFeedback(null);
    setDidAttemptSubmit(false);
    requestAnimationFrame(() => {
      setRole(nextRole);
    });
  }

  async function handleRegister() {
    setDidAttemptSubmit(true);

    if (hasPendingUpload) {
      setFeedback('Wait for the image upload to finish before creating the account.');
      return;
    }

    if (isNetworkUnavailable) {
      setFeedback('Connection unavailable. Reconnect before creating the account.');
      return;
    }

    if (!activeValidation.isValid) {
      setFeedback(activeValidation.formError ?? 'Review the highlighted fields and try again.');
      return;
    }

    try {
      setLoading(true);
      setFeedback(null);

      if (role === 'customer') {
        await registerCustomer(customerValidation.normalized);
      } else {
        await registerDriver(driverValidation.normalized);
      }
    } catch (error) {
      setFeedback(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={[
            styles.content,
            {
              paddingHorizontal: isCompact ? theme.spacing.lg : theme.spacing.xl,
              paddingVertical: isCompact ? theme.spacing.lg : theme.spacing.xl,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.pageWrap}>
          <View
            style={[
              styles.headerCard,
              isCompact ? { padding: theme.spacing.lg } : null,
            ]}
          >
            <Text style={styles.eyebrow}>Onboarding</Text>
            <Text
              style={[
                styles.title,
                isCompact ? { fontSize: 24, lineHeight: 30 } : null,
              ]}
            >
              Create your Bedriva account
            </Text>
            <Text style={styles.subtitle}>
              Customers can request licensed drivers for their own cars. Drivers can list
              pricing, profile documents, and availability.
            </Text>
          </View>

          <View
            style={[
              styles.formCard,
              isCompact ? { padding: theme.spacing.lg } : null,
            ]}
          >
            <Text style={styles.sectionTitle}>Choose account type</Text>
            <View
              style={[
                styles.roleRow,
                stackRoleButtons ? styles.roleColumn : null,
              ]}
            >
              <Pressable
                onPress={() => handleRoleChange('customer')}
                style={[styles.roleChip, role === 'customer' ? styles.roleChipActive : null]}
              >
                <Text
                  style={[
                    styles.roleText,
                    role === 'customer' ? styles.roleTextActive : null,
                  ]}
                >
                  Customer
                </Text>
              </Pressable>
              <Pressable
                onPress={() => handleRoleChange('driver')}
                style={[styles.roleChip, role === 'driver' ? styles.roleChipActive : null]}
              >
                <Text
                  style={[styles.roleText, role === 'driver' ? styles.roleTextActive : null]}
                >
                  Driver
                </Text>
              </Pressable>
            </View>

            <Text style={styles.roleHint}>
              {role === 'customer'
                ? 'Customer registration captures vehicle details, number plate, and contact information.'
                : 'Driver registration captures licensing, experience, profile image, and pricing per kilometre.'}
            </Text>

            {feedback ? (
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackTitle}>Registration issue</Text>
                <Text style={styles.feedbackText}>{feedback}</Text>
              </View>
            ) : readinessMessage ? (
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackTitle}>Ready check</Text>
                <Text style={styles.feedbackText}>{readinessMessage}</Text>
              </View>
            ) : null}

            {role === 'customer' ? (
              <>
                <Input
                  label="Full name"
                  value={customerFullName}
                  onChangeText={setCustomerFullName}
                  errorText={showValidation ? customerValidation.fieldErrors.fullName : undefined}
                />
                <Input
                  label="ID number (optional)"
                  value={customerIdNumber}
                  onChangeText={setCustomerIdNumber}
                  keyboardType="number-pad"
                  errorText={showValidation ? customerValidation.fieldErrors.idNumber : undefined}
                />
                <Input
                  label="Kenyan phone number"
                  value={customerPhone}
                  onChangeText={setCustomerPhone}
                  keyboardType="phone-pad"
                  placeholder="+254712345678"
                  errorText={showValidation ? customerValidation.fieldErrors.phone : undefined}
                />
                <Input
                  label="Email"
                  value={customerEmail}
                  onChangeText={setCustomerEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  errorText={showValidation ? customerValidation.fieldErrors.email : undefined}
                />
                <Input
                  label="Emergency contact name (optional)"
                  value={customerEmergencyContactName}
                  onChangeText={setCustomerEmergencyContactName}
                  placeholder="Trusted person for trip sharing"
                  errorText={
                    showValidation
                      ? customerValidation.fieldErrors.emergencyContactName
                      : undefined
                  }
                />
                <Input
                  label="Emergency contact phone (optional)"
                  value={customerEmergencyContactPhone}
                  onChangeText={setCustomerEmergencyContactPhone}
                  keyboardType="phone-pad"
                  placeholder="+254712345678"
                  errorText={
                    showValidation
                      ? customerValidation.fieldErrors.emergencyContactPhone
                      : undefined
                  }
                />
                <Input
                  label="Number plate"
                  value={customerPlate}
                  onChangeText={setCustomerPlate}
                  placeholder="KDA 123A"
                  autoCapitalize="characters"
                  errorText={showValidation ? customerValidation.fieldErrors.plateNumber : undefined}
                />
                <Input
                  label="Car make and model"
                  value={customerCarModel}
                  onChangeText={setCustomerCarModel}
                  placeholder="Toyota Harrier"
                  errorText={showValidation ? customerValidation.fieldErrors.carMakeModel : undefined}
                />
                <Input
                  label="Car color"
                  value={customerCarColor}
                  onChangeText={setCustomerCarColor}
                  placeholder="Silver"
                  errorText={showValidation ? customerValidation.fieldErrors.carColor : undefined}
                />
                <Input
                  label="Car details"
                  value={customerCarDetails}
                  onChangeText={setCustomerCarDetails}
                  multiline
                  placeholder="Seats, transmission, security notes, pickup instructions"
                  errorText={showValidation ? customerValidation.fieldErrors.carDetails : undefined}
                />
                <ImageUploadField
                  label="Car image"
                  value={customerCarImage}
                  onChange={setCustomerCarImage}
                  uploadCategory="customer-vehicle"
                  helperText="Choose or take a clear vehicle photo. Bedriva uploads it to cloud storage automatically."
                  allowClear={false}
                  aspect={[4, 3]}
                  placeholderTitle="No car image uploaded yet"
                  placeholderText="Upload the customer's vehicle photo before creating the account."
                  onUploadingChange={setCustomerCarImageUploading}
                />
                {showValidation && customerValidation.fieldErrors.carImageUri ? (
                  <Text style={styles.fieldError}>{customerValidation.fieldErrors.carImageUri}</Text>
                ) : null}
                <ImageUploadField
                  label="Profile image"
                  value={customerProfileImage}
                  onChange={setCustomerProfileImage}
                  uploadCategory="customer-profile"
                  helperText="Optional. If you skip this, Bedriva will use a default avatar."
                  optional
                  aspect={[1, 1]}
                  previewVariant="avatar"
                  placeholderTitle="Default avatar will be used"
                  placeholderText="Upload a profile photo from the gallery or camera if you want a personal avatar."
                  onUploadingChange={setCustomerProfileImageUploading}
                />
                <Input
                  label="4-digit PIN"
                  value={customerPin}
                  onChangeText={setCustomerPin}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                  errorText={showValidation ? customerValidation.fieldErrors.pin : undefined}
                />
              </>
            ) : (
              <>
                <Input
                  label="Full name"
                  value={driverFullName}
                  onChangeText={setDriverFullName}
                  errorText={showValidation ? driverValidation.fieldErrors.fullName : undefined}
                />
                <Input
                  label="ID number"
                  value={driverIdNumber}
                  onChangeText={setDriverIdNumber}
                  keyboardType="number-pad"
                  errorText={showValidation ? driverValidation.fieldErrors.idNumber : undefined}
                />
                <Input
                  label="Driving license"
                  value={driverLicense}
                  onChangeText={setDriverLicense}
                  placeholder="DL-KE-12345678"
                  errorText={
                    showValidation ? driverValidation.fieldErrors.drivingLicense : undefined
                  }
                />
                <Input
                  label="Kenyan phone number"
                  value={driverPhone}
                  onChangeText={setDriverPhone}
                  keyboardType="phone-pad"
                  placeholder="+254712345678"
                  errorText={showValidation ? driverValidation.fieldErrors.phone : undefined}
                />
                <Input
                  label="Email (optional)"
                  value={driverEmail}
                  onChangeText={setDriverEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  errorText={showValidation ? driverValidation.fieldErrors.email : undefined}
                />
                <Input
                  label="Emergency contact name (optional)"
                  value={driverEmergencyContactName}
                  onChangeText={setDriverEmergencyContactName}
                  placeholder="Trusted person for urgent safety issues"
                  errorText={
                    showValidation ? driverValidation.fieldErrors.emergencyContactName : undefined
                  }
                />
                <Input
                  label="Emergency contact phone (optional)"
                  value={driverEmergencyContactPhone}
                  onChangeText={setDriverEmergencyContactPhone}
                  keyboardType="phone-pad"
                  placeholder="+254712345678"
                  errorText={
                    showValidation ? driverValidation.fieldErrors.emergencyContactPhone : undefined
                  }
                />
                <ImageUploadField
                  label="Profile image"
                  value={driverProfileImage}
                  onChange={setDriverProfileImage}
                  uploadCategory="driver-profile"
                  helperText="Required for driver listings. The image is uploaded to cloud storage automatically."
                  allowClear={false}
                  aspect={[1, 1]}
                  previewVariant="avatar"
                  placeholderTitle="Driver profile photo required"
                  placeholderText="Use a clear face photo so customers can verify the assigned driver."
                  onUploadingChange={setDriverProfileImageUploading}
                />
                {showValidation && driverValidation.fieldErrors.profileImageUri ? (
                  <Text style={styles.fieldError}>{driverValidation.fieldErrors.profileImageUri}</Text>
                ) : null}
                <Input
                  label="Driving experience in years"
                  value={driverExperienceYears}
                  onChangeText={setDriverExperienceYears}
                  keyboardType="number-pad"
                  errorText={
                    showValidation ? driverValidation.fieldErrors.experienceYears : undefined
                  }
                />
                <Input
                  label="Charge per kilometre (KES)"
                  value={driverFeePerKm}
                  onChangeText={setDriverFeePerKm}
                  keyboardType="decimal-pad"
                  errorText={showValidation ? driverValidation.fieldErrors.feePerKm : undefined}
                />

                <Text style={styles.sectionTitle}>Primary service zone</Text>
                <View style={styles.locationGrid}>
                  {SERVICE_LOCATIONS.map((location) => (
                    <Pressable
                      key={location.key}
                      onPress={() => setDriverLocationKey(location.key)}
                      style={[
                        styles.locationChip,
                        driverLocationKey === location.key ? styles.locationChipActive : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.locationName,
                          driverLocationKey === location.key
                            ? styles.locationNameActive
                            : null,
                        ]}
                      >
                        {location.name}
                      </Text>
                      <Text
                        style={[
                          styles.locationZone,
                          driverLocationKey === location.key
                            ? styles.locationZoneActive
                            : null,
                        ]}
                      >
                        {location.zone}
                      </Text>
                    </Pressable>
                  ))}
                </View>
                {showValidation && driverValidation.fieldErrors.locationKey ? (
                  <Text style={styles.fieldError}>{driverValidation.fieldErrors.locationKey}</Text>
                ) : null}

                <Input
                  label="4-digit PIN"
                  value={driverPin}
                  onChangeText={setDriverPin}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                  errorText={showValidation ? driverValidation.fieldErrors.pin : undefined}
                />
              </>
            )}

            <Button
              title="Create Account"
              loading={loading}
              disabled={
                loading ||
                hasPendingUpload ||
                isNetworkUnavailable ||
                (didAttemptSubmit && !activeValidation.isValid)
              }
              onPress={handleRegister}
            />
            <View style={styles.spacer} />
            <Button
              title="Already have an account"
              variant="secondary"
              onPress={() => navigation.navigate('Login', { role })}
            />
          </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    paddingBottom: theme.spacing.xxl,
  },
  pageWrap: {
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  headerCard: {
    backgroundColor: theme.colors.backgroundStrong,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  eyebrow: {
    color: '#9FB8D2',
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  formCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  roleRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.lg,
  },
  roleColumn: {
    flexDirection: 'column',
  },
  roleChip: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
  },
  roleChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#DCE7F9',
  },
  roleText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  roleTextActive: {
    color: theme.colors.primaryDark,
  },
  roleHint: {
    marginTop: -4,
    marginBottom: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  feedbackCard: {
    marginBottom: theme.spacing.lg,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: '#FFD8CF',
    backgroundColor: '#FFF4F1',
    padding: theme.spacing.md,
  },
  feedbackTitle: {
    color: theme.colors.danger,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  feedbackText: {
    marginTop: 6,
    color: theme.colors.danger,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  uploadNotice: {
    marginBottom: theme.spacing.sm,
    color: theme.colors.warning,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  fieldError: {
    marginTop: -8,
    marginBottom: theme.spacing.md,
    color: theme.colors.danger,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  locationGrid: {
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  locationChip: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    padding: theme.spacing.md,
  },
  locationChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#DCE7F9',
  },
  locationName: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  locationNameActive: {
    color: theme.colors.primaryDark,
  },
  locationZone: {
    marginTop: 2,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  locationZoneActive: {
    color: theme.colors.primaryDark,
  },
  spacer: {
    height: theme.spacing.sm,
  },
});
