import React, { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AvatarBadge from '../components/AvatarBadge';
import Button from '../components/Button';
import Input from '../components/Input';
import { getLocationByKey } from '../constants/locations';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import {
  DriverVerificationStatus,
  PayoutStatus,
  SupportReportStatus,
} from '../types';
import {
  formatDateTime,
  formatDriverVerificationStatus,
  formatKes,
  formatPaymentMethod,
  formatPaymentStatus,
  formatPayoutStatus,
  formatRating,
  formatRideStatus,
  formatSupportSeverity,
} from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'AdminPanel'>;

function formatSupportStatus(status: SupportReportStatus) {
  switch (status) {
    case 'open':
      return 'Open';
    case 'inReview':
      return 'In review';
    case 'resolved':
      return 'Resolved';
    default:
      return status;
  }
}

function formatAlertStatus(status: string) {
  switch (status) {
    case 'queued':
      return 'Queued';
    case 'sent':
      return 'Sent';
    case 'partial':
      return 'Partial';
    case 'failed':
      return 'Failed';
    case 'skipped':
      return 'Skipped';
    default:
      return status;
  }
}

export default function AdminPanelScreen({}: Props) {
  const {
    currentAdmin,
    customers,
    drivers,
    requests,
    payments,
    payouts,
    supportReports,
    alerts,
    updateDriverVerification,
    updateSupportReportStatus,
    updatePayoutStatus,
    retryAlertDelivery,
    logout,
  } = useAppContext();
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [driverNotes, setDriverNotes] = useState<Record<string, string>>({});
  const [payoutNotes, setPayoutNotes] = useState<Record<string, string>>({});

  const pendingDrivers = drivers.filter((driver) => driver.verificationStatus !== 'verified');
  const activeRequests = requests.filter(
    (request) =>
      request.status !== 'completed' &&
      request.status !== 'rejected' &&
      request.status !== 'cancelled'
  );
  const openSupportReports = supportReports.filter((report) => report.status !== 'resolved');
  const unsettledPayouts = payouts.filter(
    (payout) => payout.status === 'pending' || payout.status === 'processing'
  );
  const flaggedAlerts = alerts.filter(
    (alert) => alert.status === 'failed' || alert.status === 'partial' || alert.status === 'queued'
  );
  const recentAlerts = alerts.slice(0, 8);
  const recentRequests = requests.slice(0, 8);
  const recentCustomers = customers.slice(0, 6);
  const recentDrivers = drivers.slice(0, 6);
  const recentSupportReports = supportReports.slice(0, 8);

  function getCustomerName(customerId: string) {
    return customers.find((customer) => customer.id === customerId)?.fullName ?? 'Customer';
  }

  function getDriverName(driverId: string) {
    return drivers.find((driver) => driver.id === driverId)?.fullName ?? 'Driver';
  }

  function getDriverImage(driverId: string) {
    return drivers.find((driver) => driver.id === driverId)?.profileImageUri;
  }

  function getPaymentByRequestId(requestId: string) {
    return payments.find((payment) => payment.requestId === requestId);
  }

  async function runAdminAction(
    actionKey: string,
    action: () => Promise<void>,
    errorTitle: string
  ) {
    try {
      setBusyKey(actionKey);
      await action();
    } catch (error) {
      Alert.alert(errorTitle, error instanceof Error ? error.message : 'Please try again.');
    } finally {
      setBusyKey(null);
    }
  }

  async function handleDriverVerification(
    driverId: string,
    verificationStatus: DriverVerificationStatus
  ) {
    const note = driverNotes[driverId]?.trim();

    await runAdminAction(
      `driver-${driverId}-${verificationStatus}`,
      () =>
        updateDriverVerification(driverId, {
          verificationStatus,
          note: note || undefined,
          available: verificationStatus === 'verified',
        }),
      'Driver verification could not be updated'
    );
  }

  async function handleSupportStatus(reportId: string, status: SupportReportStatus) {
    await runAdminAction(
      `support-${reportId}-${status}`,
      () => updateSupportReportStatus(reportId, status),
      'Support case could not be updated'
    );
  }

  async function handlePayoutStatus(payoutId: string, status: PayoutStatus) {
    const note = payoutNotes[payoutId]?.trim();

    await runAdminAction(
      `payout-${payoutId}-${status}`,
      () => updatePayoutStatus(payoutId, { status, note: note || undefined }),
      'Payout status could not be updated'
    );
  }

  async function handleRetryAlert(alertId: string) {
    await runAdminAction(
      `alert-${alertId}`,
      () => retryAlertDelivery(alertId),
      'Alert retry could not be started'
    );
  }

  async function handleLogout() {
    await logout();
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.hero}>
          <View style={styles.heroHeader}>
            <View style={styles.heroCopy}>
              <Text style={styles.eyebrow}>Back Office</Text>
              <Text style={styles.heroTitle}>{currentAdmin?.fullName ?? 'Bedriva Admin'}</Text>
              <Text style={styles.heroSubtitle}>
                Approve drivers, monitor trip operations, manage users, and review payment and
                alert logs from one workspace.
              </Text>
              <Text style={styles.heroMeta}>
                Permissions: {(currentAdmin?.permissions ?? []).join(' • ') || 'admin'}
              </Text>
            </View>
            <AvatarBadge fullName={currentAdmin?.fullName ?? 'Bedriva Admin'} size={68} />
          </View>

          <View style={styles.metricRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{pendingDrivers.length}</Text>
              <Text style={styles.metricLabel}>Driver approvals</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{activeRequests.length}</Text>
              <Text style={styles.metricLabel}>Active trips</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{openSupportReports.length}</Text>
              <Text style={styles.metricLabel}>Open cases</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>{flaggedAlerts.length}</Text>
              <Text style={styles.metricLabel}>Alert issues</Text>
            </View>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Driver approval queue</Text>
            <Text style={styles.sectionMeta}>{drivers.length} total drivers</Text>
          </View>
          {pendingDrivers.length === 0 ? (
            <Text style={styles.emptyText}>
              No drivers are waiting for approval right now. Newly registered drivers will appear
              here until they are verified.
            </Text>
          ) : (
            pendingDrivers.map((driver) => (
              <View key={driver.id} style={styles.entryCard}>
                <View style={styles.entryHeader}>
                  <View style={styles.entryIdentity}>
                    <AvatarBadge fullName={driver.fullName} imageUri={driver.profileImageUri} size={48} />
                    <View style={styles.entryCopy}>
                      <Text style={styles.entryTitle}>{driver.fullName}</Text>
                      <Text style={styles.entryMeta}>
                        {formatDriverVerificationStatus(driver.verificationStatus)} •{' '}
                        {getLocationByKey(driver.locationKey)?.name ?? driver.locationKey}
                      </Text>
                      <Text style={styles.entryMeta}>
                        {driver.drivingLicense} • {driver.phone}
                      </Text>
                      <Text style={styles.entryMeta}>
                        {driver.experienceYears} years • {formatKes(driver.feePerKm)}/km •{' '}
                        {formatRating(driver.averageRating, driver.reviewCount)}
                      </Text>
                    </View>
                  </View>
                </View>
                <Input
                  label="Admin note"
                  placeholder="Add approval context or the documents needed"
                  multiline
                  value={driverNotes[driver.id] ?? driver.verificationNotes ?? ''}
                  onChangeText={(value) =>
                    setDriverNotes((current) => ({
                      ...current,
                      [driver.id]: value,
                    }))
                  }
                />
                <View style={styles.actionGrid}>
                  <Button
                    title="Approve Driver"
                    onPress={() => handleDriverVerification(driver.id, 'verified')}
                    loading={busyKey === `driver-${driver.id}-verified`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                  <Button
                    title="Need Documents"
                    variant="secondary"
                    onPress={() => handleDriverVerification(driver.id, 'documentsRequired')}
                    loading={busyKey === `driver-${driver.id}-documentsRequired`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                  <Button
                    title="Keep In Review"
                    variant="ghost"
                    onPress={() => handleDriverVerification(driver.id, 'pendingReview')}
                    loading={busyKey === `driver-${driver.id}-pendingReview`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Trip monitor</Text>
            <Text style={styles.sectionMeta}>{activeRequests.length} currently active</Text>
          </View>
          {recentRequests.length === 0 ? (
            <Text style={styles.emptyText}>No trips have been created yet.</Text>
          ) : (
            recentRequests.map((request) => {
              const payment = getPaymentByRequestId(request.id);

              return (
                <View key={request.id} style={styles.compactCard}>
                  <Text style={styles.entryTitle}>
                    {request.pickup.name} to {request.destination.name}
                  </Text>
                  <Text style={styles.entryMeta}>
                    {getCustomerName(request.customerId)} • {getDriverName(request.driverId)}
                  </Text>
                  <Text style={styles.entryMeta}>
                    {formatRideStatus(request.status)} • {formatPaymentMethod(request.paymentMethod)} •{' '}
                    {formatKes(request.quotedAmountKes)}
                  </Text>
                  {payment ? (
                    <Text style={styles.entryMeta}>
                      Payment: {formatPaymentStatus(payment.status)}
                    </Text>
                  ) : null}
                  <Text style={styles.entryMeta}>{formatDateTime(request.createdAt)}</Text>
                </View>
              );
            })
          )}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>User directory</Text>
            <Text style={styles.sectionMeta}>
              {customers.length} customers • {drivers.length} drivers
            </Text>
          </View>

          <Text style={styles.subsectionTitle}>Customers</Text>
          {recentCustomers.length === 0 ? (
            <Text style={styles.emptyText}>No customer accounts found.</Text>
          ) : (
            recentCustomers.map((customer) => (
              <View key={customer.id} style={styles.compactCard}>
                <Text style={styles.entryTitle}>{customer.fullName}</Text>
                <Text style={styles.entryMeta}>
                  {customer.phone} • {customer.email}
                </Text>
                <Text style={styles.entryMeta}>
                  {customer.vehicle.makeModel} • {customer.vehicle.plateNumber}
                </Text>
                <Text style={styles.entryMeta}>
                  Emergency contact:{' '}
                  {customer.emergencyContact
                    ? `${customer.emergencyContact.name} • ${customer.emergencyContact.phone}`
                    : 'Not set'}
                </Text>
              </View>
            ))
          )}

          <Text style={[styles.subsectionTitle, styles.subsectionGap]}>Drivers</Text>
          {recentDrivers.length === 0 ? (
            <Text style={styles.emptyText}>No driver accounts found.</Text>
          ) : (
            recentDrivers.map((driver) => (
              <View key={driver.id} style={styles.compactCard}>
                <Text style={styles.entryTitle}>{driver.fullName}</Text>
                <Text style={styles.entryMeta}>
                  {driver.phone} • {driver.email || 'No email'}
                </Text>
                <Text style={styles.entryMeta}>
                  {formatDriverVerificationStatus(driver.verificationStatus)} •{' '}
                  {driver.available ? 'Available' : 'Offline'}
                </Text>
                <Text style={styles.entryMeta}>
                  {getLocationByKey(driver.locationKey)?.name ?? driver.locationKey} •{' '}
                  {formatKes(driver.feePerKm)}/km
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Support & incident review</Text>
            <Text style={styles.sectionMeta}>{supportReports.length} total cases</Text>
          </View>
          {recentSupportReports.length === 0 ? (
            <Text style={styles.emptyText}>No support cases have been logged yet.</Text>
          ) : (
            recentSupportReports.map((report) => (
              <View key={report.id} style={styles.entryCard}>
                <Text style={styles.entryTitle}>{report.subject}</Text>
                <Text style={styles.entryMeta}>
                  {formatSupportSeverity(report.severity)} • {formatSupportStatus(report.status)} •{' '}
                  {report.category}
                </Text>
                <Text style={styles.entryMeta}>
                  Reporter: {report.reporterRole} •{' '}
                  {report.reporterRole === 'customer'
                    ? getCustomerName(report.reporterId)
                    : report.reporterRole === 'driver'
                      ? getDriverName(report.reporterId)
                      : currentAdmin?.fullName ?? 'Admin'}
                </Text>
                <Text style={styles.bodyText}>{report.description}</Text>
                <View style={styles.actionGrid}>
                  <Button
                    title="Open"
                    variant="ghost"
                    onPress={() => handleSupportStatus(report.id, 'open')}
                    loading={busyKey === `support-${report.id}-open`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                  <Button
                    title="In Review"
                    variant="secondary"
                    onPress={() => handleSupportStatus(report.id, 'inReview')}
                    loading={busyKey === `support-${report.id}-inReview`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                  <Button
                    title="Resolve"
                    onPress={() => handleSupportStatus(report.id, 'resolved')}
                    loading={busyKey === `support-${report.id}-resolved`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                </View>
              </View>
            ))
          )}
        </View>

        <View style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Payments, payouts & alerts</Text>
            <Text style={styles.sectionMeta}>
              {unsettledPayouts.length} unsettled payouts • {flaggedAlerts.length} flagged alerts
            </Text>
          </View>

          <Text style={styles.subsectionTitle}>Payout tracking</Text>
          {unsettledPayouts.length === 0 ? (
            <Text style={styles.emptyText}>No unsettled payouts right now.</Text>
          ) : (
            unsettledPayouts.map((payout) => (
              <View key={payout.id} style={styles.entryCard}>
                <Text style={styles.entryTitle}>
                  {payout.reference} • {getDriverName(payout.driverId)}
                </Text>
                <Text style={styles.entryMeta}>
                  {formatPayoutStatus(payout.status)} • {formatKes(payout.driverAmountKes)}
                </Text>
                <Text style={styles.entryMeta}>
                  Request: {payout.requestId.slice(0, 8).toUpperCase()} • {formatDateTime(payout.createdAt)}
                </Text>
                <Input
                  label="Payout note"
                  placeholder="Settlement context or transfer reference"
                  value={payoutNotes[payout.id] ?? payout.note ?? ''}
                  onChangeText={(value) =>
                    setPayoutNotes((current) => ({
                      ...current,
                      [payout.id]: value,
                    }))
                  }
                />
                <View style={styles.actionGrid}>
                  <Button
                    title="Mark Processing"
                    variant="secondary"
                    onPress={() => handlePayoutStatus(payout.id, 'processing')}
                    loading={busyKey === `payout-${payout.id}-processing`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                  <Button
                    title="Mark Paid"
                    onPress={() => handlePayoutStatus(payout.id, 'paid')}
                    loading={busyKey === `payout-${payout.id}-paid`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                  <Button
                    title="Cancel"
                    variant="ghost"
                    onPress={() => handlePayoutStatus(payout.id, 'cancelled')}
                    loading={busyKey === `payout-${payout.id}-cancelled`}
                    fullWidth={false}
                    style={styles.inlineButton}
                  />
                </View>
              </View>
            ))
          )}

          <Text style={[styles.subsectionTitle, styles.subsectionGap]}>Alert delivery log</Text>
          {recentAlerts.length === 0 ? (
            <Text style={styles.emptyText}>No alerts have been recorded yet.</Text>
          ) : (
            recentAlerts.map((alert) => (
              <View key={alert.id} style={styles.compactCard}>
                <Text style={styles.entryTitle}>{alert.subject}</Text>
                <Text style={styles.entryMeta}>
                  {alert.recipientRole} • {formatAlertStatus(alert.status)} • {formatDateTime(alert.createdAt)}
                </Text>
                <Text style={styles.entryMeta}>
                  Email: {formatAlertStatus(alert.emailStatus)} • Push: {formatAlertStatus(alert.pushStatus)} •
                  SMS: {formatAlertStatus(alert.smsStatus)}
                </Text>
                <Text style={styles.bodyText}>{alert.body}</Text>
                {alert.status !== 'sent' ? (
                  <View style={styles.smallActionRow}>
                    <Button
                      title="Retry Delivery"
                      variant="secondary"
                      onPress={() => handleRetryAlert(alert.id)}
                      loading={busyKey === `alert-${alert.id}`}
                      fullWidth={false}
                      style={styles.inlineButton}
                    />
                  </View>
                ) : null}
              </View>
            ))
          )}
        </View>

        <View style={styles.footerActions}>
          <Button title="Sign Out" variant="ghost" onPress={handleLogout} />
        </View>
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
    gap: theme.spacing.lg,
  },
  hero: {
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
  },
  heroCopy: {
    flex: 1,
  },
  eyebrow: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1.2,
    textTransform: 'uppercase',
  },
  heroTitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
  },
  heroSubtitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 23,
  },
  heroMeta: {
    marginTop: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 20,
  },
  metricRow: {
    marginTop: theme.spacing.xl,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  metricCard: {
    minWidth: 140,
    flexGrow: 1,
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
  sectionCard: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: theme.spacing.md,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 20,
    fontWeight: '800',
  },
  sectionMeta: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  subsectionTitle: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  subsectionGap: {
    marginTop: theme.spacing.lg,
  },
  entryCard: {
    marginTop: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
  },
  compactCard: {
    marginTop: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    padding: theme.spacing.md,
  },
  entryHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  entryIdentity: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    flex: 1,
  },
  entryCopy: {
    flex: 1,
  },
  entryTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  entryMeta: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  bodyText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.text,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  emptyText: {
    marginTop: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  actionGrid: {
    marginTop: theme.spacing.sm,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
  },
  smallActionRow: {
    marginTop: theme.spacing.sm,
  },
  inlineButton: {
    minWidth: 140,
  },
  footerActions: {
    marginTop: theme.spacing.sm,
  },
});
