import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { appFonts, theme } from '../constants/theme';
import { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Terms'>;

export default function TermsScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backButton}>
          <Text style={styles.backText}>Back</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Terms of Service</Text>
        <View style={styles.backButton} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.lastUpdated}>Last updated: March 2026</Text>

        <Text style={styles.section}>1. Acceptance</Text>
        <Text style={styles.body}>
          By creating an account or using the Bedriva app, you agree to these Terms of Service.
          If you do not agree, do not use the platform. These terms are governed by the laws
          of Kenya.
        </Text>

        <Text style={styles.section}>2. The Service</Text>
        <Text style={styles.body}>
          Bedriva is a designated-driver platform. Customers use the app to request a verified
          driver to operate the customer's own vehicle from one location to another. Bedriva
          acts as an intermediary and does not employ drivers or own vehicles.
        </Text>

        <Text style={styles.section}>3. Eligibility</Text>
        <Text style={styles.body}>
          You must be at least 18 years old to use Bedriva. By registering, you confirm that
          the information you provide — including your national ID, phone number, and vehicle
          details — is accurate and belongs to you.{'\n\n'}
          Drivers must hold a valid Kenyan driving licence and must pass our verification
          review before being permitted to accept trips.
        </Text>

        <Text style={styles.section}>4. Account Security</Text>
        <Text style={styles.body}>
          You are responsible for keeping your PIN confidential. Do not share your PIN with
          anyone. Bedriva will never ask you for your PIN by phone, SMS, or email.{'\n\n'}
          You must notify us immediately at support@bedriva.co.ke if you suspect unauthorised
          access to your account.
        </Text>

        <Text style={styles.section}>5. Bookings and Cancellations</Text>
        <Text style={styles.body}>
          A trip request is confirmed once a driver accepts it. Customers may cancel a request
          before a driver accepts without penalty. Cancellations after acceptance may result
          in a cancellation fee at the driver's discretion.{'\n\n'}
          Drivers who repeatedly reject or cancel accepted requests may have their accounts
          suspended pending review.
        </Text>

        <Text style={styles.section}>6. Payments</Text>
        <Text style={styles.body}>
          <Text style={styles.bold}>Cash payments</Text> are settled directly between the
          customer and driver at trip completion. Bedriva is not a party to the cash exchange.{'\n\n'}
          <Text style={styles.bold}>M-Pesa payments</Text> are processed via Safaricom's Daraja
          API. Payment is triggered by the customer and confirmed by an STK Push to their
          registered M-Pesa line. All M-Pesa transactions are subject to Safaricom's terms.{'\n\n'}
          The fare quoted at the time of booking is the amount due. Additional charges (tolls,
          parking, waiting time) must be agreed between customer and driver before the trip
          begins.
        </Text>

        <Text style={styles.section}>7. Driver Payouts</Text>
        <Text style={styles.body}>
          Bedriva retains a platform service fee from confirmed M-Pesa payments. Driver payouts
          for the net amount are processed within 2 business days of trip completion. Payout
          status is visible in the driver's dashboard.
        </Text>

        <Text style={styles.section}>8. Conduct</Text>
        <Text style={styles.body}>
          Both customers and drivers must treat each other with respect. The following are
          grounds for immediate account suspension:{'\n\n'}
          • Providing false identity or vehicle information.{'\n'}
          • Threatening, harassing, or assaulting the other party.{'\n'}
          • Driving under the influence of alcohol or drugs.{'\n'}
          • Fraudulent payment disputes or chargebacks.{'\n'}
          • Misusing the support or report system.
        </Text>

        <Text style={styles.section}>9. Safety</Text>
        <Text style={styles.body}>
          Customers are encouraged to add an emergency contact in their profile and use the
          trip-sharing feature to keep someone informed of their journey. In an emergency,
          always call 999 or the Kenya Police emergency line 0800 722 203.{'\n\n'}
          Bedriva provides a support report mechanism for safety, conduct, and payment
          incidents. All reports are reviewed by our admin team within 48 hours.
        </Text>

        <Text style={styles.section}>10. Liability</Text>
        <Text style={styles.body}>
          Bedriva provides a platform to connect customers and drivers. We are not liable for
          any accident, loss, injury, or damage arising from a trip. Customers use the service
          at their own risk and should ensure their vehicle is adequately insured.{'\n\n'}
          Our maximum liability to you for any claim is limited to the fare amount paid for
          the trip in question.
        </Text>

        <Text style={styles.section}>11. Intellectual Property</Text>
        <Text style={styles.body}>
          The Bedriva name, logo, and app design are the property of Bedriva. You may not
          copy, modify, or distribute any part of the platform without our written permission.
        </Text>

        <Text style={styles.section}>12. Changes to These Terms</Text>
        <Text style={styles.body}>
          We may update these terms from time to time. We will notify you via the app at
          least 14 days before material changes take effect. Continued use after that date
          constitutes acceptance of the revised terms.
        </Text>

        <Text style={styles.section}>13. Contact</Text>
        <Text style={styles.body}>
          Bedriva{'\n'}
          support@bedriva.co.ke{'\n'}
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
