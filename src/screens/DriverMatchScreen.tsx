import React, { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import Input from '../components/Input';
import RouteMap from '../components/RouteMap';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';
import { fetchRequestTracking, getStoredAuthToken } from '../services/api';
import {
  SupportReportCategory,
  SupportReportSeverity,
  TrackingPayload,
} from '../types';
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatDriverVerificationStatus,
  formatKes,
  formatPaymentMethod,
  formatPaymentStatus,
  formatPayoutStatus,
  formatRating,
  formatRelativeTime,
  formatRideStatus,
  formatSupportSeverity,
} from '../utils/formatters';

type Props = NativeStackScreenProps<RootStackParamList, 'DriverMatch'>;

type ActionKey =
  | 'refresh'
  | 'accept'
  | 'reject'
  | 'arrive'
  | 'start'
  | 'initiateMpesa'
  | 'verifyPayment'
  | 'cancel'
  | 'completeCash'
  | 'completePaid'
  | 'review'
  | 'share'
  | 'revokeShare'
  | 'support'
  | null;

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

function formatPaymentProvider(provider?: string) {
  switch (provider) {
    case 'cash':
      return 'Cash';
    case 'mpesa':
      return 'M-Pesa';
    case 'simulated-mpesa':
      return 'Simulated M-Pesa';
    default:
      return 'Not available';
  }
}

function isClosedStatus(status?: string) {
  return status === 'completed' || status === 'cancelled' || status === 'rejected';
}

export default function DriverMatchScreen({ navigation, route }: Props) {
  const { requestId } = route.params;
  const {
    session,
    currentCustomer,
    getDriverById,
    getReviewByRequestId,
    getRequestById,
    getPaymentByRequestId,
    getPayoutByRequestId,
    getSupportReportsByRequestId,
    getTripSharesByRequestId,
    acceptRideRequest,
    rejectRideRequest,
    markDriverArrived,
    markRideInProgress,
    initiateMpesaPayment,
    verifyRidePayment,
    cancelRideRequest,
    completeRideWithCash,
    completePaidRide,
    submitRideReview,
    shareTrip,
    revokeTripShare,
    createSupportReport,
  } = useAppContext();

  const [tracking, setTracking] = useState<TrackingPayload | null>(null);
  const [loadingTracking, setLoadingTracking] = useState(true);
  const [trackingError, setTrackingError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<ActionKey>(null);
  const [responseNote, setResponseNote] = useState('');
  const [cancellationReason, setCancellationReason] = useState('');
  const [mpesaPhone, setMpesaPhone] = useState(currentCustomer?.phone ?? '');
  const [reviewRating, setReviewRating] = useState('5');
  const [reviewText, setReviewText] = useState('');
  const [shareContactName, setShareContactName] = useState(currentCustomer?.emergencyContact?.name ?? '');
  const [shareContactPhone, setShareContactPhone] = useState(currentCustomer?.emergencyContact?.phone ?? '');
  const [shareContactEmail, setShareContactEmail] = useState('');
  const [shareMessage, setShareMessage] = useState('');
  const [supportCategory, setSupportCategory] = useState<SupportReportCategory>('safety');
  const [supportSeverity, setSupportSeverity] = useState<SupportReportSeverity>('standard');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportDescription, setSupportDescription] = useState('');

  const request = getRequestById(requestId);
  const resolvedRequest = tracking?.request ?? request;
  const driver =
    tracking?.driver ?? (resolvedRequest ? getDriverById(resolvedRequest.driverId) : undefined);
  const payment =
    tracking?.payment ??
    (resolvedRequest ? getPaymentByRequestId(resolvedRequest.id) : undefined);
  const payout =
    tracking?.payout ??
    (resolvedRequest ? getPayoutByRequestId(resolvedRequest.id) : undefined);
  const review =
    tracking?.review ??
    (resolvedRequest ? getReviewByRequestId(resolvedRequest.id) : undefined);
  const tripShares =
    tracking?.tripShares ??
    (resolvedRequest ? getTripSharesByRequestId(resolvedRequest.id) : []);
  const supportReports =
    tracking?.supportReports ??
    (resolvedRequest ? getSupportReportsByRequestId(resolvedRequest.id) : []);

  const isCustomer = session?.role === 'customer';
  const isDriver = session?.role === 'driver';
  const isClosed = isClosedStatus(resolvedRequest?.status);

  useEffect(() => {
    setMpesaPhone(payment?.paidPhone ?? currentCustomer?.phone ?? '');
  }, [currentCustomer?.phone, payment?.paidPhone]);

  useEffect(() => {
    setShareContactName(currentCustomer?.emergencyContact?.name ?? '');
    setShareContactPhone(currentCustomer?.emergencyContact?.phone ?? '');
  }, [currentCustomer?.emergencyContact?.name, currentCustomer?.emergencyContact?.phone]);

  async function loadTracking(silent = false) {
    try {
      if (!silent) {
        setLoadingTracking(true);
      }

      const token = await getStoredAuthToken();

      if (!token) {
        throw new Error('Session expired. Please sign in again.');
      }

      const payload = await fetchRequestTracking(requestId, token);
      setTracking(payload);
      setTrackingError(null);
    } catch (error) {
      setTrackingError(
        error instanceof Error ? error.message : 'Live trip tracking is unavailable right now.'
      );
    } finally {
      if (!silent) {
        setLoadingTracking(false);
      }
    }
  }

  useEffect(() => {
    let active = true;

    async function initialLoad() {
      if (!active) {
        return;
      }

      await loadTracking(false);
    }

    void initialLoad();

    const interval = setInterval(() => {
      if (!active || isClosedStatus(resolvedRequest?.status)) {
        return;
      }

      void loadTracking(true);
    }, 12000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [requestId, resolvedRequest?.status]);

  async function runAction(action: ActionKey, work: () => Promise<void>) {
    try {
      setActionLoading(action);
      await work();
      await loadTracking(true);
    } catch (error) {
      Alert.alert(
        'Action could not be completed',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setActionLoading(null);
    }
  }

  const routePoints = useMemo(() => {
    if (!resolvedRequest) {
      return [];
    }

    if (tracking?.activeRoute?.coordinates?.length) {
      return tracking.activeRoute.coordinates;
    }

    if (tracking?.overviewRoute?.coordinates?.length) {
      return tracking.overviewRoute.coordinates;
    }

    return [resolvedRequest.pickup.coordinates, resolvedRequest.destination.coordinates];
  }, [resolvedRequest, tracking?.activeRoute?.coordinates, tracking?.overviewRoute?.coordinates]);

  if (!resolvedRequest || !payment) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerCard}>
          <Text style={styles.centerTitle}>Trip details are unavailable</Text>
          <Text style={styles.centerText}>
            This request may have been removed or the latest trip state could not be loaded.
          </Text>
          <View style={styles.centerSpacer} />
          <Button title="Back to Dashboard" onPress={() => navigation.replace('Home')} />
        </View>
      </SafeAreaView>
    );
  }

  const canCancel = !isClosed;
  const canCustomerInitiateMpesa =
    isCustomer &&
    payment.method === 'mpesa' &&
    (resolvedRequest.status === 'arrived' || resolvedRequest.status === 'inProgress') &&
    payment.status !== 'confirmed' &&
    payment.status !== 'cancelled';
  const canParticipantVerifyMpesa =
    payment.method === 'mpesa' &&
    payment.status !== 'confirmed' &&
    payment.status !== 'cancelled' &&
    Boolean(payment.checkoutRequestId);
  const canDriverCompleteCash =
    isDriver && resolvedRequest.status === 'inProgress' && payment.method === 'cash';
  const canDriverCompletePaid =
    isDriver &&
    resolvedRequest.status === 'inProgress' &&
    payment.method === 'mpesa' &&
    payment.status === 'confirmed';
  const currentRoute = tracking?.activeRoute ?? tracking?.overviewRoute ?? null;
  const nextStopLabel = tracking?.nextStop?.name ?? resolvedRequest.destination.name;
  const activeShares = tripShares.filter((share) => share.status === 'active');
  const recentSupportReports = supportReports.slice(0, 3);

  async function handleSubmitReview() {
    const rating = Number(reviewRating);

    if (!Number.isFinite(rating) || rating < 1 || rating > 5) {
      Alert.alert('Rating required', 'Choose a rating between 1 and 5 stars.');
      return;
    }

    await runAction('review', async () => {
      await submitRideReview(requestId, {
        rating,
        review: reviewText,
      });
      setReviewRating('5');
      setReviewText('');
    });
  }

  async function handleShareTrip() {
    if (!shareContactName.trim() || !shareContactPhone.trim()) {
      Alert.alert('Share details required', 'Enter the contact name and Kenyan phone number.');
      return;
    }

    await runAction('share', async () => {
      await shareTrip(requestId, {
        contactName: shareContactName,
        contactPhone: shareContactPhone,
        contactEmail: shareContactEmail,
        message: shareMessage,
      });
      setShareMessage('');
      setShareContactEmail('');
    });
  }

  async function handleSubmitSupport() {
    if (!supportSubject.trim() || !supportDescription.trim()) {
      Alert.alert('Details required', 'Enter both a support subject and description.');
      return;
    }

    await runAction('support', async () => {
      await createSupportReport({
        requestId,
        category: supportCategory,
        severity: supportSeverity,
        subject: supportSubject,
        description: supportDescription,
      });
      setSupportSubject('');
      setSupportDescription('');
      setSupportCategory('safety');
      setSupportSeverity('standard');
    });
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.heroCard}>
          <View style={styles.heroHeader}>
            <View style={styles.heroCopy}>
              <Text style={styles.eyebrow}>
                {isCustomer ? 'Customer Trip Workspace' : 'Driver Assignment Workspace'}
              </Text>
              <Text style={styles.heroTitle}>
                {resolvedRequest.pickup.name} to {resolvedRequest.destination.name}
              </Text>
              <Text style={styles.heroSubtitle}>
                {formatRideStatus(resolvedRequest.status)} • {formatPaymentMethod(payment.method)} •{' '}
                {formatKes(resolvedRequest.quotedAmountKes)}
              </Text>
            </View>
            <View style={styles.heroBadge}>
              <Text style={styles.heroBadgeLabel}>Request</Text>
              <Text style={styles.heroBadgeValue}>{resolvedRequest.id.slice(0, 8).toUpperCase()}</Text>
            </View>
          </View>

          <View style={styles.metricRow}>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>
                {tracking?.etaMinutes !== null && tracking?.etaMinutes !== undefined
                  ? formatDuration(tracking.etaMinutes)
                  : 'Live'}
              </Text>
              <Text style={styles.metricLabel}>ETA to next stop</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>
                {tracking?.overviewRoute
                  ? formatDistance(tracking.overviewRoute.distanceKm)
                  : formatDistance(resolvedRequest.quotedDistanceKm)}
              </Text>
              <Text style={styles.metricLabel}>Trip distance</Text>
            </View>
            <View style={styles.metricCard}>
              <Text style={styles.metricValue}>
                {tracking?.driverLiveLocation?.speedKph
                  ? `${Math.round(tracking.driverLiveLocation.speedKph)} km/h`
                  : 'Standby'}
              </Text>
              <Text style={styles.metricLabel}>Driver speed</Text>
            </View>
          </View>

          <View style={styles.metaGroup}>
            <Text style={styles.metaLine}>Driver: {driver?.fullName ?? 'Assigned driver'}</Text>
            <Text style={styles.metaLine}>
              Driver verification:{' '}
              {formatDriverVerificationStatus(driver?.verificationStatus ?? 'verified')} •{' '}
              {formatRating(driver?.averageRating ?? 0, driver?.reviewCount ?? 0)}
            </Text>
            <Text style={styles.metaLine}>Pickup: {resolvedRequest.pickup.address}</Text>
            <Text style={styles.metaLine}>Destination: {resolvedRequest.destination.address}</Text>
            <Text style={styles.metaLine}>
              Next stop: {nextStopLabel}
              {tracking?.etaMinutes !== null && tracking?.etaMinutes !== undefined
                ? ` • ETA ${formatDuration(tracking.etaMinutes)}`
                : ''}
            </Text>
            {tracking?.driverLiveLocation?.updatedAt ? (
              <Text style={styles.metaLine}>
                Live GPS updated {formatRelativeTime(tracking.driverLiveLocation.updatedAt)}.
              </Text>
            ) : null}
            {resolvedRequest.pickupNotes ? (
              <Text style={styles.metaLine}>Pickup notes: {resolvedRequest.pickupNotes}</Text>
            ) : null}
            {resolvedRequest.destinationNotes ? (
              <Text style={styles.metaLine}>
                Destination notes: {resolvedRequest.destinationNotes}
              </Text>
            ) : null}
          </View>

          <View style={styles.heroActions}>
            <View style={styles.actionCell}>
              <Button
                title="Back to Dashboard"
                variant="secondary"
                onPress={() => navigation.replace('Home')}
              />
            </View>
            <View style={styles.actionCell}>
              <Button
                title="Refresh Tracking"
                variant="ghost"
                loading={actionLoading === 'refresh'}
                onPress={() => runAction('refresh', () => loadTracking(false))}
              />
            </View>
          </View>
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Live route map</Text>
          {loadingTracking && !tracking ? (
            <View style={styles.loadingCard}>
              <ActivityIndicator size="small" color={theme.colors.primary} />
              <Text style={styles.loadingText}>Loading real-time route and GPS data...</Text>
            </View>
          ) : (
            <RouteMap
              points={routePoints}
              pickup={resolvedRequest.pickup}
              destination={resolvedRequest.destination}
              movingPoint={tracking?.driverLiveLocation ?? driver?.currentLocation}
              movingLabel={driver?.fullName ?? 'Driver'}
              height={320}
            />
          )}
          <Text style={styles.helperText}>
            {tracking?.activeRoute
              ? `Live route to ${tracking.nextStop?.name ?? 'the next stop'} is active.`
              : 'Trip overview route is shown while waiting for the next live movement update.'}
          </Text>
          {trackingError ? <Text style={styles.errorText}>{trackingError}</Text> : null}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Trip workflow</Text>
          <Text style={styles.helperText}>
            {isCustomer
              ? 'Track acceptance, arrival, payment, and completion from this single workspace.'
              : 'Manage the full assignment lifecycle here, from acceptance to payout tracking.'}
          </Text>

          {isDriver && resolvedRequest.status === 'pending' ? (
            <>
              <Input
                label="Rejection note"
                helperText="Only required if you reject this request."
                value={responseNote}
                onChangeText={setResponseNote}
                placeholder="Explain why you cannot take this assignment"
              />
              <View style={styles.buttonRow}>
                <View style={styles.actionCell}>
                  <Button
                    title="Accept Request"
                    loading={actionLoading === 'accept'}
                    onPress={() => runAction('accept', () => acceptRideRequest(requestId))}
                  />
                </View>
                <View style={styles.actionCell}>
                  <Button
                    title="Reject Request"
                    variant="danger"
                    loading={actionLoading === 'reject'}
                    onPress={() => {
                      if (!responseNote.trim()) {
                        Alert.alert('Reason required', 'Enter a rejection note before rejecting.');
                        return;
                      }

                      void runAction('reject', () => rejectRideRequest(requestId, responseNote));
                    }}
                  />
                </View>
              </View>
            </>
          ) : null}

          {isDriver && resolvedRequest.status === 'accepted' ? (
            <Button
              title="Confirm Arrival"
              loading={actionLoading === 'arrive'}
              onPress={() => runAction('arrive', () => markDriverArrived(requestId))}
            />
          ) : null}

          {isDriver && resolvedRequest.status === 'arrived' ? (
            <Button
              title="Start Trip"
              loading={actionLoading === 'start'}
              onPress={() => runAction('start', () => markRideInProgress(requestId))}
            />
          ) : null}

          {canDriverCompleteCash ? (
            <Button
              title="Complete Trip and Record Cash"
              loading={actionLoading === 'completeCash'}
              onPress={() => runAction('completeCash', () => completeRideWithCash(requestId))}
            />
          ) : null}

          {canDriverCompletePaid ? (
            <Button
              title="Complete Trip and Close M-Pesa Job"
              loading={actionLoading === 'completePaid'}
              onPress={() => runAction('completePaid', () => completePaidRide(requestId))}
            />
          ) : null}

          {!isClosed ? (
            <>
              <Input
                label="Cancellation reason"
                helperText="Required if the trip needs to be cancelled."
                value={cancellationReason}
                onChangeText={setCancellationReason}
                placeholder="Describe why this trip should be cancelled"
              />
              <Button
                title={isCustomer ? 'Cancel Trip Request' : 'Cancel Assignment'}
                variant="danger"
                loading={actionLoading === 'cancel'}
                onPress={() => {
                  if (!canCancel) {
                    return;
                  }

                  if (!cancellationReason.trim()) {
                    Alert.alert(
                      'Reason required',
                      'Enter a cancellation reason before closing this trip.'
                    );
                    return;
                  }

                  void runAction('cancel', () => cancelRideRequest(requestId, cancellationReason));
                }}
              />
            </>
          ) : (
            <Text style={styles.helperText}>
              This request is closed. Receipt, payment, and payout records remain available below.
            </Text>
          )}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Payment ledger</Text>
          <Text style={styles.ledgerLine}>
            Method: {formatPaymentMethod(payment.method)} • Provider: {formatPaymentProvider(payment.provider)}
          </Text>
          <Text style={styles.ledgerLine}>
            Payment status: {formatPaymentStatus(payment.status)} • Amount: {formatKes(payment.amountKes)}
          </Text>
          {payment.paidPhone ? (
            <Text style={styles.ledgerLine}>Paying phone: {payment.paidPhone}</Text>
          ) : null}
          {payment.initiatedAt ? (
            <Text style={styles.ledgerLine}>Prompt initiated: {formatDateTime(payment.initiatedAt)}</Text>
          ) : null}
          {payment.confirmedAt ? (
            <Text style={styles.ledgerLine}>Payment confirmed: {formatDateTime(payment.confirmedAt)}</Text>
          ) : null}
          {payment.verifiedAt ? (
            <Text style={styles.ledgerLine}>Verification time: {formatDateTime(payment.verifiedAt)}</Text>
          ) : null}
          {payment.receiptNumber ? (
            <Text style={styles.ledgerLine}>Receipt number: {payment.receiptNumber}</Text>
          ) : null}
          {payment.receiptIssuedAt ? (
            <Text style={styles.ledgerLine}>
              Receipt issued: {formatDateTime(payment.receiptIssuedAt)}
            </Text>
          ) : null}
          {payment.verificationReference ? (
            <Text style={styles.ledgerLine}>
              Verification reference: {payment.verificationReference}
            </Text>
          ) : null}
          {payment.failureReason ? (
            <Text style={styles.errorText}>Payment note: {payment.failureReason}</Text>
          ) : null}

          {canCustomerInitiateMpesa ? (
            <>
              <Input
                label="M-Pesa payment phone"
                helperText="Use the Kenyan number that will receive the STK push."
                value={mpesaPhone}
                onChangeText={setMpesaPhone}
                keyboardType="phone-pad"
                placeholder="0712 345 678"
              />
              <View style={styles.buttonRow}>
                <View style={styles.actionCell}>
                  <Button
                    title={
                      payment.checkoutRequestId ? 'Send M-Pesa Prompt Again' : 'Send M-Pesa Prompt'
                    }
                    loading={actionLoading === 'initiateMpesa'}
                    onPress={() => {
                      if (!mpesaPhone.trim()) {
                        Alert.alert(
                          'Phone required',
                          'Enter the M-Pesa phone number before sending the prompt.'
                        );
                        return;
                      }

                      void runAction('initiateMpesa', () =>
                        initiateMpesaPayment(requestId, mpesaPhone)
                      );
                    }}
                  />
                </View>
                <View style={styles.actionCell}>
                  <Button
                    title="Verify Payment"
                    variant="secondary"
                    loading={actionLoading === 'verifyPayment'}
                    disabled={!canParticipantVerifyMpesa}
                    onPress={() => runAction('verifyPayment', () => verifyRidePayment(requestId))}
                  />
                </View>
              </View>
            </>
          ) : null}

          {!canCustomerInitiateMpesa && canParticipantVerifyMpesa ? (
            <Button
              title="Verify M-Pesa Payment"
              variant="secondary"
              loading={actionLoading === 'verifyPayment'}
              onPress={() => runAction('verifyPayment', () => verifyRidePayment(requestId))}
            />
          ) : null}

          {payment.method === 'mpesa' && payment.status !== 'confirmed' ? (
            <Text style={styles.helperText}>
              The trip can only be closed after Bedriva verifies the M-Pesa transaction and issues a receipt.
            </Text>
          ) : null}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Driver payout tracking</Text>
          {payout ? (
            <>
              <Text style={styles.ledgerLine}>
                Payout status: {formatPayoutStatus(payout.status)} • Method:{' '}
                {payout.method === 'cash-handover' ? 'Cash handover' : 'M-Pesa settlement'}
              </Text>
              <Text style={styles.ledgerLine}>
                Driver amount: {formatKes(payout.driverAmountKes)} • Gross amount:{' '}
                {formatKes(payout.grossAmountKes)}
              </Text>
              <Text style={styles.ledgerLine}>Payout reference: {payout.reference}</Text>
              <Text style={styles.ledgerLine}>Created: {formatDateTime(payout.createdAt)}</Text>
              {payout.paidAt ? (
                <Text style={styles.ledgerLine}>Settled at: {formatDateTime(payout.paidAt)}</Text>
              ) : null}
              {payout.note ? <Text style={styles.ledgerLine}>Note: {payout.note}</Text> : null}
            </>
          ) : (
            <Text style={styles.helperText}>
              No payout record exists yet. Bedriva creates it when payment is confirmed or the cash trip is closed.
            </Text>
          )}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Safety & trust</Text>
          <Text style={styles.helperText}>
            Use this area for trip sharing, emergency contact handoff, driver reputation, and incident reporting.
          </Text>

          {isCustomer ? (
            <>
              <Text style={styles.sectionSubtitle}>Trip sharing</Text>
              <Text style={styles.helperText}>
                Share this trip with your emergency contact or another trusted person.
              </Text>
              <Input
                label="Contact name"
                value={shareContactName}
                onChangeText={setShareContactName}
                placeholder="Trusted contact"
              />
              <Input
                label="Contact phone"
                value={shareContactPhone}
                onChangeText={setShareContactPhone}
                keyboardType="phone-pad"
                placeholder="+254712345678"
              />
              <Input
                label="Contact email (optional)"
                value={shareContactEmail}
                onChangeText={setShareContactEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                placeholder="Optional email for the trip share summary"
              />
              <Input
                label="Share note (optional)"
                value={shareMessage}
                onChangeText={setShareMessage}
                multiline
                placeholder="Any context you want the contact to see"
              />
              <Button
                title="Send Trip Share"
                loading={actionLoading === 'share'}
                disabled={
                  resolvedRequest.status === 'rejected' || resolvedRequest.status === 'cancelled'
                }
                onPress={handleShareTrip}
              />

              {activeShares.length ? (
                <View style={styles.historyWrap}>
                  <Text style={styles.sectionSubtitle}>Active shared contacts</Text>
                  {activeShares.map((share) => (
                    <View key={share.id} style={styles.historyCard}>
                      <Text style={styles.historyTitle}>{share.contactName}</Text>
                      <Text style={styles.historyMeta}>{share.contactPhone}</Text>
                      {share.contactEmail ? (
                        <Text style={styles.historyMeta}>{share.contactEmail}</Text>
                      ) : null}
                      <Text style={styles.historyMeta}>
                        Shared {formatRelativeTime(share.createdAt)}
                      </Text>
                      <View style={styles.smallActionWrap}>
                        <Button
                          title="Revoke Share"
                          variant="ghost"
                          loading={actionLoading === 'revokeShare'}
                          onPress={() =>
                            runAction('revokeShare', () =>
                              revokeTripShare(requestId, share.id)
                            )
                          }
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}
            </>
          ) : null}

          <Text style={styles.sectionSubtitle}>Driver reputation</Text>
          <Text style={styles.ledgerLine}>
            Verification: {formatDriverVerificationStatus(driver?.verificationStatus ?? 'verified')}
          </Text>
          <Text style={styles.ledgerLine}>
            Rating: {formatRating(driver?.averageRating ?? 0, driver?.reviewCount ?? 0)}
          </Text>
          {driver?.verificationNotes ? (
            <Text style={styles.ledgerLine}>{driver.verificationNotes}</Text>
          ) : null}

          {isCustomer && resolvedRequest.status === 'completed' ? (
            <>
              <Text style={styles.sectionSubtitle}>Rate this completed trip</Text>
              {review ? (
                <View style={styles.historyCard}>
                  <Text style={styles.historyTitle}>{review.rating.toFixed(1)} / 5</Text>
                  {review.review ? <Text style={styles.historyMeta}>{review.review}</Text> : null}
                  <Text style={styles.historyMeta}>
                    Submitted {formatRelativeTime(review.createdAt)}
                  </Text>
                </View>
              ) : (
                <>
                  <View style={styles.ratingRow}>
                    {['1', '2', '3', '4', '5'].map((value) => (
                      <Button
                        key={value}
                        title={value}
                        variant={reviewRating === value ? 'primary' : 'secondary'}
                        fullWidth={false}
                        style={styles.ratingButton}
                        onPress={() => setReviewRating(value)}
                      />
                    ))}
                  </View>
                  <Input
                    label="Review note (optional)"
                    value={reviewText}
                    onChangeText={setReviewText}
                    multiline
                    placeholder="Describe the driver's professionalism, safety, and communication"
                  />
                  <Button
                    title="Submit Review"
                    loading={actionLoading === 'review'}
                    onPress={handleSubmitReview}
                  />
                </>
              )}
            </>
          ) : null}

          <Text style={styles.sectionSubtitle}>Support & reporting</Text>
          <Text style={styles.helperText}>
            Log safety incidents, conduct concerns, vehicle problems, payment disputes, or app issues.
          </Text>
          <View style={styles.chipRow}>
            {SUPPORT_CATEGORIES.map((category) => (
              <Pressable
                key={category}
                onPress={() => setSupportCategory(category)}
                style={[
                  styles.choiceChip,
                  supportCategory === category ? styles.choiceChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    supportCategory === category ? styles.choiceChipTextActive : null,
                  ]}
                >
                  {category}
                </Text>
              </Pressable>
            ))}
          </View>
          <View style={styles.chipRow}>
            {SUPPORT_SEVERITIES.map((severity) => (
              <Pressable
                key={severity}
                onPress={() => setSupportSeverity(severity)}
                style={[
                  styles.choiceChip,
                  supportSeverity === severity ? styles.choiceChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.choiceChipText,
                    supportSeverity === severity ? styles.choiceChipTextActive : null,
                  ]}
                >
                  {formatSupportSeverity(severity)}
                </Text>
              </Pressable>
            ))}
          </View>
          <Input
            label="Support subject"
            value={supportSubject}
            onChangeText={setSupportSubject}
            placeholder="Short summary of the issue"
          />
          <Input
            label="Support details"
            value={supportDescription}
            onChangeText={setSupportDescription}
            multiline
            placeholder="Explain what happened and what kind of help or action is needed"
          />
          <Button
            title="Submit Report"
            loading={actionLoading === 'support'}
            onPress={handleSubmitSupport}
          />

          {recentSupportReports.length ? (
            <View style={styles.historyWrap}>
              <Text style={styles.sectionSubtitle}>Recent support cases</Text>
              {recentSupportReports.map((report) => (
                <View key={report.id} style={styles.historyCard}>
                  <Text style={styles.historyTitle}>{report.subject}</Text>
                  <Text style={styles.historyMeta}>
                    {report.category} • {formatSupportSeverity(report.severity)} • {report.status}
                  </Text>
                  <Text style={styles.historyMeta}>{report.description}</Text>
                  <Text style={styles.historyMeta}>
                    Logged {formatRelativeTime(report.createdAt)}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>
            {tracking?.activeRoute ? 'Turn-by-turn route guidance' : 'Trip route overview'}
          </Text>
          {currentRoute?.steps?.length ? (
            currentRoute.steps.slice(0, 6).map((step, index) => (
              <View key={`${step.instruction}-${index}`} style={styles.stepRow}>
                <Text style={styles.stepIndex}>{index + 1}</Text>
                <View style={styles.stepBody}>
                  <Text style={styles.stepInstruction}>{step.instruction}</Text>
                  <Text style={styles.stepMeta}>
                    {formatDistance(step.distanceKm)} • {formatDuration(step.durationMinutes)}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text style={styles.helperText}>
              Live turn guidance will appear here when routing instructions are available.
            </Text>
          )}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Request timeline</Text>
          <Text style={styles.ledgerLine}>Requested: {formatDateTime(resolvedRequest.createdAt)}</Text>
          {resolvedRequest.acceptedAt ? (
            <Text style={styles.ledgerLine}>Accepted: {formatDateTime(resolvedRequest.acceptedAt)}</Text>
          ) : null}
          {resolvedRequest.arrivedAt ? (
            <Text style={styles.ledgerLine}>Arrived: {formatDateTime(resolvedRequest.arrivedAt)}</Text>
          ) : null}
          {resolvedRequest.startedAt ? (
            <Text style={styles.ledgerLine}>Started: {formatDateTime(resolvedRequest.startedAt)}</Text>
          ) : null}
          {resolvedRequest.completedAt ? (
            <Text style={styles.ledgerLine}>Completed: {formatDateTime(resolvedRequest.completedAt)}</Text>
          ) : null}
          {resolvedRequest.rejectedAt ? (
            <Text style={styles.ledgerLine}>Rejected: {formatDateTime(resolvedRequest.rejectedAt)}</Text>
          ) : null}
          {resolvedRequest.cancelledAt ? (
            <Text style={styles.ledgerLine}>Cancelled: {formatDateTime(resolvedRequest.cancelledAt)}</Text>
          ) : null}
          {resolvedRequest.responseNote ? (
            <Text style={styles.ledgerLine}>Driver note: {resolvedRequest.responseNote}</Text>
          ) : null}
          {resolvedRequest.cancellationReason ? (
            <Text style={styles.ledgerLine}>
              Cancellation reason: {resolvedRequest.cancellationReason}
            </Text>
          ) : null}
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
  },
  heroCard: {
    backgroundColor: theme.colors.backgroundStrong,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  heroCopy: {
    flex: 1,
  },
  eyebrow: {
    color: '#9FB8D2',
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  heroTitle: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
  },
  heroSubtitle: {
    marginTop: theme.spacing.sm,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  heroBadge: {
    minWidth: 100,
    borderRadius: theme.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    padding: theme.spacing.md,
    alignSelf: 'flex-start',
  },
  heroBadgeLabel: {
    color: '#9FB8D2',
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  heroBadgeValue: {
    marginTop: 8,
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '800',
  },
  metricRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xl,
  },
  metricCard: {
    flex: 1,
    borderRadius: theme.radius.md,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    padding: theme.spacing.md,
  },
  metricValue: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 22,
    fontWeight: '800',
  },
  metricLabel: {
    marginTop: 6,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  metaGroup: {
    marginTop: theme.spacing.lg,
  },
  metaLine: {
    marginTop: 6,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.lg,
  },
  panel: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  sectionTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: theme.spacing.sm,
  },
  sectionSubtitle: {
    marginTop: theme.spacing.lg,
    marginBottom: theme.spacing.sm,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  helperText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  errorText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.danger,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  loadingCard: {
    minHeight: 180,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  loadingText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.xs,
    marginBottom: theme.spacing.md,
  },
  choiceChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  choiceChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#DCE7F9',
  },
  choiceChipText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  choiceChipTextActive: {
    color: theme.colors.primaryDark,
  },
  actionCell: {
    flex: 1,
  },
  smallActionWrap: {
    marginTop: theme.spacing.sm,
    alignSelf: 'flex-start',
  },
  historyWrap: {
    marginTop: theme.spacing.lg,
  },
  historyCard: {
    marginTop: theme.spacing.sm,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
  },
  historyTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  historyMeta: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  ratingRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    flexWrap: 'wrap',
    marginBottom: theme.spacing.md,
  },
  ratingButton: {
    minWidth: 52,
  },
  ledgerLine: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  stepRow: {
    flexDirection: 'row',
    gap: theme.spacing.md,
    paddingVertical: theme.spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  stepIndex: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: theme.colors.surfaceMuted,
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 24,
  },
  stepBody: {
    flex: 1,
  },
  stepInstruction: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  stepMeta: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  centerCard: {
    flex: 1,
    margin: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    justifyContent: 'center',
    ...theme.shadow,
  },
  centerTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 22,
    fontWeight: '700',
  },
  centerText: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  centerSpacer: {
    height: theme.spacing.lg,
  },
});
