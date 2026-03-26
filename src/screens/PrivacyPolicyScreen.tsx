import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { appFonts, theme } from '../constants/theme';
import { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'PrivacyPolicy'>;

export default function PrivacyPolicyScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Privacy Policy</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lastUpdated}>Last updated: March 2026</Text>

        <Text style={styles.section}>1. Who We Are</Text>
        <Text style={styles.body}>
          Bedriva ("we", "our", or "the app") is a designated-driver platform that connects
          customers in Kenya with vetted drivers who operate the customer's own vehicle.
          We are incorporated in Kenya and operate in accordance with the Kenya Data Protection
          Act (2019).
        </Text>

        <Text style={styles.section}>2. Data We Collect</Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>Account data:</Text> Full name, national ID number, phone
          number, email address, and a 4-digit PIN (stored as a one-way hash).{'\n\n'}
          <Text style={styles.bold}>Vehicle data (customers):</Text> Make/model and number plate
          of the vehicle being driven.{'\n\n'}
          <Text style={styles.bold}>Driver credentials:</Text> Driving licence number, years of
          experience, and professional profile photo.{'\n\n'}
          <Text style={styles.bold}>Location data:</Text> GPS coordinates during an active trip or
          while a driver is marked as available. Background location is only collected by drivers
          who explicitly opt in during registration.{'\n\n'}
          <Text style={styles.bold}>Payment data:</Text> M-Pesa phone number used for a
          transaction. We do not store full card or mobile-money credentials.{'\n\n'}
          <Text style={styles.bold}>Usage data:</Text> Screen interactions and error logs used
          to improve reliability. No data is shared with third-party analytics providers.
        </Text>

        <Text style={styles.section}>3. How We Use Your Data</Text>
        <Text style={styles.body}>
          • Match customers with available verified drivers.{'\n'}
          • Display live driver location on the customer's map during an active trip.{'\n'}
          • Process and reconcile cash and M-Pesa payments.{'\n'}
          • Send transactional notifications (push, email, SMS) for request, arrival, and
            payment events.{'\n'}
          • Allow administrators to verify driver credentials before they can accept trips.{'\n'}
          • Generate support reports and trip-share records for safety purposes.
        </Text>

        <Text style={styles.section}>4. Data Sharing</Text>
        <Text style={styles.body}>
          We share your data only with the following service providers, strictly to operate
          the platform:{'\n\n'}
          • <Text style={styles.bold}>Cloudinary</Text> — secure image storage for profile and
            vehicle photos.{'\n'}
          • <Text style={styles.bold}>Safaricom M-Pesa</Text> — payment processing via the
            Daraja API.{'\n'}
          • <Text style={styles.bold}>Resend / Twilio</Text> — transactional email and SMS
            delivery.{'\n'}
          • <Text style={styles.bold}>Expo</Text> — push notification delivery.{'\n\n'}
          We do not sell, rent, or trade your personal information to any third party.
        </Text>

        <Text style={styles.section}>5. Location Data</Text>
        <Text style={styles.body}>
          Foreground location is used during an active trip to show your route on the map.
          Background location is only used by drivers who enable the feature during registration,
          so that customers can track their ETA before arrival. You can disable background
          location at any time from your Profile settings.{'\n\n'}
          Location data is not retained after a trip is closed.
        </Text>

        <Text style={styles.section}>6. Data Retention</Text>
        <Text style={styles.body}>
          Trip records, payment receipts, and support reports are retained for 12 months to
          comply with financial record-keeping obligations. Account data is deleted within
          30 days of an account deletion request. Active session tokens expire after 30 days
          of inactivity.
        </Text>

        <Text style={styles.section}>7. Your Rights</Text>
        <Text style={styles.body}>
          Under the Kenya Data Protection Act you have the right to:{'\n\n'}
          • Access the personal data we hold about you.{'\n'}
          • Request correction of inaccurate data.{'\n'}
          • Request deletion of your account and associated data.{'\n'}
          • Withdraw consent for background location at any time.{'\n\n'}
          To exercise any of these rights, contact us at privacy@bedriva.co.ke.
        </Text>

        <Text style={styles.section}>8. Security</Text>
        <Text style={styles.body}>
          PINs are stored using bcrypt hashing. All API traffic is served over HTTPS.
          JWT session tokens are stored in device secure storage and expire automatically.
          Images are stored on Cloudinary with restricted access.
        </Text>

        <Text style={styles.section}>9. Children</Text>
        <Text style={styles.body}>
          Bedriva is intended for users aged 18 and above. We do not knowingly collect data
          from minors. If you believe a minor has created an account, contact us immediately.
        </Text>

        <Text style={styles.section}>10. Changes to This Policy</Text>
        <Text style={styles.body}>
          We may update this policy as the platform evolves. Significant changes will be
          communicated via in-app notification. Continued use of the app after changes
          constitutes acceptance of the revised policy.
        </Text>

        <Text style={styles.section}>11. Contact</Text>
        <Text style={styles.body}>
          Bedriva{'\n'}
          privacy@bedriva.co.ke{'\n'}
          Nairobi, Kenya
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
  },
  backButton: {
    minWidth: 48,
  },
  backText: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '600',
  },
  headerTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 17,
    fontWeight: '700',
  },
  content: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
  },
  lastUpdated: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    marginBottom: theme.spacing.xl,
  },
  section: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 16,
    fontWeight: '700',
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.sm,
  },
  body: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 22,
  },
  bold: {
    color: theme.colors.text,
    fontWeight: '600',
  },
});
