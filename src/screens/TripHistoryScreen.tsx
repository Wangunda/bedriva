import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import StatePanel from '../components/StatePanel';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import {
  formatDateTime,
  formatDistance,
  formatDriverVerificationStatus,
  formatKes,
  formatPaymentMethod,
  formatPaymentStatus,
  formatPayoutStatus,
  formatRating,
  formatRideStatus,
  formatSupportSeverity,
} from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'TripHistory'>;

export default function TripHistoryScreen({ navigation }: Props) {
  const {
    session,
    requests,
    getDriverById,
    getPaymentByRequestId,
    getPayoutByRequestId,
    getReviewByRequestId,
    getSupportReportsByRequestId,
    getTripSharesByRequestId,
    currentCustomer,
  } = useAppContext();

  const relevantRequests = requests
    .filter((request) =>
      session?.role === 'customer'
        ? request.customerId === currentCustomer?.id
        : request.driverId === session?.userId
    )
    .sort((left, right) => right.createdAt.localeCompare(left.createdAt));

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          <Text style={styles.eyebrow}>Trip Ledger</Text>
          <Text style={styles.title}>
            {session?.role === 'customer' ? 'Customer trip history' : 'Driver assignment history'}
          </Text>
          <Text style={styles.subtitle}>
            Review route, quote, receipt, payment verification, and payout state for every request.
          </Text>
        </View>

        {relevantRequests.length === 0 ? (
          <View style={styles.emptyCard}>
            <StatePanel
              title="No trips recorded yet"
              description="Once you create or receive assignments they will appear here."
              actionLabel="Back to Dashboard"
              onAction={() => navigation.goBack()}
            />
          </View>
        ) : (
          relevantRequests.map((request) => {
            const driver = getDriverById(request.driverId);
            const payment = getPaymentByRequestId(request.id);
            const payout = getPayoutByRequestId(request.id);
            const review = getReviewByRequestId(request.id);
            const shares = getTripSharesByRequestId(request.id);
            const reports = getSupportReportsByRequestId(request.id);

            return (
              <View key={request.id} style={styles.tripCard}>
                <Text style={styles.routeText}>
                  {request.pickup.name} to {request.destination.name}
                </Text>
                <Text style={styles.metaText}>
                  Driver: {driver?.fullName ?? 'Assigned driver'}
                </Text>
                {driver ? (
                  <Text style={styles.metaText}>
                    Driver trust: {formatDriverVerificationStatus(driver.verificationStatus)} •{' '}
                    {formatRating(driver.averageRating, driver.reviewCount)}
                  </Text>
                ) : null}
                <Text style={styles.metaText}>
                  Quote: {formatKes(request.quotedAmountKes)} • {formatDistance(request.quotedDistanceKm)}
                </Text>
                <Text style={styles.metaText}>
                  Payment: {formatPaymentMethod(request.paymentMethod)} • Status:{' '}
                  {formatRideStatus(request.status)}
                </Text>
                {payment ? (
                  <>
                    <Text style={styles.metaText}>
                      Payment state: {formatPaymentStatus(payment.status)} • Provider:{' '}
                      {payment.provider === 'simulated-mpesa'
                        ? 'Simulated M-Pesa'
                        : formatPaymentMethod(payment.method)}
                    </Text>
                    {payment.paidPhone ? (
                      <Text style={styles.metaText}>Paying phone: {payment.paidPhone}</Text>
                    ) : null}
                    {payment.initiatedAt ? (
                      <Text style={styles.metaText}>
                        Prompt initiated: {formatDateTime(payment.initiatedAt)}
                      </Text>
                    ) : null}
                    {payment.confirmedAt ? (
                      <Text style={styles.metaText}>
                        Payment confirmed: {formatDateTime(payment.confirmedAt)}
                      </Text>
                    ) : null}
                    {payment.verifiedAt ? (
                      <Text style={styles.metaText}>
                        Verified: {formatDateTime(payment.verifiedAt)}
                      </Text>
                    ) : null}
                    {payment.receiptNumber ? (
                      <Text style={styles.metaText}>Receipt: {payment.receiptNumber}</Text>
                    ) : null}
                    {payment.verificationReference ? (
                      <Text style={styles.metaText}>
                        Verification reference: {payment.verificationReference}
                      </Text>
                    ) : null}
                    {payment.failureReason ? (
                      <Text style={styles.metaText}>Payment note: {payment.failureReason}</Text>
                    ) : null}
                  </>
                ) : null}
                {payout ? (
                  <>
                    <Text style={styles.metaText}>
                      Payout: {formatPayoutStatus(payout.status)} • Driver amount:{' '}
                      {formatKes(payout.driverAmountKes)}
                    </Text>
                    <Text style={styles.metaText}>Payout reference: {payout.reference}</Text>
                    {payout.paidAt ? (
                      <Text style={styles.metaText}>
                        Payout settled: {formatDateTime(payout.paidAt)}
                      </Text>
                    ) : null}
                  </>
                ) : null}
                {shares.length ? (
                  <Text style={styles.metaText}>
                    Shared with {shares.length} contact{shares.length === 1 ? '' : 's'} during the trip.
                  </Text>
                ) : null}
                {review ? (
                  <Text style={styles.metaText}>
                    Review: {review.rating.toFixed(1)} / 5{review.review ? ` • ${review.review}` : ''}
                  </Text>
                ) : null}
                {reports.length ? (
                  <Text style={styles.metaText}>
                    Support: {reports.length} case{reports.length === 1 ? '' : 's'} • Latest priority{' '}
                    {formatSupportSeverity(reports[0].severity)}
                  </Text>
                ) : null}
                <Text style={styles.metaText}>Requested: {formatDateTime(request.createdAt)}</Text>
                {request.acceptedAt ? (
                  <Text style={styles.metaText}>Accepted: {formatDateTime(request.acceptedAt)}</Text>
                ) : null}
                {request.arrivedAt ? (
                  <Text style={styles.metaText}>Arrived: {formatDateTime(request.arrivedAt)}</Text>
                ) : null}
                {request.startedAt ? (
                  <Text style={styles.metaText}>Started: {formatDateTime(request.startedAt)}</Text>
                ) : null}
                {request.completedAt ? (
                  <Text style={styles.metaText}>Completed: {formatDateTime(request.completedAt)}</Text>
                ) : null}
                {request.rejectedAt ? (
                  <Text style={styles.metaText}>Rejected: {formatDateTime(request.rejectedAt)}</Text>
                ) : null}
                {request.cancelledAt ? (
                  <Text style={styles.metaText}>Cancelled: {formatDateTime(request.cancelledAt)}</Text>
                ) : null}
                {request.responseNote ? (
                  <Text style={styles.metaText}>Driver note: {request.responseNote}</Text>
                ) : null}
                {request.cancellationReason ? (
                  <Text style={styles.metaText}>
                    Cancellation reason: {request.cancellationReason}
                  </Text>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  content: {
    padding: theme.spacing.xl,
    paddingBottom: theme.spacing.xxl,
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
  tripCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  routeText: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 20,
    fontWeight: '700',
  },
  metaText: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  emptyCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
});
