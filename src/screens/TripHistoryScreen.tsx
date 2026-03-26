import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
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
} from '../utils/formatters';
import { RideStatus } from '../types';

type Props = NativeStackScreenProps<RootStackParamList, 'TripHistory'>;

function getStatusColor(status: RideStatus): string {
  if (status === 'completed') return theme.colors.success;
  if (status === 'cancelled' || status === 'rejected') return theme.colors.danger;
  if (status === 'inProgress' || status === 'arrived') return theme.colors.accent;
  return theme.colors.primary;
}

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
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Header ──────────────────────────────────────────────────── */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageEyebrow}>
            {session?.role === 'customer' ? 'My Rides' : 'Assignments'}
          </Text>
          <Text style={styles.pageTitle}>Trip History</Text>
          <Text style={styles.pageSubtitle}>
            {relevantRequests.length > 0
              ? `${relevantRequests.length} trip${relevantRequests.length !== 1 ? 's' : ''} recorded`
              : 'No trips recorded yet'}
          </Text>
        </View>

        {/* ── Nav shortcuts ───────────────────────────────────────────── */}
        <View style={styles.shortcutRow}>
          <Pressable
            style={styles.shortcut}
            onPress={() => navigation.navigate('Alerts')}
          >
            <Ionicons name="notifications-outline" size={15} color={theme.colors.primary} />
            <Text style={styles.shortcutText}>Alerts</Text>
            <Ionicons name="chevron-forward" size={13} color={theme.colors.border} />
          </Pressable>
          <View style={styles.shortcutDivider} />
          <Pressable
            style={styles.shortcut}
            onPress={() => navigation.navigate('Profile')}
          >
            <Ionicons name="person-outline" size={15} color={theme.colors.primary} />
            <Text style={styles.shortcutText}>Profile</Text>
            <Ionicons name="chevron-forward" size={13} color={theme.colors.border} />
          </Pressable>
        </View>

        {/* ── Empty state ─────────────────────────────────────────────── */}
        {relevantRequests.length === 0 ? (
          <View style={styles.emptyWrap}>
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
            const statusColor = getStatusColor(request.status);

            return (
              <View key={request.id} style={styles.tripCard}>

                {/* ── Top row: status + amount ──────────────────────── */}
                <View style={styles.tripTopRow}>
                  <View style={[styles.statusPill, { backgroundColor: statusColor + '18' }]}>
                    <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                    <Text style={[styles.statusText, { color: statusColor }]}>
                      {formatRideStatus(request.status)}
                    </Text>
                  </View>
                  <Text style={styles.amountText}>
                    {formatKes(request.quotedAmountKes)}
                  </Text>
                </View>

                {/* ── Route ────────────────────────────────────────── */}
                <View style={styles.routeContainer}>
                  <View style={styles.routeTrack}>
                    <View style={styles.routeOriginDot} />
                    <View style={styles.routeTrackLine} />
                    <View style={styles.routeDestDot} />
                  </View>
                  <View style={styles.routeLabels}>
                    <Text style={styles.routeStop} numberOfLines={1}>
                      {request.pickup.name}
                    </Text>
                    <Text style={styles.routeStop} numberOfLines={1}>
                      {request.destination.name}
                    </Text>
                  </View>
                </View>

                {/* ── Meta row ─────────────────────────────────────── */}
                <View style={styles.metaRow}>
                  {driver ? (
                    <View style={styles.metaItem}>
                      <Ionicons name="person-outline" size={12} color={theme.colors.textMuted} />
                      <Text style={styles.metaText} numberOfLines={1}>
                        {driver.fullName}
                        {driver.verificationStatus === 'verified' ? ' ✓' : ''}
                      </Text>
                    </View>
                  ) : null}
                  <View style={styles.metaItem}>
                    <Ionicons name="resize-outline" size={12} color={theme.colors.textMuted} />
                    <Text style={styles.metaText}>{formatDistance(request.quotedDistanceKm)}</Text>
                  </View>
                  <View style={styles.metaItem}>
                    <Ionicons name="calendar-outline" size={12} color={theme.colors.textMuted} />
                    <Text style={styles.metaText}>{formatDateTime(request.createdAt)}</Text>
                  </View>
                </View>

                {/* ── Payment pill ─────────────────────────────────── */}
                {payment ? (
                  <View style={styles.infoStrip}>
                    <View style={styles.infoStripItem}>
                      <Text style={styles.infoStripLabel}>Payment</Text>
                      <Text style={styles.infoStripValue}>
                        {formatPaymentMethod(payment.method)}
                      </Text>
                    </View>
                    <View style={styles.infoStripDivider} />
                    <View style={styles.infoStripItem}>
                      <Text style={styles.infoStripLabel}>Status</Text>
                      <Text style={styles.infoStripValue}>
                        {formatPaymentStatus(payment.status)}
                      </Text>
                    </View>
                    {payment.receiptNumber ? (
                      <>
                        <View style={styles.infoStripDivider} />
                        <View style={styles.infoStripItem}>
                          <Text style={styles.infoStripLabel}>Receipt</Text>
                          <Text style={styles.infoStripValue} numberOfLines={1}>
                            {payment.receiptNumber}
                          </Text>
                        </View>
                      </>
                    ) : null}
                  </View>
                ) : null}

                {/* ── Payout pill ──────────────────────────────────── */}
                {payout ? (
                  <View style={[styles.infoStrip, { marginTop: 6 }]}>
                    <View style={styles.infoStripItem}>
                      <Text style={styles.infoStripLabel}>Payout</Text>
                      <Text style={styles.infoStripValue}>
                        {formatPayoutStatus(payout.status)}
                      </Text>
                    </View>
                    <View style={styles.infoStripDivider} />
                    <View style={styles.infoStripItem}>
                      <Text style={styles.infoStripLabel}>Amount</Text>
                      <Text style={styles.infoStripValue}>
                        {formatKes(payout.driverAmountKes)}
                      </Text>
                    </View>
                  </View>
                ) : null}

                {/* ── Footer chips ─────────────────────────────────── */}
                {(review || shares.length > 0 || reports.length > 0) ? (
                  <View style={styles.chipRow}>
                    {review ? (
                      <View style={styles.miniChip}>
                        <Ionicons name="star" size={11} color="#D97706" />
                        <Text style={styles.miniChipText}>
                          {review.rating.toFixed(1)}
                        </Text>
                      </View>
                    ) : null}
                    {shares.length > 0 ? (
                      <View style={styles.miniChip}>
                        <Ionicons name="share-outline" size={11} color={theme.colors.accent} />
                        <Text style={styles.miniChipText}>
                          {shares.length} shared
                        </Text>
                      </View>
                    ) : null}
                    {reports.length > 0 ? (
                      <View style={[styles.miniChip, styles.miniChipWarn]}>
                        <Ionicons name="flag-outline" size={11} color={theme.colors.warning} />
                        <Text style={[styles.miniChipText, { color: theme.colors.warning }]}>
                          {reports.length} report{reports.length !== 1 ? 's' : ''}
                        </Text>
                      </View>
                    ) : null}
                    {driver?.averageRating ? (
                      <View style={styles.miniChip}>
                        <Ionicons name="person-circle-outline" size={11} color={theme.colors.textMuted} />
                        <Text style={styles.miniChipText}>
                          {formatRating(driver.averageRating, driver.reviewCount)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}

                {/* ── Driver notes / cancellation ──────────────────── */}
                {request.responseNote ? (
                  <Text style={styles.noteText}>Driver: {request.responseNote}</Text>
                ) : null}
                {request.cancellationReason ? (
                  <Text style={styles.noteText}>Cancelled: {request.cancellationReason}</Text>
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
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: 100,
  },

  // ── Page header ──────────────────────────────────────────────────────────
  pageHeader: {
    marginBottom: theme.spacing.lg,
  },
  pageEyebrow: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1,
    textTransform: 'uppercase',
    marginBottom: 4,
  },
  pageTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
  },
  pageSubtitle: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    marginTop: 4,
  },

  // ── Shortcut row ─────────────────────────────────────────────────────────
  shortcutRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.xl,
    overflow: 'hidden',
  },
  shortcut: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 12,
    gap: 6,
  },
  shortcutDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 10,
  },
  shortcutText: {
    flex: 1,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '600',
  },

  // ── Empty ────────────────────────────────────────────────────────────────
  emptyWrap: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
  },

  // ── Trip card ────────────────────────────────────────────────────────────
  tripCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },

  // Status + amount
  tripTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.md,
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  amountText: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '800',
  },

  // Route
  routeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: theme.spacing.md,
  },
  routeTrack: {
    alignItems: 'center',
    paddingTop: 4,
    width: 14,
  },
  routeOriginDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.primary,
  },
  routeTrackLine: {
    width: 1.5,
    flex: 1,
    minHeight: 18,
    backgroundColor: theme.colors.border,
    marginVertical: 3,
  },
  routeDestDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: theme.colors.text,
  },
  routeLabels: {
    flex: 1,
    justifyContent: 'space-between',
    gap: 14,
  },
  routeStop: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 20,
  },

  // Meta row
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 10,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  metaText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },

  // Info strip (payment / payout)
  infoStrip: {
    flexDirection: 'row',
    backgroundColor: theme.colors.background,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
  },
  infoStripItem: {
    flex: 1,
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  infoStripDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
    marginVertical: 6,
  },
  infoStripLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 3,
  },
  infoStripValue: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },

  // Footer chips
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  miniChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: theme.colors.background,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  miniChipWarn: {
    backgroundColor: '#FFF4E5',
    borderColor: '#FDE68A',
  },
  miniChipText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
  },

  // Notes
  noteText: {
    marginTop: 8,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
    fontStyle: 'italic',
  },
});
