import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import AddressSearchField from '../components/AddressSearchField';
import Button from '../components/Button';
import DriverCard from '../components/DriverCard';
import Input from '../components/Input';
import RouteMap from '../components/RouteMap';
import StatePanel from '../components/StatePanel';
import {
  SERVICE_LOCATIONS,
  getLocationByKey,
  serviceLocationToPlace,
} from '../constants/locations';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { useReliabilityContext } from '../context/ReliabilityContext';
import { RootStackParamList } from '../navigation';
import { getStoredAuthToken, previewTrip } from '../services/api';
import { getErrorMessage } from '../services/apiErrors';
import {
  estimateDriverDistanceToPickup,
  rankDriversForPickup,
} from '../services/driverMatching';
import { LocationKey, PaymentMethod, Place, TripPreview } from '../types';
import { mergeRouteCoordinates } from '../utils/geo';
import {
  formatDistance,
  formatDuration,
  formatKes,
  formatPaymentMethod,
} from '../utils/formatters';
import { getRequestActionState } from '../utils/screenState';
import { validateRideRequestForm } from '../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'RequestDriver'>;

// ── Step header ─────────────────────────────────────────────────────────────
function StepHeader({ step, title, subtitle }: { step: number; title: string; subtitle?: string }) {
  return (
    <View style={stepStyles.row}>
      <View style={stepStyles.badge}>
        <Text style={stepStyles.badgeText}>{step}</Text>
      </View>
      <View style={stepStyles.text}>
        <Text style={stepStyles.title}>{title}</Text>
        {subtitle ? <Text style={stepStyles.subtitle}>{subtitle}</Text> : null}
      </View>
    </View>
  );
}

const stepStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginBottom: theme.spacing.md,
  },
  badge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: theme.colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  badgeText: {
    color: '#fff',
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '800',
  },
  text: {
    flex: 1,
  },
  title: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 17,
    fontWeight: '800',
  },
  subtitle: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    marginTop: 2,
    lineHeight: 18,
  },
});

// ── Summary row ─────────────────────────────────────────────────────────────
function SummaryRow({
  icon,
  label,
  value,
  highlight,
}: {
  icon: React.ComponentProps<typeof Ionicons>['name'];
  label: string;
  value: string;
  highlight?: boolean;
}) {
  return (
    <View style={sumStyles.row}>
      <View style={sumStyles.iconWrap}>
        <Ionicons
          name={icon}
          size={14}
          color={highlight ? theme.colors.primary : theme.colors.textMuted}
        />
      </View>
      <Text style={sumStyles.label}>{label}</Text>
      <Text style={[sumStyles.value, highlight && sumStyles.valueHighlight]}>{value}</Text>
    </View>
  );
}

const sumStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
    gap: 10,
  },
  iconWrap: {
    width: 22,
    alignItems: 'center',
  },
  label: {
    flex: 1,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
  },
  value: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'right',
    maxWidth: '55%',
  },
  valueHighlight: {
    color: theme.colors.primary,
    fontSize: 16,
  },
});

export default function RequestDriverScreen({ navigation }: Props) {
  const { currentCustomer, drivers, createRideRequest, activeRequest } = useAppContext();
  const { network } = useReliabilityContext();

  const [pickup, setPickup] = useState<Place | null>(
    serviceLocationToPlace(SERVICE_LOCATIONS[0])
  );
  const [pickupKey, setPickupKey] = useState<LocationKey | null>(SERVICE_LOCATIONS[0].key);
  const [destination, setDestination] = useState<Place | null>(
    serviceLocationToPlace(SERVICE_LOCATIONS[3])
  );
  const [destinationKey, setDestinationKey] = useState<LocationKey | null>(
    SERVICE_LOCATIONS[3].key
  );
  const [selectedDriverId, setSelectedDriverId]   = useState('');
  const [paymentMethod, setPaymentMethod]         = useState<PaymentMethod>('cash');
  const [mpesaPhone, setMpesaPhone]               = useState(currentCustomer?.phone ?? '');
  const [pickupNotes, setPickupNotes]             = useState('');
  const [destinationNotes, setDestinationNotes]   = useState('');
  const [loading, setLoading]                     = useState(false);
  const [previewLoading, setPreviewLoading]       = useState(false);
  const [previewError, setPreviewError]           = useState<string | null>(null);
  const [tripPreview, setTripPreview]             = useState<TripPreview | null>(null);
  const [submitError, setSubmitError]             = useState<string | null>(null);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  const rankedDrivers = useMemo(
    () =>
      rankDriversForPickup(
        drivers.filter((d) => d.verificationStatus === 'verified'),
        pickup
      ),
    [drivers, pickup]
  );

  const selectedDriver =
    rankedDrivers.find((d) => d.id === selectedDriverId) ?? null;

  const requestValidation = validateRideRequestForm({
    driverId: selectedDriverId,
    pickup,
    destination,
    pickupKey,
    destinationKey,
    paymentMethod,
    mpesaPhone,
    pickupNotes,
    destinationNotes,
  });

  const actionState = getRequestActionState({
    loading,
    previewLoading,
    isInternetReachable: network.isInternetReachable,
    isBackendReachable: network.isBackendReachable,
    validationError: requestValidation.formError,
  });

  useEffect(() => {
    setMpesaPhone(currentCustomer?.phone ?? '');
  }, [currentCustomer?.phone]);

  useEffect(() => {
    let active = true;

    async function loadPreview() {
      if (!selectedDriver || !pickup || !destination) {
        if (active) {
          setTripPreview(null);
          setPreviewError(null);
          setPreviewLoading(false);
        }
        return;
      }
      try {
        setPreviewLoading(true);
        setPreviewError(null);
        const token = await getStoredAuthToken();
        if (!token) throw new Error('Session expired. Please sign in again.');
        const response = await previewTrip(
          {
            driverId: selectedDriver.id,
            pickup,
            destination,
            pickupKey: pickupKey ?? undefined,
            destinationKey: destinationKey ?? undefined,
            paymentMethod,
            mpesaPhone: paymentMethod === 'mpesa' ? mpesaPhone : undefined,
          },
          token
        );
        if (active) setTripPreview(response.preview);
      } catch (error) {
        if (active) {
          setTripPreview(null);
          setPreviewError(getErrorMessage(error));
        }
      } finally {
        if (active) setPreviewLoading(false);
      }
    }

    void loadPreview();
    return () => { active = false; };
  }, [
    destination,
    destinationKey,
    mpesaPhone,
    paymentMethod,
    pickup,
    pickupKey,
    previewRefreshKey,
    selectedDriver,
  ]);

  async function handleCreateRequest() {
    setSubmitError(null);
    if (!requestValidation.isValid) {
      setSubmitError(requestValidation.formError ?? 'Review the trip details and try again.');
      return;
    }
    try {
      setLoading(true);
      const request = await createRideRequest(requestValidation.normalized);
      navigation.replace('DriverMatch', { requestId: request.id });
    } catch (error) {
      setSubmitError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  function handlePickupSelect(place: Place | null) {
    setPickup(place);
    setPickupKey(null);
  }

  function handleDestinationSelect(place: Place | null) {
    setDestination(place);
    setDestinationKey(null);
  }

  function handleQuickPickup(locationKey: LocationKey) {
    const location = getLocationByKey(locationKey);
    if (!location) return;
    setPickup(serviceLocationToPlace(location));
    setPickupKey(location.key);
  }

  function handleQuickDestination(locationKey: LocationKey) {
    const location = getLocationByKey(locationKey);
    if (!location) return;
    setDestination(serviceLocationToPlace(location));
    setDestinationKey(location.key);
  }

  const routePoints =
    pickup && destination
      ? tripPreview
        ? mergeRouteCoordinates(
            tripPreview.driverToPickup.coordinates,
            tripPreview.tripRoute.coordinates
          )
        : [pickup.coordinates, destination.coordinates]
      : [];

  // ── Active request guard ──────────────────────────────────────────────────
  if (activeRequest) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerWrap}>
          <StatePanel
            title="You already have an active request"
            description="Finish or close the current trip before requesting another driver."
            actionLabel="Open Active Trip"
            onAction={() =>
              navigation.replace('DriverMatch', { requestId: activeRequest.id })
            }
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Page header ─────────────────────────────────────────────── */}
        <View style={styles.pageHeader}>
          <Text style={styles.pageEyebrow}>Services</Text>
          <Text style={styles.pageTitle}>Book a Driver</Text>
          <Text style={styles.pageSubtitle}>
            Set your route, choose a driver, and send a request — all in one flow.
          </Text>
        </View>

        {/* ── Step 1: Route ────────────────────────────────────────────── */}
        <View style={styles.card}>
          <StepHeader
            step={1}
            title="Set your route"
            subtitle="Enter pickup and drop-off addresses or tap a service zone."
          />

          <AddressSearchField
            label="Pickup address"
            placeholder="Search pickup address in Nairobi"
            helperText="Type an address or use your current location."
            value={pickup}
            onSelect={handlePickupSelect}
            allowCurrentLocation
          />
          <View style={styles.zoneRow}>
            {SERVICE_LOCATIONS.map((loc) => (
              <Pressable
                key={`p-${loc.key}`}
                onPress={() => handleQuickPickup(loc.key)}
                style={[
                  styles.zoneChip,
                  pickupKey === loc.key && styles.zoneChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.zoneChipText,
                    pickupKey === loc.key && styles.zoneChipTextActive,
                  ]}
                >
                  {loc.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <AddressSearchField
            label="Destination address"
            placeholder="Search destination address in Nairobi"
            helperText="Tap a common service zone below as a shortcut."
            value={destination}
            onSelect={handleDestinationSelect}
            focusCoordinates={pickup?.coordinates}
          />
          <View style={styles.zoneRow}>
            {SERVICE_LOCATIONS.map((loc) => (
              <Pressable
                key={`d-${loc.key}`}
                onPress={() => handleQuickDestination(loc.key)}
                style={[
                  styles.zoneChip,
                  destinationKey === loc.key && styles.zoneChipActive,
                ]}
              >
                <Text
                  style={[
                    styles.zoneChipText,
                    destinationKey === loc.key && styles.zoneChipTextActive,
                  ]}
                >
                  {loc.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Input
            label="Pickup notes"
            value={pickupNotes}
            onChangeText={setPickupNotes}
            placeholder="Gate, building, or security details"
          />
          <Input
            label="Destination notes"
            value={destinationNotes}
            onChangeText={setDestinationNotes}
            placeholder="Parking bay, visitor instructions, or handover notes"
          />
        </View>

        {/* ── Step 2: Payment ──────────────────────────────────────────── */}
        <View style={styles.card}>
          <StepHeader
            step={2}
            title="Payment method"
            subtitle="Cash is default. M-Pesa requires a valid Kenyan phone number."
          />

          {(['cash', 'mpesa'] as PaymentMethod[]).map((method) => {
            const isSelected = paymentMethod === method;
            return (
              <Pressable
                key={method}
                onPress={() => setPaymentMethod(method)}
                style={[styles.paymentOption, isSelected && styles.paymentOptionActive]}
              >
                <View
                  style={[
                    styles.paymentRadio,
                    isSelected && styles.paymentRadioActive,
                  ]}
                >
                  {isSelected ? <View style={styles.paymentRadioDot} /> : null}
                </View>
                <View style={styles.paymentOptionText}>
                  <Text
                    style={[
                      styles.paymentOptionTitle,
                      isSelected && styles.paymentOptionTitleActive,
                    ]}
                  >
                    {formatPaymentMethod(method)}
                  </Text>
                  <Text style={styles.paymentOptionSub}>
                    {method === 'cash'
                      ? 'Driver collects cash on completion'
                      : 'Send M-Pesa STK push and verify'}
                  </Text>
                </View>
                {isSelected ? (
                  <Ionicons
                    name="checkmark-circle"
                    size={20}
                    color={theme.colors.primary}
                  />
                ) : null}
              </Pressable>
            );
          })}

          {paymentMethod === 'mpesa' ? (
            <Input
              label="M-Pesa payment phone"
              helperText="The Kenyan number that will receive the STK push prompt."
              value={mpesaPhone}
              onChangeText={setMpesaPhone}
              keyboardType="phone-pad"
              placeholder="0712 345 678"
              errorText={requestValidation.fieldErrors.mpesaPhone}
            />
          ) : null}
        </View>

        {/* ── Step 3: Route map ────────────────────────────────────────── */}
        <View style={styles.card}>
          <StepHeader
            step={3}
            title="Route preview"
            subtitle={
              tripPreview
                ? `Driver ETA ${formatDuration(tripPreview.driverEtaMinutes)} · Trip ${formatDuration(tripPreview.estimatedDurationMinutes)}`
                : 'Select a driver to load the live route preview.'
            }
          />

          {pickup && destination ? (
            <View style={styles.mapWrap}>
              <RouteMap
                points={routePoints}
                pickup={pickup}
                destination={destination}
                movingPoint={selectedDriver?.currentLocation}
                movingLabel={selectedDriver?.fullName ?? 'Driver'}
                height={260}
              />
            </View>
          ) : (
            <StatePanel
              compact
              title="Route preview unavailable"
              description="Select both a pickup and destination address to render the route."
            />
          )}

          {previewError ? (
            <View style={styles.mapNote}>
              <StatePanel
                compact
                variant={
                  network.isInternetReachable === false ||
                  network.isBackendReachable === false
                    ? 'offline'
                    : 'error'
                }
                title="Route preview unavailable"
                description={previewError}
                actionLabel="Retry Preview"
                onAction={() => setPreviewRefreshKey((v) => v + 1)}
              />
            </View>
          ) : null}

          {previewLoading ? (
            <Text style={styles.mapHelper}>Refreshing live route preview…</Text>
          ) : !previewError && !tripPreview ? (
            <Text style={styles.mapHelper}>
              Address search uses live geocoding. Nairobi service zones are always available as a fallback.
            </Text>
          ) : null}
        </View>

        {/* ── Step 4: Choose driver ────────────────────────────────────── */}
        <View style={styles.card}>
          <StepHeader
            step={4}
            title="Choose a driver"
            subtitle="Drivers are ranked by proximity, pricing, and experience."
          />

          {rankedDrivers.length === 0 ? (
            <StatePanel
              title="No available drivers"
              description="Ask a driver to switch availability on, or try again later."
            />
          ) : (
            rankedDrivers.map((driver) => {
              const distToPickup = estimateDriverDistanceToPickup(driver, pickup);
              const zone = getLocationByKey(driver.locationKey);
              return (
                <DriverCard
                  key={driver.id}
                  driver={driver}
                  selected={driver.id === selectedDriverId}
                  onPress={() => setSelectedDriverId(driver.id)}
                  actionLabel={
                    driver.id === selectedDriverId
                      ? 'Selected for request'
                      : 'Tap to select'
                  }
                  subtitle={
                    distToPickup !== null
                      ? `${formatDistance(distToPickup)} from pickup${driver.currentLocation ? ' · Live GPS' : ''}`
                      : `Based in ${zone?.name}${driver.currentLocation ? ' · Live GPS' : ''}`
                  }
                />
              );
            })
          )}
        </View>

        {/* ── Step 5: Review & send ─────────────────────────────────────── */}
        <View style={styles.card}>
          <StepHeader
            step={5}
            title="Review & send"
            subtitle="Confirm your details before the driver receives your request."
          />

          <View style={styles.summaryGrid}>
            <SummaryRow
              icon="person-outline"
              label="Customer"
              value={currentCustomer?.fullName ?? '—'}
            />
            <SummaryRow
              icon="car-outline"
              label="Vehicle"
              value={
                currentCustomer
                  ? `${currentCustomer.vehicle.makeModel} · ${currentCustomer.vehicle.plateNumber}`
                  : '—'
              }
            />
            <SummaryRow
              icon="cash-outline"
              label="Payment"
              value={formatPaymentMethod(paymentMethod)}
            />
            {paymentMethod === 'mpesa' ? (
              <SummaryRow
                icon="phone-portrait-outline"
                label="M-Pesa phone"
                value={mpesaPhone || 'Enter phone number'}
              />
            ) : null}
            <SummaryRow
              icon="navigate-circle-outline"
              label="Driver"
              value={selectedDriver?.fullName ?? 'Choose from Step 4'}
            />
            <SummaryRow
              icon="location-outline"
              label="Pickup"
              value={pickup?.name ?? 'Select pickup'}
            />
            <SummaryRow
              icon="flag-outline"
              label="Drop-off"
              value={destination?.name ?? 'Select destination'}
            />
            <SummaryRow
              icon="pricetag-outline"
              label="Quote"
              value={tripPreview ? formatKes(tripPreview.amountKes) : 'Pending preview'}
              highlight
            />
            <SummaryRow
              icon="resize-outline"
              label="Distance"
              value={
                tripPreview ? formatDistance(tripPreview.tripDistanceKm) : 'Pending'
              }
            />
            <SummaryRow
              icon="time-outline"
              label="Driver ETA"
              value={
                tripPreview
                  ? formatDuration(tripPreview.driverEtaMinutes)
                  : 'Pending'
              }
            />
            <SummaryRow
              icon="hourglass-outline"
              label="Trip duration"
              value={
                tripPreview
                  ? formatDuration(tripPreview.estimatedDurationMinutes)
                  : 'Pending'
              }
            />
          </View>

          {/* Error / notice */}
          {submitError || actionState.notice ? (
            <View
              style={[
                styles.noticeCard,
                submitError ? styles.noticeCardError : styles.noticeCardInfo,
              ]}
            >
              <Ionicons
                name={submitError ? 'alert-circle-outline' : 'information-circle-outline'}
                size={16}
                color={submitError ? theme.colors.danger : theme.colors.primary}
              />
              <Text
                style={[
                  styles.noticeText,
                  submitError ? styles.noticeTextError : styles.noticeTextInfo,
                ]}
              >
                {submitError ?? actionState.notice}
              </Text>
            </View>
          ) : null}

          <View style={styles.submitSpacer} />
          <Button
            title="Send Request & Open Tracking"
            loading={loading}
            onPress={handleCreateRequest}
            disabled={actionState.disabled}
          />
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
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.lg,
    paddingBottom: 110,
  },
  centerWrap: {
    flex: 1,
    margin: theme.spacing.xl,
    justifyContent: 'center',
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
    lineHeight: 20,
  },

  // ── Section card ──────────────────────────────────────────────────────────
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },

  // ── Zone chips ────────────────────────────────────────────────────────────
  zoneRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginTop: -2,
    marginBottom: theme.spacing.md,
  },
  zoneChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  zoneChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#EEF3FB',
  },
  zoneChipText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  zoneChipTextActive: {
    color: theme.colors.primary,
  },

  // ── Payment options ───────────────────────────────────────────────────────
  paymentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: theme.radius.md,
    borderWidth: 1.5,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
    marginBottom: 10,
  },
  paymentOptionActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#EEF3FB',
  },
  paymentRadio: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: theme.colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  paymentRadioActive: {
    borderColor: theme.colors.primary,
  },
  paymentRadioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: theme.colors.primary,
  },
  paymentOptionText: {
    flex: 1,
  },
  paymentOptionTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  paymentOptionTitleActive: {
    color: theme.colors.primary,
  },
  paymentOptionSub: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 3,
  },

  // ── Map ───────────────────────────────────────────────────────────────────
  mapWrap: {
    borderRadius: theme.radius.md,
    overflow: 'hidden',
    marginBottom: theme.spacing.sm,
  },
  mapNote: {
    marginTop: theme.spacing.sm,
  },
  mapHelper: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },

  // ── Summary grid ──────────────────────────────────────────────────────────
  summaryGrid: {
    marginBottom: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
  },

  // ── Notice card ───────────────────────────────────────────────────────────
  noticeCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
  },
  noticeCardError: {
    backgroundColor: '#FFF4F1',
    borderColor: '#FECACA',
  },
  noticeCardInfo: {
    backgroundColor: '#EEF3FB',
    borderColor: '#BFDBFE',
  },
  noticeText: {
    flex: 1,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  noticeTextError: {
    color: theme.colors.danger,
  },
  noticeTextInfo: {
    color: theme.colors.primaryDark,
  },

  submitSpacer: {
    height: 4,
  },
});
