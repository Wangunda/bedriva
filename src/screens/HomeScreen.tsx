import React, { useState } from 'react';
import {
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AvatarBadge from '../components/AvatarBadge';
import DriverCard from '../components/DriverCard';
import StatePanel from '../components/StatePanel';
import { getLocationByKey } from '../constants/locations';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import {
  formatKes,
  formatRelativeTime,
  formatRideStatus,
  formatDriverVerificationStatus,
  formatRating,
} from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'Home'>;

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

// ── Nav Row ────────────────────────────────────────────────────────────────
type NavRowProps = {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  sublabel?: string;
  color: string;
  onPress: () => void;
  badge?: string | number;
  disabled?: boolean;
  last?: boolean;
};

function NavRow({ icon, label, sublabel, color, onPress, badge, disabled, last }: NavRowProps) {
  return (
    <>
      <Pressable
        onPress={onPress}
        disabled={disabled}
        style={({ pressed }) => [
          styles.navRow,
          disabled && styles.navRowDisabled,
          pressed && !disabled && styles.navRowPressed,
        ]}
      >
        <View style={[styles.navRowIcon, { backgroundColor: color + '18' }]}>
          <Ionicons name={icon} size={20} color={color} />
          {badge ? (
            <View style={[styles.navRowBadge, { backgroundColor: color }]}>
              <Text style={styles.navRowBadgeText}>{String(badge)}</Text>
            </View>
          ) : null}
        </View>
        <View style={styles.navRowBody}>
          <Text style={styles.navRowLabel}>{label}</Text>
          {sublabel ? <Text style={styles.navRowSublabel}>{sublabel}</Text> : null}
        </View>
        <Ionicons
          name="chevron-forward"
          size={16}
          color={disabled ? theme.colors.border : theme.colors.border}
        />
      </Pressable>
      {!last && <View style={styles.navRowDivider} />}
    </>
  );
}

export default function HomeScreen({ navigation }: Props) {
  const {
    session,
    currentCustomer,
    currentDriver,
    drivers,
    requests,
    payments,
    payouts,
    alerts,
    tripShares,
    supportReports,
    activeRequest,
    toggleDriverAvailability,
    refreshState,
    logout,
    getDriverById,
    getPaymentByRequestId,
  } = useAppContext();

  const [refreshing, setRefreshing] = useState(false);

  async function handleRefresh() {
    setRefreshing(true);
    try {
      await refreshState();
    } catch {
      // silent
    } finally {
      setRefreshing(false);
    }
  }

  async function handleAvailabilityToggle(value: boolean) {
    try {
      await toggleDriverAvailability(value);
    } catch (error) {
      Alert.alert(
        'Could not update availability',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  }

  async function handleLogout() {
    await logout();
  }

  const myAlerts = alerts.filter((a) => a.recipientId === session?.userId);
  const unreadAlerts = myAlerts.filter((a) => a.deliveryStatus !== 'delivered').length;

  // ─── CUSTOMER VARS ─────────────────────────────────────────────────────
  const availableDrivers = drivers.filter(
    (d) => d.available && d.verificationStatus === 'verified'
  );
  const myShares = tripShares.filter((s) => s.customerId === currentCustomer?.id);
  const currentAssignedDriver = activeRequest ? getDriverById(activeRequest.driverId) : undefined;
  const activePayment = activeRequest ? getPaymentByRequestId(activeRequest.id) : undefined;

  // ─── DRIVER VARS ───────────────────────────────────────────────────────
  const driverTrips = requests.filter((r) => r.driverId === currentDriver?.id);
  const pendingTrips = driverTrips.filter((r) => r.status === 'pending');
  const completedTrips = driverTrips.filter((r) => r.status === 'completed');
  const driverPayouts = payouts.filter((p) => p.driverId === currentDriver?.id);
  const settledEarnings = driverPayouts
    .filter((p) => p.status === 'paid')
    .reduce((s, p) => s + p.driverAmountKes, 0);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={handleRefresh}
            tintColor={theme.colors.primary}
          />
        }
      >

        {/* ── CUSTOMER ──────────────────────────────────────────────────── */}
        {session?.role === 'customer' && currentCustomer ? (
          <>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Text style={styles.greeting}>{getGreeting()}</Text>
                <Text style={styles.headerName}>{currentCustomer.fullName.split(' ')[0]}</Text>
              </View>
              <AvatarBadge
                fullName={currentCustomer.fullName}
                imageUri={currentCustomer.profileImageUri}
                size={44}
              />
            </View>

            {/* Active trip banner */}
            {activeRequest ? (
              <Pressable
                style={styles.activeBanner}
                onPress={() =>
                  navigation.navigate('DriverMatch', { requestId: activeRequest.id })
                }
              >
                <View style={styles.activeDot} />
                <View style={styles.activeBannerText}>
                  <Text style={styles.activeBannerTitle}>
                    {formatRideStatus(activeRequest.status)} —{' '}
                    {currentAssignedDriver?.fullName ?? 'Driver assigned'}
                  </Text>
                  <Text style={styles.activeBannerSub}>
                    {activeRequest.pickup.name} → {activeRequest.destination.name}
                    {activePayment ? '  ·  Payment recorded' : ''}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.success} />
              </Pressable>
            ) : null}

            {/* Primary CTA */}
            <Pressable
              style={[styles.primaryCta, activeRequest && styles.primaryCtaActive]}
              onPress={() =>
                activeRequest
                  ? navigation.navigate('DriverMatch', { requestId: activeRequest.id })
                  : navigation.navigate('RequestDriver')
              }
            >
              <View style={styles.primaryCtaContent}>
                <View style={styles.primaryCtaIconWrap}>
                  <Ionicons
                    name={activeRequest ? 'navigate' : 'car-sport'}
                    size={24}
                    color={theme.colors.textInverse}
                  />
                </View>
                <View style={styles.primaryCtaText}>
                  <Text style={styles.primaryCtaTitle}>
                    {activeRequest ? 'Open Live Tracking' : 'Request a Driver'}
                  </Text>
                  <Text style={styles.primaryCtaSub}>
                    {activeRequest
                      ? `${activeRequest.pickup.name} → ${activeRequest.destination.name}`
                      : `${availableDrivers.length} driver${availableDrivers.length !== 1 ? 's' : ''} available now`}
                  </Text>
                </View>
              </View>
              <Ionicons name="arrow-forward" size={18} color="rgba(255,255,255,0.6)" />
            </Pressable>

            {/* Stats strip */}
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{availableDrivers.length}</Text>
                <Text style={styles.statLabel}>Drivers</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{myAlerts.length}</Text>
                <Text style={styles.statLabel}>Alerts</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{myShares.length}</Text>
                <Text style={styles.statLabel}>Shared</Text>
              </View>
            </View>

            {/* ── Nav list ───────────────────────────────────────────────── */}
            <Text style={styles.sectionLabel}>Quick actions</Text>
            <View style={styles.navList}>
              <NavRow
                icon="car-sport"
                label="Book Driver"
                sublabel="Request a driver now"
                color={theme.colors.primary}
                onPress={() => navigation.navigate('RequestDriver')}
              />
              <NavRow
                icon="time"
                label="Trip History"
                sublabel="Review past rides"
                color={theme.colors.accent}
                onPress={() => navigation.navigate('TripHistory')}
              />
              <NavRow
                icon="notifications"
                label="Alerts"
                sublabel={unreadAlerts > 0 ? `${unreadAlerts} new notification${unreadAlerts !== 1 ? 's' : ''}` : 'All caught up'}
                color={theme.colors.warning}
                badge={unreadAlerts > 0 ? unreadAlerts : undefined}
                onPress={() => navigation.navigate('Alerts')}
              />
              <NavRow
                icon="person"
                label="Profile"
                sublabel="Settings & documents"
                color="#7C3AED"
                onPress={() => navigation.navigate('Profile')}
                last
              />
            </View>

            {/* Available drivers */}
            {availableDrivers.length > 0 ? (
              <>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionLabel}>Nearby drivers</Text>
                  <Pressable onPress={() => navigation.navigate('RequestDriver')}>
                    <Text style={styles.sectionLink}>Book →</Text>
                  </Pressable>
                </View>
                {availableDrivers.slice(0, 3).map((driver) => (
                  <DriverCard
                    key={driver.id}
                    driver={driver}
                    compact
                    subtitle={
                      driver.currentLocation?.updatedAt
                        ? `Updated ${formatRelativeTime(driver.currentLocation.updatedAt)}`
                        : getLocationByKey(driver.locationKey)?.name ?? ''
                    }
                  />
                ))}
              </>
            ) : null}

            {/* Sign out */}
            <Pressable style={styles.signOutRow} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={15} color={theme.colors.textMuted} />
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </>
        ) : null}

        {/* ── DRIVER ────────────────────────────────────────────────────── */}
        {session?.role === 'driver' && currentDriver ? (
          <>
            {/* Header */}
            <View style={styles.header}>
              <View style={styles.headerLeft}>
                <Text style={styles.greeting}>{getGreeting()}</Text>
                <Text style={styles.headerName}>{currentDriver.fullName.split(' ')[0]}</Text>
              </View>
              <View style={styles.headerRight}>
                <View style={styles.availabilityRow}>
                  <Text
                    style={[
                      styles.availabilityLabel,
                      currentDriver.available && styles.availabilityLabelOn,
                    ]}
                  >
                    {currentDriver.available ? 'Online' : 'Offline'}
                  </Text>
                  <Switch
                    value={currentDriver.available}
                    disabled={Boolean(activeRequest)}
                    onValueChange={handleAvailabilityToggle}
                    trackColor={{ false: '#CBD5E1', true: '#BFDBFE' }}
                    thumbColor={currentDriver.available ? theme.colors.primary : '#F8FAFC'}
                    style={styles.switch}
                  />
                </View>
                <AvatarBadge
                  fullName={currentDriver.fullName}
                  imageUri={currentDriver.profileImageUri}
                  size={44}
                />
              </View>
            </View>

            {/* Active assignment banner */}
            {activeRequest ? (
              <Pressable
                style={styles.activeBanner}
                onPress={() =>
                  navigation.navigate('DriverMatch', { requestId: activeRequest.id })
                }
              >
                <View style={styles.activeDot} />
                <View style={styles.activeBannerText}>
                  <Text style={styles.activeBannerTitle}>
                    Active — {formatRideStatus(activeRequest.status)}
                  </Text>
                  <Text style={styles.activeBannerSub}>
                    {activeRequest.pickup.name} → {activeRequest.destination.name}
                    {'  ·  '}
                    {formatKes(activeRequest.quotedAmountKes)}
                  </Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={theme.colors.success} />
              </Pressable>
            ) : null}

            {/* Primary CTA */}
            <Pressable
              style={[
                styles.primaryCta,
                activeRequest
                  ? styles.primaryCtaActive
                  : !currentDriver.available
                    ? styles.primaryCtaOffline
                    : null,
              ]}
              onPress={() =>
                activeRequest
                  ? navigation.navigate('DriverMatch', { requestId: activeRequest.id })
                  : null
              }
              disabled={!activeRequest}
            >
              <View style={styles.primaryCtaContent}>
                <View style={styles.primaryCtaIconWrap}>
                  <Ionicons
                    name={activeRequest ? 'navigate' : currentDriver.available ? 'radio' : 'moon'}
                    size={24}
                    color={theme.colors.textInverse}
                  />
                </View>
                <View style={styles.primaryCtaText}>
                  <Text style={styles.primaryCtaTitle}>
                    {activeRequest
                      ? 'Open Active Assignment'
                      : currentDriver.available
                        ? 'Waiting for requests'
                        : 'You are offline'}
                  </Text>
                  <Text style={styles.primaryCtaSub}>
                    {activeRequest
                      ? `${activeRequest.pickup.name} → ${activeRequest.destination.name}`
                      : currentDriver.available
                        ? 'New requests will appear here'
                        : 'Toggle online above to receive jobs'}
                  </Text>
                </View>
              </View>
              {activeRequest ? (
                <Ionicons name="arrow-forward" size={18} color="rgba(255,255,255,0.6)" />
              ) : null}
            </Pressable>

            {/* Stats strip */}
            <View style={styles.statsRow}>
              <View style={styles.stat}>
                <Text style={styles.statValue}>{pendingTrips.length}</Text>
                <Text style={styles.statLabel}>Pending</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{completedTrips.length}</Text>
                <Text style={styles.statLabel}>Completed</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.stat}>
                <Text style={styles.statValue}>{formatKes(settledEarnings)}</Text>
                <Text style={styles.statLabel}>Earned</Text>
              </View>
            </View>

            {/* Driver info pill */}
            <View style={styles.driverInfoPill}>
              <Text style={styles.driverInfoText}>
                {formatDriverVerificationStatus(currentDriver.verificationStatus)}
              </Text>
              <View style={styles.driverInfoDot} />
              <Text style={styles.driverInfoText}>
                {formatRating(currentDriver.averageRating, currentDriver.reviewCount)}
              </Text>
              <View style={styles.driverInfoDot} />
              <Text style={styles.driverInfoText}>
                {formatKes(currentDriver.feePerKm)}/km
              </Text>
            </View>

            {/* ── Nav list ───────────────────────────────────────────────── */}
            <Text style={styles.sectionLabel}>Quick actions</Text>
            <View style={styles.navList}>
              <NavRow
                icon="navigate"
                label="Active Trip"
                sublabel={
                  activeRequest
                    ? formatRideStatus(activeRequest.status)
                    : 'No active assignment'
                }
                color={theme.colors.success}
                disabled={!activeRequest}
                onPress={() =>
                  activeRequest
                    ? navigation.navigate('DriverMatch', { requestId: activeRequest.id })
                    : null
                }
              />
              <NavRow
                icon="time"
                label="Trip History"
                sublabel={`${completedTrips.length} completed`}
                color={theme.colors.accent}
                onPress={() => navigation.navigate('TripHistory')}
              />
              <NavRow
                icon="notifications"
                label="Alerts"
                sublabel={
                  unreadAlerts > 0
                    ? `${unreadAlerts} new notification${unreadAlerts !== 1 ? 's' : ''}`
                    : 'All caught up'
                }
                color={theme.colors.warning}
                badge={unreadAlerts > 0 ? unreadAlerts : undefined}
                onPress={() => navigation.navigate('Alerts')}
              />
              <NavRow
                icon="person"
                label="Profile"
                sublabel="Pricing & documents"
                color="#7C3AED"
                onPress={() => navigation.navigate('Profile')}
                last
              />
            </View>

            {/* Recent trips */}
            {driverTrips.length > 0 ? (
              <>
                <View style={styles.sectionRow}>
                  <Text style={styles.sectionLabel}>Recent trips</Text>
                  <Pressable onPress={() => navigation.navigate('TripHistory')}>
                    <Text style={styles.sectionLink}>All →</Text>
                  </Pressable>
                </View>
                {driverTrips.slice(0, 3).map((req) => (
                  <View key={req.id} style={styles.tripRow}>
                    <View
                      style={[
                        styles.tripStatusDot,
                        {
                          backgroundColor:
                            req.status === 'completed'
                              ? theme.colors.success
                              : req.status === 'cancelled' || req.status === 'rejected'
                                ? theme.colors.danger
                                : theme.colors.primary,
                        },
                      ]}
                    />
                    <View style={styles.tripRowBody}>
                      <Text style={styles.tripRowRoute} numberOfLines={1}>
                        {req.pickup.name} → {req.destination.name}
                      </Text>
                      <Text style={styles.tripRowMeta}>
                        {formatKes(req.quotedAmountKes)}{'  ·  '}{formatRideStatus(req.status)}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={14} color={theme.colors.border} />
                  </View>
                ))}
              </>
            ) : (
              <StatePanel
                title="No trips yet"
                description="Toggle online above. New requests will appear here."
              />
            )}

            {/* Sign out */}
            <Pressable style={styles.signOutRow} onPress={handleLogout}>
              <Ionicons name="log-out-outline" size={15} color={theme.colors.textMuted} />
              <Text style={styles.signOutText}>Sign out</Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scroll: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: 110,
  },

  // ── Header ───────────────────────────────────────────────────────────────
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.lg,
  },
  headerLeft: {
    flex: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
  },
  greeting: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
  },
  headerName: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 26,
    fontWeight: '800',
    marginTop: 2,
  },
  availabilityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  availabilityLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  availabilityLabelOn: {
    color: theme.colors.success,
  },
  switch: {
    transform: [{ scaleX: 0.85 }, { scaleY: 0.85 }],
  },

  // ── Active banner ─────────────────────────────────────────────────────────
  activeBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F0FDF4',
    borderWidth: 1,
    borderColor: '#BBF7D0',
    borderRadius: theme.radius.sm,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    marginBottom: theme.spacing.md,
    gap: 10,
  },
  activeDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.success,
  },
  activeBannerText: {
    flex: 1,
  },
  activeBannerTitle: {
    color: '#166534',
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  activeBannerSub: {
    color: '#15803D',
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 1,
  },

  // ── Primary CTA ────────────────────────────────────────────────────────────
  primaryCta: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.radius.md,
    paddingHorizontal: theme.spacing.lg,
    paddingVertical: theme.spacing.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: theme.spacing.lg,
    ...theme.shadow,
  },
  primaryCtaActive: {
    backgroundColor: theme.colors.success,
  },
  primaryCtaOffline: {
    backgroundColor: theme.colors.textMuted,
  },
  primaryCtaContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.md,
    flex: 1,
  },
  primaryCtaIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryCtaText: {
    flex: 1,
  },
  primaryCtaTitle: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 17,
    fontWeight: '800',
  },
  primaryCtaSub: {
    color: 'rgba(255,255,255,0.72)',
    fontFamily: appFonts.body,
    fontSize: 13,
    marginTop: 3,
  },

  // ── Stats ─────────────────────────────────────────────────────────────────
  statsRow: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    marginBottom: theme.spacing.xl,
    overflow: 'hidden',
  },
  stat: {
    flex: 1,
    paddingVertical: theme.spacing.md,
    alignItems: 'center',
  },
  statValue: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 20,
    fontWeight: '800',
  },
  statLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 11,
    marginTop: 3,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  statDivider: {
    width: 1,
    backgroundColor: theme.colors.border,
    marginVertical: theme.spacing.sm,
  },

  // ── Driver info pill ──────────────────────────────────────────────────────
  driverInfoPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 8,
    alignSelf: 'flex-start',
    marginBottom: theme.spacing.xl,
    gap: 8,
  },
  driverInfoText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  driverInfoDot: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: theme.colors.border,
  },

  // ── Section labels ─────────────────────────────────────────────────────────
  sectionLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: theme.spacing.sm,
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: theme.spacing.sm,
  },
  sectionLink: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },

  // ── Nav list (replaces navGrid) ────────────────────────────────────────────
  navList: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    overflow: 'hidden',
    marginBottom: theme.spacing.xl,
    ...theme.shadow,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 13,
    gap: theme.spacing.sm,
  },
  navRowDisabled: {
    opacity: 0.42,
  },
  navRowPressed: {
    backgroundColor: theme.colors.background,
  },
  navRowIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRowBadge: {
    position: 'absolute',
    top: -3,
    right: -3,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  navRowBadgeText: {
    color: '#fff',
    fontFamily: appFonts.heading,
    fontSize: 10,
    fontWeight: '700',
  },
  navRowBody: {
    flex: 1,
  },
  navRowLabel: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  navRowSublabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 2,
  },
  navRowDivider: {
    height: 1,
    backgroundColor: theme.colors.border,
    marginLeft: 64,
  },

  // ── Trip rows ─────────────────────────────────────────────────────────────
  tripRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    marginBottom: 8,
    gap: 12,
  },
  tripStatusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  tripRowBody: {
    flex: 1,
  },
  tripRowRoute: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '600',
  },
  tripRowMeta: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 2,
  },

  // ── Sign out ─────────────────────────────────────────────────────────────
  signOutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: theme.spacing.xl,
    paddingVertical: theme.spacing.sm,
  },
  signOutText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
  },
});
