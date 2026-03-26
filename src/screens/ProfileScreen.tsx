import React, { useEffect, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AvatarBadge from '../components/AvatarBadge';
import Button from '../components/Button';
import ImageUploadField from '../components/ImageUploadField';
import Input from '../components/Input';
import { SERVICE_LOCATIONS } from '../constants/locations';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import {
  LocationKey,
  SupportReportCategory,
  SupportReportSeverity,
} from '../types';
import {
  formatDriverVerificationStatus,
  formatRating,
  formatSupportSeverity,
} from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'Profile'>;

const SUPPORT_CATEGORIES: SupportReportCategory[] = [
  'safety',
  'conduct',
  'vehicle',
  'payment',
  'verification',
  'app',
  'other',
];

const SUPPORT_SEVERITIES: SupportReportSeverity[] = ['standard', 'urgent', 'critical'];

export default function ProfileScreen({ navigation }: Props) {
  const {
    session,
    currentCustomer,
    currentDriver,
    updateCustomerProfile,
    updateDriverProfile,
    createSupportReport,
    supportReports,
    logout,
  } = useAppContext();

  const [loading, setLoading] = useState(false);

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
  const [driverBackgroundLocationEnabled, setDriverBackgroundLocationEnabled] = useState(false);
  const [driverPin, setDriverPin] = useState('');
  const [driverProfileImageUploading, setDriverProfileImageUploading] = useState(false);
  const [supportSubmitting, setSupportSubmitting] = useState(false);
  const [supportCategory, setSupportCategory] = useState<SupportReportCategory>('other');
  const [supportSeverity, setSupportSeverity] = useState<SupportReportSeverity>('standard');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportDescription, setSupportDescription] = useState('');
  const hasPendingUpload =
    session?.role === 'customer'
      ? customerCarImageUploading || customerProfileImageUploading
      : driverProfileImageUploading;
  const relevantSupportReports = supportReports
    .filter((report) => report.reporterId === session?.userId)
    .slice(0, 3);

  useEffect(() => {
    if (currentCustomer) {
      setCustomerFullName(currentCustomer.fullName);
      setCustomerIdNumber(currentCustomer.idNumber ?? '');
      setCustomerPhone(currentCustomer.phone);
      setCustomerEmail(currentCustomer.email);
      setCustomerEmergencyContactName(currentCustomer.emergencyContact?.name ?? '');
      setCustomerEmergencyContactPhone(currentCustomer.emergencyContact?.phone ?? '');
      setCustomerPlate(currentCustomer.vehicle.plateNumber);
      setCustomerCarModel(currentCustomer.vehicle.makeModel);
      setCustomerCarColor(currentCustomer.vehicle.color);
      setCustomerCarDetails(currentCustomer.vehicle.details);
      setCustomerCarImage(currentCustomer.vehicle.imageUri);
      setCustomerProfileImage(currentCustomer.profileImageUri ?? '');
      setCustomerPin('');
    }
  }, [currentCustomer]);

  useEffect(() => {
    if (currentDriver) {
      setDriverFullName(currentDriver.fullName);
      setDriverIdNumber(currentDriver.idNumber);
      setDriverLicense(currentDriver.drivingLicense);
      setDriverPhone(currentDriver.phone);
      setDriverEmail(currentDriver.email ?? '');
      setDriverEmergencyContactName(currentDriver.emergencyContact?.name ?? '');
      setDriverEmergencyContactPhone(currentDriver.emergencyContact?.phone ?? '');
      setDriverProfileImage(currentDriver.profileImageUri);
      setDriverExperienceYears(String(currentDriver.experienceYears));
      setDriverFeePerKm(String(currentDriver.feePerKm));
      setDriverLocationKey(currentDriver.locationKey);
      setDriverBackgroundLocationEnabled(Boolean(currentDriver.backgroundLocationEnabled));
      setDriverPin('');
    }
  }, [currentDriver]);

  async function handleSave() {
    if (hasPendingUpload) {
      Alert.alert('Upload in progress', 'Finish the active image upload before saving changes.');
      return;
    }

    try {
      setLoading(true);

      if (session?.role === 'customer') {
        await updateCustomerProfile({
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
      } else {
        await updateDriverProfile({
          fullName: driverFullName,
          idNumber: driverIdNumber,
          drivingLicense: driverLicense,
          phone: driverPhone,
          email: driverEmail,
          profileImageUri: driverProfileImage,
          emergencyContactName: driverEmergencyContactName,
          emergencyContactPhone: driverEmergencyContactPhone,
          experienceYears: Number(driverExperienceYears),
          feePerKm: Number(driverFeePerKm),
          locationKey: driverLocationKey,
          backgroundLocationEnabled: driverBackgroundLocationEnabled,
          pin: driverPin,
        });
      }

      Alert.alert('Saved', 'Your profile and settings were updated.');
    } catch (error) {
      Alert.alert(
        'Could not save profile',
        error instanceof Error ? error.message : 'Please review your changes.'
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleSupportSubmit() {
    try {
      setSupportSubmitting(true);
      await createSupportReport({
        category: supportCategory,
        severity: supportSeverity,
        subject: supportSubject,
        description: supportDescription,
      });
      setSupportSubject('');
      setSupportDescription('');
      setSupportCategory('other');
      setSupportSeverity('standard');
      Alert.alert('Support case logged', 'Bedriva recorded your support request.');
    } catch (error) {
      Alert.alert(
        'Support case failed',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setSupportSubmitting(false);
    }
  }

  async function handleLogout() {
    await logout();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.headerCard}>
            <AvatarBadge
              fullName={currentCustomer?.fullName ?? currentDriver?.fullName ?? 'Bedriva'}
              imageUri={currentCustomer?.profileImageUri ?? currentDriver?.profileImageUri}
              size={72}
            />
            <View style={styles.headerTextWrap}>
              <Text style={styles.eyebrow}>Profile & Settings</Text>
              <Text style={styles.title}>
                {session?.role === 'customer' ? 'Customer account settings' : 'Driver account settings'}
              </Text>
              <Text style={styles.subtitle}>
                Update profile details, images, documents, phone, pricing, and vehicle records.
              </Text>
            </View>
          </View>

          <View style={styles.formCard}>
            {session?.role === 'customer' ? (
              <>
                <Input label="Full name" value={customerFullName} onChangeText={setCustomerFullName} />
                <Input
                  label="ID number (optional)"
                  value={customerIdNumber}
                  onChangeText={setCustomerIdNumber}
                  keyboardType="number-pad"
                />
                <Input
                  label="Kenyan phone number"
                  value={customerPhone}
                  onChangeText={setCustomerPhone}
                  keyboardType="phone-pad"
                />
                <Input
                  label="Email"
                  value={customerEmail}
                  onChangeText={setCustomerEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Input
                  label="Emergency contact name (optional)"
                  value={customerEmergencyContactName}
                  onChangeText={setCustomerEmergencyContactName}
                  placeholder="Trusted person for live trip sharing"
                />
                <Input
                  label="Emergency contact phone (optional)"
                  value={customerEmergencyContactPhone}
                  onChangeText={setCustomerEmergencyContactPhone}
                  keyboardType="phone-pad"
                  placeholder="+254712345678"
                />
                <ImageUploadField
                  label="Profile image"
                  value={customerProfileImage}
                  onChange={setCustomerProfileImage}
                  uploadCategory="customer-profile"
                  helperText="Optional. Remove it if you prefer the default avatar."
                  optional
                  aspect={[1, 1]}
                  previewVariant="avatar"
                  placeholderTitle="Default avatar active"
                  placeholderText="Choose a profile photo from the gallery or camera."
                  onUploadingChange={setCustomerProfileImageUploading}
                />
                <Input
                  label="Number plate"
                  value={customerPlate}
                  onChangeText={setCustomerPlate}
                  autoCapitalize="characters"
                />
                <Input
                  label="Car make and model"
                  value={customerCarModel}
                  onChangeText={setCustomerCarModel}
                />
                <Input
                  label="Car color"
                  value={customerCarColor}
                  onChangeText={setCustomerCarColor}
                />
                <Input
                  label="Car details"
                  value={customerCarDetails}
                  onChangeText={setCustomerCarDetails}
                  multiline
                />
                <ImageUploadField
                  label="Car image"
                  value={customerCarImage}
                  onChange={setCustomerCarImage}
                  uploadCategory="customer-vehicle"
                  helperText="Replace the stored vehicle image with a fresh photo if needed."
                  allowClear={false}
                  aspect={[4, 3]}
                  placeholderTitle="Vehicle image required"
                  placeholderText="Choose a clear car image for future driver requests."
                  onUploadingChange={setCustomerCarImageUploading}
                />
                <Input
                  label="New 4-digit PIN (optional)"
                  value={customerPin}
                  onChangeText={setCustomerPin}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </>
            ) : (
              <>
                <Input label="Full name" value={driverFullName} onChangeText={setDriverFullName} />
                <Input
                  label="ID number"
                  value={driverIdNumber}
                  onChangeText={setDriverIdNumber}
                  keyboardType="number-pad"
                />
                <Input
                  label="Driving license"
                  value={driverLicense}
                  onChangeText={setDriverLicense}
                />
                <Input
                  label="Kenyan phone number"
                  value={driverPhone}
                  onChangeText={setDriverPhone}
                  keyboardType="phone-pad"
                />
                <Input
                  label="Email (optional)"
                  value={driverEmail}
                  onChangeText={setDriverEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Input
                  label="Emergency contact name (optional)"
                  value={driverEmergencyContactName}
                  onChangeText={setDriverEmergencyContactName}
                  placeholder="Trusted person for urgent driver safety issues"
                />
                <Input
                  label="Emergency contact phone (optional)"
                  value={driverEmergencyContactPhone}
                  onChangeText={setDriverEmergencyContactPhone}
                  keyboardType="phone-pad"
                  placeholder="+254712345678"
                />
                <ImageUploadField
                  label="Profile image"
                  value={driverProfileImage}
                  onChange={setDriverProfileImage}
                  uploadCategory="driver-profile"
                  helperText="Customers see this photo when they review available drivers."
                  allowClear={false}
                  aspect={[1, 1]}
                  previewVariant="avatar"
                  placeholderTitle="Driver profile photo required"
                  placeholderText="Upload a clear headshot for your Bedriva listing."
                  onUploadingChange={setDriverProfileImageUploading}
                />
                <Input
                  label="Driving experience in years"
                  value={driverExperienceYears}
                  onChangeText={setDriverExperienceYears}
                  keyboardType="number-pad"
                />
                <Input
                  label="Charge per kilometre (KES)"
                  value={driverFeePerKm}
                  onChangeText={setDriverFeePerKm}
                  keyboardType="decimal-pad"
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

                <View style={styles.settingToggleRow}>
                  <View style={styles.settingToggleContent}>
                    <Text style={styles.sectionTitle}>Background trip tracking</Text>
                    <Text style={styles.settingToggleText}>
                      Keep updating your live driver location when Bedriva is minimized. When this is
                      off, location sharing only continues while the app is open.
                    </Text>
                    <Text style={styles.settingToggleHint}>
                      Requires a Bedriva development build on Android or iPhone. Expo Go stays
                      foreground-only.
                    </Text>
                  </View>
                  <Switch
                    value={driverBackgroundLocationEnabled}
                    onValueChange={setDriverBackgroundLocationEnabled}
                    trackColor={{ false: '#CBD5E1', true: '#BFDBFE' }}
                    thumbColor={
                      driverBackgroundLocationEnabled ? theme.colors.primary : theme.colors.surface
                    }
                  />
                </View>

                <Input
                  label="New 4-digit PIN (optional)"
                  value={driverPin}
                  onChangeText={setDriverPin}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                />

                <View style={styles.verificationCard}>
                  <Text style={styles.sectionTitle}>Driver verification</Text>
                  <Text style={styles.verificationHeadline}>
                    {formatDriverVerificationStatus(currentDriver?.verificationStatus ?? 'verified')}
                  </Text>
                  <Text style={styles.verificationText}>
                    Rating: {formatRating(currentDriver?.averageRating ?? 0, currentDriver?.reviewCount ?? 0)}
                  </Text>
                  {currentDriver?.verifiedAt ? (
                    <Text style={styles.verificationText}>
                      Verified at: {new Date(currentDriver.verifiedAt).toLocaleString()}
                    </Text>
                  ) : null}
                  {currentDriver?.verificationNotes ? (
                    <Text style={styles.verificationText}>{currentDriver.verificationNotes}</Text>
                  ) : null}
                </View>
              </>
            )}

            {hasPendingUpload ? (
              <Text style={styles.uploadNotice}>
                Finish the active image upload before saving your profile.
              </Text>
            ) : null}

            <Button
              title="Save Changes"
              loading={loading}
              disabled={hasPendingUpload}
              onPress={handleSave}
            />
            <View style={styles.spacer} />
            <Button
              title="Email Alerts"
              variant="secondary"
              onPress={() => navigation.navigate('Alerts')}
            />
            <View style={styles.spacer} />
            <Button title="Sign Out" variant="ghost" onPress={handleLogout} />
            <View style={styles.legalRow}>
              <Pressable onPress={() => navigation.navigate('PrivacyPolicy')}>
                <Text style={styles.legalLink}>Privacy Policy</Text>
              </Pressable>
              <Text style={styles.legalDivider}>·</Text>
              <Pressable onPress={() => navigation.navigate('Terms')}>
                <Text style={styles.legalLink}>Terms of Service</Text>
              </Pressable>
            </View>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Support & Reporting</Text>
            <Text style={styles.helpText}>
              Report app issues, trip safety concerns, conduct problems, payment disputes, or verification questions.
            </Text>

            <Text style={styles.sectionLabel}>Category</Text>
            <View style={styles.chipGrid}>
              {SUPPORT_CATEGORIES.map((category) => (
                <Pressable
                  key={category}
                  onPress={() => setSupportCategory(category)}
                  style={[
                    styles.selectionChip,
                    supportCategory === category ? styles.selectionChipActive : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectionChipText,
                      supportCategory === category ? styles.selectionChipTextActive : null,
                    ]}
                  >
                    {category}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.sectionLabel}>Priority</Text>
            <View style={styles.chipGrid}>
              {SUPPORT_SEVERITIES.map((severity) => (
                <Pressable
                  key={severity}
                  onPress={() => setSupportSeverity(severity)}
                  style={[
                    styles.selectionChip,
                    supportSeverity === severity ? styles.selectionChipActive : null,
                  ]}
                >
                  <Text
                    style={[
                      styles.selectionChipText,
                      supportSeverity === severity ? styles.selectionChipTextActive : null,
                    ]}
                  >
                    {formatSupportSeverity(severity)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Input
              label="Subject"
              value={supportSubject}
              onChangeText={setSupportSubject}
              placeholder="Brief summary of the issue"
            />
            <Input
              label="Description"
              value={supportDescription}
              onChangeText={setSupportDescription}
              multiline
              placeholder="Explain what happened and what help you need"
            />
            <Button
              title="Submit Support Case"
              loading={supportSubmitting}
              onPress={handleSupportSubmit}
            />

            {relevantSupportReports.length ? (
              <View style={styles.reportHistory}>
                <Text style={styles.sectionLabel}>Recent cases</Text>
                {relevantSupportReports.map((report) => (
                  <View key={report.id} style={styles.reportCard}>
                    <Text style={styles.reportTitle}>{report.subject}</Text>
                    <Text style={styles.reportMeta}>
                      {report.category} • {formatSupportSeverity(report.severity)} • {report.status}
                    </Text>
                    <Text style={styles.reportMeta}>
                      {new Date(report.createdAt).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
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
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  headerCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    ...theme.shadow,
  },
  headerTextWrap: {
    flex: 1,
  },
  eyebrow: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: theme.spacing.xs,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 24,
    fontWeight: '800',
    lineHeight: 30,
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 21,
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
  sectionLabel: {
    marginBottom: theme.spacing.sm,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  helpText: {
    marginBottom: theme.spacing.md,
    color: theme.colors.textMuted,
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
  settingToggleRow: {
    marginBottom: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  settingToggleContent: {
    flex: 1,
  },
  settingToggleText: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  settingToggleHint: {
    marginTop: 6,
    color: theme.colors.primaryDark,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  verificationCard: {
    marginBottom: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
  },
  verificationHeadline: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  verificationText: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  selectionChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  selectionChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#DCE7F9',
  },
  selectionChipText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  selectionChipTextActive: {
    color: theme.colors.primaryDark,
  },
  reportHistory: {
    marginTop: theme.spacing.lg,
  },
  reportCard: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
    backgroundColor: '#F8FBFF',
  },
  reportTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  reportMeta: {
    marginTop: 4,
    color: theme.colors.textMuted,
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
    marginTop: 4,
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
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  legalLink: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  legalDivider: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
  },
});
