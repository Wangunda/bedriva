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
import { Ionicons } from '@expo/vector-icons';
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
  'safety', 'conduct', 'vehicle', 'payment', 'verification', 'app', 'other',
];
const SUPPORT_SEVERITIES: SupportReportSeverity[] = ['standard', 'urgent', 'critical'];

// ── Section divider ──────────────────────────────────────────────────────
function SectionDivider({ label }: { label: string }) {
  return (
    <View style={sectionStyles.divider}>
      <Text style={sectionStyles.dividerLabel}>{label}</Text>
    </View>
  );
}

const sectionStyles = StyleSheet.create({
  divider: {
    paddingTop: theme.spacing.lg,
    paddingBottom: theme.spacing.sm,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    marginTop: theme.spacing.md,
  },
  dividerLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
});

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

  // Customer fields
  const [customerFullName,               setCustomerFullName]               = useState('');
  const [customerIdNumber,               setCustomerIdNumber]               = useState('');
  const [customerPhone,                  setCustomerPhone]                  = useState('');
  const [customerEmail,                  setCustomerEmail]                  = useState('');
  const [customerEmergencyContactName,   setCustomerEmergencyContactName]   = useState('');
  const [customerEmergencyContactPhone,  setCustomerEmergencyContactPhone]  = useState('');
  const [customerPlate,                  setCustomerPlate]                  = useState('');
  const [customerCarModel,               setCustomerCarModel]               = useState('');
  const [customerCarColor,               setCustomerCarColor]               = useState('');
  const [customerCarDetails,             setCustomerCarDetails]             = useState('');
  const [customerCarImage,               setCustomerCarImage]               = useState('');
  const [customerProfileImage,           setCustomerProfileImage]           = useState('');
  const [customerPin,                    setCustomerPin]                    = useState('');
  const [customerCarImageUploading,      setCustomerCarImageUploading]      = useState(false);
  const [customerProfileImageUploading,  setCustomerProfileImageUploading]  = useState(false);

  // Driver fields
  const [driverFullName,                setDriverFullName]                = useState('');
  const [driverIdNumber,                setDriverIdNumber]                = useState('');
  const [driverLicense,                 setDriverLicense]                 = useState('');
  const [driverPhone,                   setDriverPhone]                   = useState('');
  const [driverEmail,                   setDriverEmail]                   = useState('');
  const [driverEmergencyContactName,    setDriverEmergencyContactName]    = useState('');
  const [driverEmergencyContactPhone,   setDriverEmergencyContactPhone]   = useState('');
  const [driverProfileImage,            setDriverProfileImage]            = useState('');
  const [driverExperienceYears,         setDriverExperienceYears]         = useState('');
  const [driverFeePerKm,                setDriverFeePerKm]                = useState('');
  const [driverLocationKey,             setDriverLocationKey]             = useState<LocationKey>('westlands');
  const [driverBackgroundLocationEnabled, setDriverBackgroundLocationEnabled] = useState(false);
  const [driverPin,                     setDriverPin]                     = useState('');
  const [driverProfileImageUploading,   setDriverProfileImageUploading]   = useState(false);

  // Support fields
  const [supportSubmitting,    setSupportSubmitting]    = useState(false);
  const [supportCategory,      setSupportCategory]      = useState<SupportReportCategory>('other');
  const [supportSeverity,      setSupportSeverity]      = useState<SupportReportSeverity>('standard');
  const [supportSubject,       setSupportSubject]       = useState('');
  const [supportDescription,   setSupportDescription]   = useState('');

  const hasPendingUpload =
    session?.role === 'customer'
      ? customerCarImageUploading || customerProfileImageUploading
      : driverProfileImageUploading;

  const relevantSupportReports = supportReports
    .filter((r) => r.reporterId === session?.userId)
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
      Alert.alert('Upload in progress', 'Finish the active image upload before saving.');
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

  const displayName = currentCustomer?.fullName ?? currentDriver?.fullName ?? 'Bedriva';
  const displayImage = currentCustomer?.profileImageUri ?? currentDriver?.profileImageUri;
  const roleLabel = session?.role === 'customer' ? 'Customer Account' : 'Driver Account';

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >

          {/* ── Profile hero ──────────────────────────────────────────── */}
          <View style={styles.profileHero}>
            <AvatarBadge fullName={displayName} imageUri={displayImage} size={72} />
            <View style={styles.profileHeroText}>
              <Text style={styles.profileName}>{displayName}</Text>
              <View style={styles.rolePill}>
                <Ionicons
                  name={session?.role === 'driver' ? 'car-sport' : 'person'}
                  size={12}
                  color={theme.colors.primary}
                />
                <Text style={styles.roleText}>{roleLabel}</Text>
              </View>
            </View>
          </View>

          {/* ── Form card ─────────────────────────────────────────────── */}
          <View style={styles.formCard}>

            {/* ── CUSTOMER FORM ────────────────────────────────────────── */}
            {session?.role === 'customer' ? (
              <>
                <SectionDivider label="Personal Info" />
                <Input label="Full name"                   value={customerFullName}   onChangeText={setCustomerFullName} />
                <Input label="ID number (optional)"        value={customerIdNumber}   onChangeText={setCustomerIdNumber}   keyboardType="number-pad" />
                <Input label="Kenyan phone number"         value={customerPhone}      onChangeText={setCustomerPhone}      keyboardType="phone-pad" />
                <Input label="Email"                       value={customerEmail}      onChangeText={setCustomerEmail}      keyboardType="email-address" autoCapitalize="none" />

                <SectionDivider label="Emergency Contact" />
                <Input label="Contact name (optional)"    value={customerEmergencyContactName}  onChangeText={setCustomerEmergencyContactName}  placeholder="Trusted person for live trip sharing" />
                <Input label="Contact phone (optional)"   value={customerEmergencyContactPhone} onChangeText={setCustomerEmergencyContactPhone} keyboardType="phone-pad" placeholder="+254712345678" />

                <SectionDivider label="Your Vehicle" />
                <Input label="Number plate"               value={customerPlate}      onChangeText={setCustomerPlate}      autoCapitalize="characters" />
                <Input label="Make and model"             value={customerCarModel}   onChangeText={setCustomerCarModel} />
                <Input label="Color"                      value={customerCarColor}   onChangeText={setCustomerCarColor} />
                <Input label="Additional details"         value={customerCarDetails} onChangeText={setCustomerCarDetails} multiline />
                <ImageUploadField
                  label="Vehicle photo"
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

                <SectionDivider label="Profile Photo" />
                <ImageUploadField
                  label="Profile photo"
                  value={customerProfileImage}
                  onChange={setCustomerProfileImage}
                  uploadCategory="customer-profile"
                  helperText="Optional — remove it to use the default avatar."
                  optional
                  aspect={[1, 1]}
                  previewVariant="avatar"
                  placeholderTitle="Default avatar active"
                  placeholderText="Choose a profile photo from your gallery or camera."
                  onUploadingChange={setCustomerProfileImageUploading}
                />

                <SectionDivider label="Security" />
                <Input
                  label="New 4-digit PIN (optional)"
                  value={customerPin}
                  onChangeText={setCustomerPin}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </>
            ) : null}

            {/* ── DRIVER FORM ──────────────────────────────────────────── */}
            {session?.role === 'driver' ? (
              <>
                <SectionDivider label="Personal Info" />
                <Input label="Full name"                   value={driverFullName}   onChangeText={setDriverFullName} />
                <Input label="ID number"                   value={driverIdNumber}   onChangeText={setDriverIdNumber}   keyboardType="number-pad" />
                <Input label="Driving license"             value={driverLicense}    onChangeText={setDriverLicense} />
                <Input label="Kenyan phone number"         value={driverPhone}      onChangeText={setDriverPhone}      keyboardType="phone-pad" />
                <Input label="Email (optional)"            value={driverEmail}      onChangeText={setDriverEmail}      keyboardType="email-address" autoCapitalize="none" />

                <SectionDivider label="Emergency Contact" />
                <Input label="Contact name (optional)"    value={driverEmergencyContactName}  onChangeText={setDriverEmergencyContactName}  placeholder="Trusted person for urgent safety issues" />
                <Input label="Contact phone (optional)"   value={driverEmergencyContactPhone} onChangeText={setDriverEmergencyContactPhone} keyboardType="phone-pad" placeholder="+254712345678" />

                <SectionDivider label="Driver Profile" />
                <ImageUploadField
                  label="Profile photo"
                  value={driverProfileImage}
                  onChange={setDriverProfileImage}
                  uploadCategory="driver-profile"
                  helperText="Customers see this photo when reviewing available drivers."
                  allowClear={false}
                  aspect={[1, 1]}
                  previewVariant="avatar"
                  placeholderTitle="Driver profile photo required"
                  placeholderText="Upload a clear headshot for your Bedriva listing."
                  onUploadingChange={setDriverProfileImageUploading}
                />
                <Input label="Driving experience (years)"  value={driverExperienceYears} onChangeText={setDriverExperienceYears} keyboardType="number-pad" />
                <Input label="Charge per kilometre (KES)"  value={driverFeePerKm}        onChangeText={setDriverFeePerKm}        keyboardType="decimal-pad" />

                <SectionDivider label="Service Zone" />
                <View style={styles.locationGrid}>
                  {SERVICE_LOCATIONS.map((location) => (
                    <Pressable
                      key={location.key}
                      onPress={() => setDriverLocationKey(location.key)}
                      style={[
                        styles.locationChip,
                        driverLocationKey === location.key && styles.locationChipActive,
                      ]}
                    >
                      <Ionicons
                        name="location-outline"
                        size={14}
                        color={
                          driverLocationKey === location.key
                            ? theme.colors.primary
                            : theme.colors.textMuted
                        }
                      />
                      <View>
                        <Text
                          style={[
                            styles.locationName,
                            driverLocationKey === location.key && styles.locationNameActive,
                          ]}
                        >
                          {location.name}
                        </Text>
                        <Text
                          style={[
                            styles.locationZone,
                            driverLocationKey === location.key && styles.locationZoneActive,
                          ]}
                        >
                          {location.zone}
                        </Text>
                      </View>
                    </Pressable>
                  ))}
                </View>

                <SectionDivider label="Settings" />
                <View style={styles.toggleRow}>
                  <View style={styles.toggleContent}>
                    <Text style={styles.toggleTitle}>Background trip tracking</Text>
                    <Text style={styles.toggleBody}>
                      Share your live location when Bedriva is minimized. Requires a development build — Expo Go stays foreground-only.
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

                {/* Verification status */}
                <View style={styles.verificationCard}>
                  <View style={styles.verificationHeader}>
                    <Ionicons
                      name={
                        currentDriver?.verificationStatus === 'verified'
                          ? 'shield-checkmark'
                          : 'shield-outline'
                      }
                      size={18}
                      color={
                        currentDriver?.verificationStatus === 'verified'
                          ? theme.colors.success
                          : theme.colors.warning
                      }
                    />
                    <Text style={styles.verificationTitle}>
                      {formatDriverVerificationStatus(currentDriver?.verificationStatus ?? 'verified')}
                    </Text>
                  </View>
                  <Text style={styles.verificationMeta}>
                    Rating: {formatRating(currentDriver?.averageRating ?? 0, currentDriver?.reviewCount ?? 0)}
                  </Text>
                  {currentDriver?.verifiedAt ? (
                    <Text style={styles.verificationMeta}>
                      Verified: {new Date(currentDriver.verifiedAt).toLocaleString()}
                    </Text>
                  ) : null}
                  {currentDriver?.verificationNotes ? (
                    <Text style={styles.verificationMeta}>{currentDriver.verificationNotes}</Text>
                  ) : null}
                </View>

                <SectionDivider label="Security" />
                <Input
                  label="New 4-digit PIN (optional)"
                  value={driverPin}
                  onChangeText={setDriverPin}
                  secureTextEntry
                  keyboardType="number-pad"
                  maxLength={4}
                />
              </>
            ) : null}

            {/* ── Actions ──────────────────────────────────────────────── */}
            <SectionDivider label="Actions" />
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
            <View style={styles.btnGap} />
            <Button
              title="Email Alerts"
              variant="secondary"
              onPress={() => navigation.navigate('Alerts')}
            />
            <View style={styles.btnGap} />
            <Button title="Sign Out" variant="ghost" onPress={logout} />

            <View style={styles.legalRow}>
              <Pressable onPress={() => navigation.navigate('PrivacyPolicy')}>
                <Text style={styles.legalLink}>Privacy Policy</Text>
              </Pressable>
              <Text style={styles.legalDot}>·</Text>
              <Pressable onPress={() => navigation.navigate('Terms')}>
                <Text style={styles.legalLink}>Terms of Service</Text>
              </Pressable>
            </View>
          </View>

          {/* ── Support card ──────────────────────────────────────────── */}
          <View style={styles.supportCard}>
            <View style={styles.supportHeader}>
              <Ionicons name="help-buoy-outline" size={20} color={theme.colors.warning} />
              <View>
                <Text style={styles.supportTitle}>Support & Reporting</Text>
                <Text style={styles.supportSubtitle}>
                  Safety concerns, conduct issues, payment disputes, or app problems.
                </Text>
              </View>
            </View>

            <SectionDivider label="Category" />
            <View style={styles.chipGrid}>
              {SUPPORT_CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  onPress={() => setSupportCategory(cat)}
                  style={[
                    styles.chip,
                    supportCategory === cat && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      supportCategory === cat && styles.chipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>

            <SectionDivider label="Priority" />
            <View style={styles.chipGrid}>
              {SUPPORT_SEVERITIES.map((sev) => (
                <Pressable
                  key={sev}
                  onPress={() => setSupportSeverity(sev)}
                  style={[
                    styles.chip,
                    supportSeverity === sev && styles.chipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      supportSeverity === sev && styles.chipTextActive,
                    ]}
                  >
                    {formatSupportSeverity(sev)}
                  </Text>
                </Pressable>
              ))}
            </View>

            <SectionDivider label="Details" />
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

            {/* Recent cases */}
            {relevantSupportReports.length > 0 ? (
              <>
                <SectionDivider label="Recent Cases" />
                {relevantSupportReports.map((report) => (
                  <View key={report.id} style={styles.reportCard}>
                    <View style={styles.reportCardHeader}>
                      <Text style={styles.reportTitle}>{report.subject}</Text>
                      <View style={styles.reportPill}>
                        <Text style={styles.reportPillText}>{report.status}</Text>
                      </View>
                    </View>
                    <Text style={styles.reportMeta}>
                      {report.category} · {formatSupportSeverity(report.severity)}
                    </Text>
                    <Text style={styles.reportMeta}>
                      {new Date(report.createdAt).toLocaleString()}
                    </Text>
                  </View>
                ))}
              </>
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
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: 110,
  },

  // ── Profile hero ─────────────────────────────────────────────────────────
  profileHero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  profileHeroText: {
    flex: 1,
  },
  profileName: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 6,
  },
  rolePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: theme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    alignSelf: 'flex-start',
  },
  roleText: {
    color: theme.colors.chipText,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },

  // ── Form card ─────────────────────────────────────────────────────────────
  formCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },

  // ── Location chips ────────────────────────────────────────────────────────
  locationGrid: {
    gap: 8,
    marginBottom: theme.spacing.md,
  },
  locationChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
  },
  locationChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#EEF3FB',
  },
  locationName: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  locationNameActive: {
    color: theme.colors.primary,
  },
  locationZone: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 1,
  },
  locationZoneActive: {
    color: theme.colors.primary,
  },

  // ── Toggle row ────────────────────────────────────────────────────────────
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  toggleContent: {
    flex: 1,
  },
  toggleTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  toggleBody: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },

  // ── Verification card ─────────────────────────────────────────────────────
  verificationCard: {
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  verificationHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  verificationTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  verificationMeta: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 4,
    lineHeight: 18,
  },

  // ── Upload notice ─────────────────────────────────────────────────────────
  uploadNotice: {
    marginBottom: theme.spacing.sm,
    color: theme.colors.warning,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },

  // ── Action buttons ────────────────────────────────────────────────────────
  btnGap: {
    height: 10,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    marginTop: theme.spacing.md,
  },
  legalLink: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  legalDot: {
    color: theme.colors.border,
    fontSize: 13,
  },

  // ── Support card ──────────────────────────────────────────────────────────
  supportCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.lg,
    paddingBottom: theme.spacing.lg,
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },
  supportHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingTop: theme.spacing.lg,
    paddingBottom: 4,
  },
  supportTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 17,
    fontWeight: '800',
  },
  supportSubtitle: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },

  // ── Chips (support category/severity) ────────────────────────────────────
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: theme.spacing.sm,
  },
  chip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  chipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#EEF3FB',
  },
  chipText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  chipTextActive: {
    color: theme.colors.primary,
  },

  // ── Report cards ──────────────────────────────────────────────────────────
  reportCard: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
    backgroundColor: theme.colors.background,
  },
  reportCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
    marginBottom: 4,
  },
  reportTitle: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  reportPill: {
    backgroundColor: theme.colors.chip,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  reportPillText: {
    color: theme.colors.chipText,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
  },
  reportMeta: {
    marginTop: 2,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 17,
  },
});
