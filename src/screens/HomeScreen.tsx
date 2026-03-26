import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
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
import DriverCard from '../components/DriverCard';
import StatePanel from '../components/StatePanel';
import { getLocationByKey } from '../constants/locations';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import {
  formatDateTime,
  formatDriverVerificationStatus,
  formatKes,
  formatPaymentMethod,
  formatPaymentStatus,
  formatPayoutStatus,
  formatRating,
  formatRelativeTime,
  formatRideStatus,
} from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

export default function HomeScreen({ navigation }: Props) {
  const {
    session,
    currentCustomer,
    currentDriver,
    drivers,
    requests,
    payments,
    payouts,
    reviews,
    tripShares,
    supportReports,
    alerts,
    activeRequest,
    toggleDriverAvailability,
    refreshState,
    logout,
    getDriverById,
    getPaymentByRequestId,
    getPayoutByRequestId,
  } = useAppContext();

  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshState();
    } catch {
      // ignore — background refresh failure should not alert the user
    } finally {
      setRefreshing(false);
    }
  }

  const relevantAlerts = alerts.filter((alert) => alert.recipientId === session?.userId);
  const availableDrivers = drivers.filter(
    (driver) => driver.available && driver.verificationStatus === 'verified'
  );
  const driverTrips = requests.filter((request) => request.driverId === currentDriver?.id);
  const customerTripShares = tripShares.filter((share) => share.customerId === currentCustomer?.id);
  const customerSupportReports = supportReports.filter(
    (report) => report.reporterId === currentCustomer?.id
  );
  const driverSupportReports = supportReports.filter(
    (report) => report.requestId && driverTrips.some((request) => request.id === report.requestId)
  );
  const driverReviews = reviews.filter((review) => review.driverId === currentDriver?.id);
  const pendingDriverTrips = driverTrips.filter((request) => request.status === 'pending');
  const completedDriverTrips = driverTrips.filter((request) => request.status === 'completed');
  const closedDriverTrips = driverTrips.filter(
    (request) =>
      request.status === 'completed' ||
      request.status === 'cancelled' ||
      request.status === 'rejected'
  );
  const cancelledDriverTrips = driverTrips.filter(
    (request) => request.status === 'cancelled' || request.status === 'rejected'
  );
  const confirmedDriverPayments = payments.filter(
    (payment) =>
      payment.status === 'confirmed' &&
      driverTrips.some((request) => request.id === payment.requestId)
  );
  const totalDriverPaymentVolume = confirmedDriverPayments.reduce(
    (sum, payment) => sum + payment.amountKes,
    0
  );
  const driverPayouts = payouts.filter((payout) => payout.driverId === currentDriver?.id);
  const settledDriverPayouts = driverPayouts.filter((payout) => payout.status === 'paid');
  const pendingDriverPayouts = driverPayouts.filter(
    (payout) => payout.status === 'pending' || payout.status === 'processing'
  );
  const settledDriverEarnings = settledDriverPayouts.reduce(
    (sum, payout) => sum + payout.driverAmountKes,
    0
  );
  const pendingDriverEarnings = pendingDriverPayouts.reduce(
    (sum, payout) => sum + payout.driverAmountKes,
    0
  );
  const averageDriverPayout = completedDriverTrips.length
    ? settledDriverEarnings / completedDriverTrips.length
    : 0;
  const completionRate = closedDriverTrips.length
    ? Math.round((completedDriverTrips.length / closedDriverTrips.length) * 100)
    : 0;

  async function handleAvailabilityToggle(value: boolean) {
    try {
      await toggleDriverAvailability(value);
    } catch (error) {
      Alert.alert(
        'Availability could not be updated',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  }

  async function handleLogout() {
    await logout();
  }

  const currentAssignedDriver = activeRequest ? getDriverById(activeRequest.driverId) : undefined;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
        }
      >
        {session?.role === 'customer' && currentCustomer ? (
          <>
            <View style={styles.hero}>
              <View style={styles.heroHeader}>
                <View>
                  <Text style={styles.eyebrow}>Customer Dashboard</Text>
                  <Text style={styles.heroTitle}>{currentCustomer.fullName}</Text>
                  <Text style={styles.heroSubtitle}>
                    {currentCustomer.vehicle.makeModel} • {currentCustomer.vehicle.plateNumber}
                  </Text>
                  <Text style={styles.heroSubtitle}>
                    Emergency contact:{' '}
                    {currentCustomer.emergencyContact
                      ? currentCustomer.emergencyContact.name
                      : 'Not set yet'}
                  </Text>
                </View>
                <AvatarBadge
                  fullName={currentCustomer.fullName}
                  imageUri={currentCustomer.profileImageUri}
                />
              </View>

              <View style={styles.metricRow}>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{availableDrivers.length}</Text>
                  <Text style={styles.metricLabel}>Available drivers</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{relevantAlerts.length}</Text>
                  <Text style={styles.metricLabel}>Notifications</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{customerTripShares.length}</Text>
                  <Text style={styles.metricLabel}>Shared trips</Text>
                </View>
              </View>

              <View style={styles.actionRow}>
                <Button
                  title={activeRequest ? 'View Active Trip' : 'Request a Driver'}
                  onPress={() =>
                    activeRequest
                      ? navigation.navigate('DriverMatch', { requestId: activeRequest.id })
                      : navigation.navigate('RequestDriver')
                  }
                />
              </View>

              <View style={styles.quickRow}>
                <Pressable
                  style={styles.quickLink}
                  onPress={() => navigation.navigate('Profile')}
                >
                  <Text style={styles.quickTitle}>Profile & Settings</Text>
                  <Text style={styles.quickText}>
                    Edit car, avatar, emergency contact, and account details.
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.quickLink}
                  onPress={() => navigation.navigate('Alerts')}
                >
                  <Text style={styles.quickTitle}>Notifications</Text>
                  <Text style={styles.quickText}>Review request, payment, push, and SMS updates.</Text>
                </Pressable>
              </View>
            </View>

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Safety overview</Text>
              <Text style={styles.sectionMeta}>
                Emergency contact:{' '}
                {currentCustomer.emergencyContact
                  ? `${currentCustomer.emergencyContact.name} • ${currentCustomer.emergencyContact.phone}`
                  : 'Add one in Profile to enable faster trip sharing.'}
              </Text>
              <Text style={styles.sectionMeta}>
                Shared trips: {customerTripShares.length} • Support cases: {customerSupportReports.length}
              </Text>
            </View>

            {activeRequest ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Active driver request</Text>
                <Text style={styles.sectionBody}>
                  {activeRequest.pickup.name} to {activeRequest.destination.name}
                </Text>
                <Text style={styles.sectionMeta}>
                  Driver: {currentAssignedDriver?.fullName ?? 'Assigned'} • Status:{' '}
                  {formatRideStatus(activeRequest.status)} • Payment:{' '}
                  {formatPaymentMethod(activeRequest.paymentMethod)}
                </Text>
                <Text style={styles.sectionMeta}>
                  Quote: {formatKes(activeRequest.quotedAmountKes)} • Created:{' '}
                  {formatDateTime(activeRequest.createdAt)}
                </Text>
                {getPaymentByRequestId(activeRequest.id) ? (
                  <Text style={styles.sectionMeta}>
                    Payment state:{' '}
                    {formatPaymentStatus(getPaymentByRequestId(activeRequest.id)!.status)}
                  </Text>
                ) : null}
                {activeRequest.arrivedAt ? (
                  <Text style={styles.sectionMeta}>
                    Driver arrived: {formatDateTime(activeRequest.arrivedAt)}
                  </Text>
                ) : null}
              <View style={styles.cardSpacer} />
                <Button
                  title="Open Live Tracking"
                  onPress={() => navigation.navigate('DriverMatch', { requestId: activeRequest.id })}
                />
              </View>
            ) : null}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Available drivers</Text>
              <Pressable onPress={() => navigation.navigate('RequestDriver')}>
                <Text style={styles.inlineLink}>Book now</Text>
              </Pressable>
            </View>

            {availableDrivers.length === 0 ? (
              <StatePanel
                title="No drivers are free right now"
                description="Check back shortly or keep your request details ready in the request form."
              />
            ) : (
              availableDrivers.slice(0, 3).map((driver) => (
                <DriverCard
                  key={driver.id}
                  driver={driver}
                  subtitle={
                    driver.currentLocation?.updatedAt
                      ? `Live GPS updated ${formatRelativeTime(
                          driver.currentLocation.updatedAt
                        )}. Base zone: ${getLocationByKey(driver.locationKey)?.name}.`
                      : `Based in ${getLocationByKey(driver.locationKey)?.name}. Tap "Request a Driver" to select this driver and create a trip request.`
                  }
                />
              ))
            )}

            <View style={styles.footerActions}>
              <Button
                title="Trip History"
                variant="secondary"
                onPress={() => navigation.navigate('TripHistory')}
              />
              <View style={styles.smallSpacer} />
              <Button title="Sign Out" variant="ghost" onPress={handleLogout} />
            </View>
          </>
        ) : null}

        {session?.role === 'driver' && currentDriver ? (
          <>
            <View style={styles.hero}>
              <View style={styles.heroHeader}>
                <View>
                  <Text style={styles.eyebrow}>Driver Dashboard</Text>
                  <Text style={styles.heroTitle}>{currentDriver.fullName}</Text>
                  <Text style={styles.heroSubtitle}>
                    {currentDriver.experienceYears} years experience • {formatKes(currentDriver.feePerKm)} / km
                  </Text>
                  <Text style={styles.heroSubtitle}>
                    {formatDriverVerificationStatus(currentDriver.verificationStatus)} •{' '}
                    {formatRating(currentDriver.averageRating, currentDriver.reviewCount)}
                  </Text>
                </View>
                <AvatarBadge
                  fullName={currentDriver.fullName}
                  imageUri={currentDriver.profileImageUri}
                />
              </View>

              <View style={styles.driverAvailabilityRow}>
                <View>
                  <Text style={styles.sectionTitle}>Availability</Text>
                  <Text style={styles.sectionMeta}>
                    {activeRequest
                      ? 'Availability is locked while you have an active assignment.'
                      : 'Toggle whether customers can request you right now.'}
                  </Text>
                </View>
                <Switch
                  value={currentDriver.available}
                  disabled={Boolean(activeRequest)}
                  onValueChange={handleAvailabilityToggle}
                  trackColor={{ false: '#CBD5E1', true: '#BFDBFE' }}
                  thumbColor={currentDriver.available ? theme.colors.primary : '#F8FAFC'}
                />
              </View>

              <View style={styles.metricRow}>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{pendingDriverTrips.length}</Text>
                  <Text style={styles.metricLabel}>Pending approvals</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{completedDriverTrips.length}</Text>
                  <Text style={styles.metricLabel}>Completed jobs</Text>
                </View>
                <View style={styles.metricCard}>
                  <Text style={styles.metricValue}>{formatKes(settledDriverEarnings)}</Text>
                  <Text style={styles.metricLabel}>Settled payouts</Text>
                </View>
              </View>

              <View style={styles.quickRow}>
                <Pressable
                  style={styles.quickLink}
                  onPress={() => navigation.navigate('Profile')}
                >
                  <Text style={styles.quickTitle}>Profile & Pricing</Text>
                  <Text style={styles.quickText}>
                    Update documents, emergency contact, profile image, and KES/km.
                  </Text>
                </Pressable>
                <Pressable
                  style={styles.quickLink}
                  onPress={() => navigation.navigate('Alerts')}
                >
                  <Text style={styles.quickTitle}>Notifications</Text>
                  <Text style={styles.quickText}>Track delivery for request, arrival, and payment updates.</Text>
                </Pressable>
              </View>
            </View>

            {activeRequest ? (
              <View style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Current assignment</Text>
                <Text style={styles.sectionBody}>
                  {activeRequest.pickup.name} to {activeRequest.destination.name}
                </Text>
                <Text style={styles.sectionMeta}>
                  Payment method: {formatPaymentMethod(activeRequest.paymentMethod)} • Quote:{' '}
                  {formatKes(activeRequest.quotedAmountKes)}
                </Text>
                <Text style={styles.sectionMeta}>
                  Status: {formatRideStatus(activeRequest.status)}
                </Text>
                {getPaymentByRequestId(activeRequest.id) ? (
                  <Text style={styles.sectionMeta}>
                    Payment state:{' '}
                    {formatPaymentStatus(getPaymentByRequestId(activeRequest.id)!.status)}
                  </Text>
                ) : null}
                {activeRequest.arrivedAt ? (
                  <Text style={styles.sectionMeta}>
                    Arrival confirmed: {formatDateTime(activeRequest.arrivedAt)}
                  </Text>
                ) : null}
                <View style={styles.cardSpacer} />
                <Button
                  title="Open Live Tracking"
                  onPress={() => navigation.navigate('DriverMatch', { requestId: activeRequest.id })}
                />
              </View>
            ) : (
              <StatePanel
                title="No active assignment"
                description="New customer requests will appear here for acceptance, rejection, or live trip handling."
              />
            )}

            <View style={styles.sectionCard}>
              <Text style={styles.sectionTitle}>Earnings summary</Text>
              <Text style={styles.sectionBody}>{formatKes(settledDriverEarnings)}</Text>
              <Text style={styles.sectionMeta}>
                Settled driver payouts across {completedDriverTrips.length} completed jobs.
              </Text>
              <Text style={styles.sectionMeta}>
                Average payout: {formatKes(averageDriverPayout || 0)}
              </Text>
              <Text style={styles.sectionMeta}>
                Pending settlement: {formatKes(pendingDriverEarnings)} across{' '}
                {pendingDriverPayouts.length} payout records.
              </Text>
              <Text style={styles.sectionMeta}>
                Confirmed payment volume: {formatKes(totalDriverPaymentVolume)}
              </Text>
              <Text style={styles.sectionMeta}>
                Completion rate: {completionRate}% • Cancelled or rejected: {cancelledDriverTrips.length}
              </Text>
              <Text style={styles.sectionMeta}>
                Verification: {formatDriverVerificationStatus(currentDriver.verificationStatus)} • Reviews:{' '}
                {driverReviews.length} • Support cases: {driverSupportReports.length}
              </Text>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Recent assignments</Text>
              <Pressable onPress={() => navigation.navigate('TripHistory')}>
                <Text style={styles.inlineLink}>Open history</Text>
              </Pressable>
            </View>

            {driverTrips.slice(0, 4).map((request) => {
              const payment = getPaymentByRequestId(request.id);
              const payout = getPayoutByRequestId(request.id);

              return (
                <View key={request.id} style={styles.sectionCard}>
                  <Text style={styles.sectionBody}>
                    {request.pickup.name} to {request.destination.name}
                  </Text>
                  <Text style={styles.sectionMeta}>
                    {formatKes(request.quotedAmountKes)} • {formatPaymentMethod(request.paymentMethod)} •{' '}
                    {formatRideStatus(request.status)}
                  </Text>
                  {payment ? (
                    <Text style={styles.sectionMeta}>
                      Payment: {formatPaymentStatus(payment.status)}
                    </Text>
                  ) : null}
                  {payout ? (
                    <Text style={styles.sectionMeta}>
                      Payout: {formatPayoutStatus(payout.status)} • {formatKes(payout.driverAmountKes)}
                    </Text>
                  ) : null}
                  <Text style={styles.sectionMeta}>{formatDateTime(request.createdAt)}</Text>
                  {request.cancellationReason ? (
                    <Text style={styles.sectionMeta}>
                      Reason: {request.cancellationReason}
                    </Text>
                  ) : null}
                  {request.responseNote ? (
                    <Text style={styles.sectionMeta}>Driver note: {request.responseNote}</Text>
                  ) : null}
                </View>
              );
            })}

            <View style={styles.footerActions}>
              <Button
                title="Trip History"
                variant="secondary"
                onPress={() => navigation.navigate('TripHistory')}
              />
              <View style={styles.smallSpacer} />
              <Button title="Sign Out" variant="ghost" onPress={handleLogout} />
            </View>
          </>
        ) : null}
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
  hero: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  eyebrow: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    marginTop: theme.spacing.xs,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
  },
  heroSubtitle: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  metricRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xl,
  },
  metricCard: {
    flex: 1,
    backgroundColor: theme.colors.surfaceMuted,
    borderRadius: theme.radius.md,
    padding: theme.spacing.md,
  },
  metricValue: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 24,
    fontWeight: '800',
  },
  metricLabel: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  actionRow: {
    marginTop: theme.spacing.xl,
  },
  quickRow: {
    marginTop: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  quickLink: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
  },
  quickTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  quickText: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: theme.spacing.xl,
    marginBottom: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  inlineLink: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  sectionCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  sectionBody: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
    lineHeight: 24,
  },
  sectionMeta: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  cardSpacer: {
    height: theme.spacing.md,
  },
  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
  },
  emptyTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  emptyText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  footerActions: {
    marginTop: theme.spacing.lg,
  },
  smallSpacer: {
    height: theme.spacing.sm,
  },
  driverAvailabilityRow: {
    marginTop: theme.spacing.xl,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
});
