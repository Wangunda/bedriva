import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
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

export default function RequestDriverScreen({ navigation }: Props) {
  const { currentCustomer, drivers, createRideRequest, activeRequest } = useAppContext();
  const { network } = useReliabilityContext();
  const [pickup, setPickup] = useState<Place | null>(serviceLocationToPlace(SERVICE_LOCATIONS[0]));
  const [pickupKey, setPickupKey] = useState<LocationKey | null>(SERVICE_LOCATIONS[0].key);
  const [destination, setDestination] = useState<Place | null>(
    serviceLocationToPlace(SERVICE_LOCATIONS[3])
  );
  const [destinationKey, setDestinationKey] = useState<LocationKey | null>(
    SERVICE_LOCATIONS[3].key
  );
  const [selectedDriverId, setSelectedDriverId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [mpesaPhone, setMpesaPhone] = useState(currentCustomer?.phone ?? '');
  const [pickupNotes, setPickupNotes] = useState('');
  const [destinationNotes, setDestinationNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [tripPreview, setTripPreview] = useState<TripPreview | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  const rankedDrivers = useMemo(
    () =>
      rankDriversForPickup(
        drivers.filter((driver) => driver.verificationStatus === 'verified'),
        pickup
      ),
    [drivers, pickup]
  );
  const selectedDriver = rankedDrivers.find((driver) => driver.id === selectedDriverId) ?? null;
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

        if (!token) {
          throw new Error('Session expired. Please sign in again.');
        }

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

        if (active) {
          setTripPreview(response.preview);
        }
      } catch (error) {
        if (active) {
          setTripPreview(null);
          setPreviewError(getErrorMessage(error));
        }
      } finally {
        if (active) {
          setPreviewLoading(false);
        }
      }
    }

    void loadPreview();

    return () => {
      active = false;
    };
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

    if (!location) {
      return;
    }

    setPickup(serviceLocationToPlace(location));
    setPickupKey(location.key);
  }

  function handleQuickDestination(locationKey: LocationKey) {
    const location = getLocationByKey(locationKey);

    if (!location) {
      return;
    }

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

  if (activeRequest) {
    return (
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.centerCard}>
          <StatePanel
            title="You already have an active request"
            description="Finish or close the current trip before requesting another driver."
            actionLabel="Open Active Trip"
            onAction={() => navigation.replace('DriverMatch', { requestId: activeRequest.id })}
          />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerCard}>
          <Text style={styles.eyebrow}>Driver Request</Text>
          <Text style={styles.title}>Book a designated driver for your car</Text>
          <Text style={styles.subtitle}>
            Search real addresses, use your current location, compare driver ETA, and review
            the live route before sending a trip request for driver approval.
          </Text>
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Pickup and destination</Text>
          <AddressSearchField
            label="Pickup address"
            placeholder="Search pickup address in Nairobi"
            helperText="Type an address or use your current location."
            value={pickup}
            onSelect={handlePickupSelect}
            allowCurrentLocation
          />
          <View style={styles.quickChipRow}>
            {SERVICE_LOCATIONS.map((location) => (
              <Pressable
                key={`pickup-${location.key}`}
                onPress={() => handleQuickPickup(location.key)}
                style={[
                  styles.quickChip,
                  pickupKey === location.key ? styles.quickChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.quickChipText,
                    pickupKey === location.key ? styles.quickChipTextActive : null,
                  ]}
                >
                  {location.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <AddressSearchField
            label="Destination address"
            placeholder="Search destination address in Nairobi"
            helperText="You can also tap one of the common Bedriva service zones below."
            value={destination}
            onSelect={handleDestinationSelect}
            focusCoordinates={pickup?.coordinates}
          />
          <View style={styles.quickChipRow}>
            {SERVICE_LOCATIONS.map((location) => (
              <Pressable
                key={`destination-${location.key}`}
                onPress={() => handleQuickDestination(location.key)}
                style={[
                  styles.quickChip,
                  destinationKey === location.key ? styles.quickChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.quickChipText,
                    destinationKey === location.key ? styles.quickChipTextActive : null,
                  ]}
                >
                  {location.name}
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

          <Text style={styles.sectionTitle}>Payment method</Text>
          <View style={styles.paymentRow}>
            {(['cash', 'mpesa'] as PaymentMethod[]).map((method) => (
              <Pressable
                key={method}
                onPress={() => setPaymentMethod(method)}
                style={[
                  styles.paymentChip,
                  paymentMethod === method ? styles.paymentChipActive : null,
                ]}
              >
                <Text
                  style={[
                    styles.paymentChipTitle,
                    paymentMethod === method ? styles.paymentChipTitleActive : null,
                  ]}
                >
                  {formatPaymentMethod(method)}
                </Text>
                <Text
                  style={[
                    styles.paymentChipText,
                    paymentMethod === method ? styles.paymentChipTextActive : null,
                  ]}
                >
                  {method === 'cash'
                    ? 'Driver collects cash on completion'
                    : 'Send an M-Pesa prompt and verify payment'}
                </Text>
              </Pressable>
            ))}
          </View>

          {paymentMethod === 'mpesa' ? (
            <Input
              label="M-Pesa payment phone"
              helperText="Use the Kenyan number that will receive the STK push prompt."
              value={mpesaPhone}
              onChangeText={setMpesaPhone}
              keyboardType="phone-pad"
              placeholder="0712 345 678"
              errorText={requestValidation.fieldErrors.mpesaPhone}
            />
          ) : null}
        </View>

        <View style={styles.mapCard}>
          <Text style={styles.sectionTitle}>Route preview</Text>
          {pickup && destination ? (
            <RouteMap
              points={routePoints}
              pickup={pickup}
              destination={destination}
              movingPoint={selectedDriver?.currentLocation}
              movingLabel={selectedDriver?.fullName ?? 'Driver'}
              height={280}
            />
          ) : (
            <StatePanel
              compact
              title="Route preview unavailable"
              description="Select both a pickup and destination address to render the route."
            />
          )}

          {previewError ? (
            <View style={styles.mapStateWrap}>
              <StatePanel
                compact
                variant={
                  network.isInternetReachable === false || network.isBackendReachable === false
                    ? 'offline'
                    : 'error'
                }
                title="Route preview unavailable"
                description={previewError}
                actionLabel="Retry Preview"
                onAction={() => setPreviewRefreshKey((value) => value + 1)}
              />
            </View>
          ) : (
            <Text style={styles.mapHelper}>
              {tripPreview
                ? `Driver ETA ${formatDuration(
                    tripPreview.driverEtaMinutes
                  )}. Trip duration ${formatDuration(
                    tripPreview.estimatedDurationMinutes
                  )}.`
                : 'Address search uses live geocoding when the map provider is configured. Nairobi service zones remain available as a fallback.'}
            </Text>
          )}

          {previewLoading ? (
            <Text style={styles.mapHelper}>Refreshing live route preview...</Text>
          ) : null}
        </View>

        <View style={styles.panel}>
          <Text style={styles.sectionTitle}>Available drivers</Text>
          <Text style={styles.helperText}>
            Drivers are ranked by live proximity, pricing, and experience when a pickup point is
            available.
          </Text>
          {rankedDrivers.length === 0 ? (
            <StatePanel
              title="No available drivers"
              description="Ask a driver to switch availability on, or try again later."
            />
          ) : (
            rankedDrivers.map((driver) => {
              const distanceToPickup = estimateDriverDistanceToPickup(driver, pickup);
              const serviceZone = getLocationByKey(driver.locationKey);

              return (
                <DriverCard
                  key={driver.id}
                  driver={driver}
                  selected={driver.id === selectedDriverId}
                  onPress={() => setSelectedDriverId(driver.id)}
                  actionLabel={
                    driver.id === selectedDriverId ? 'Selected for request' : 'Tap to request'
                  }
                  subtitle={
                    distanceToPickup !== null
                      ? `${formatDistance(distanceToPickup)} from pickup. ${
                          driver.currentLocation ? 'Live GPS active.' : `Based in ${serviceZone?.name}.`
                        }`
                      : `Based in ${serviceZone?.name}. ${
                          driver.currentLocation ? 'Live GPS active.' : ''
                        }`
                  }
                />
              );
            })
          )}
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.sectionTitle}>Request summary</Text>
          <Text style={styles.summaryLine}>Customer: {currentCustomer?.fullName}</Text>
          <Text style={styles.summaryLine}>
            Vehicle: {currentCustomer?.vehicle.makeModel} • {currentCustomer?.vehicle.plateNumber}
          </Text>
          <Text style={styles.summaryLine}>
            Payment method: {formatPaymentMethod(paymentMethod)}
          </Text>
          {paymentMethod === 'mpesa' ? (
            <Text style={styles.summaryLine}>
              M-Pesa phone: {mpesaPhone || 'Enter the payment phone number'}
            </Text>
          ) : null}
          <Text style={styles.summaryLine}>
            Selected driver: {selectedDriver?.fullName ?? 'Choose one from the list'}
          </Text>
          <Text style={styles.summaryLine}>
            Workflow: Driver must accept before the trip can begin.
          </Text>
          <Text style={styles.summaryLine}>Pickup: {pickup?.name ?? 'Select pickup address'}</Text>
          <Text style={styles.summaryLine}>
            Destination: {destination?.name ?? 'Select destination address'}
          </Text>
          <Text style={styles.summaryLine}>
            Quote: {tripPreview ? formatKes(tripPreview.amountKes) : 'Pending route preview'}
          </Text>
          <Text style={styles.summaryLine}>
            Trip distance:{' '}
            {tripPreview ? formatDistance(tripPreview.tripDistanceKm) : 'Pending route preview'}
          </Text>
          <Text style={styles.summaryLine}>
            Driver ETA:{' '}
            {tripPreview ? formatDuration(tripPreview.driverEtaMinutes) : 'Pending route preview'}
          </Text>
          <Text style={styles.summaryLine}>
            Estimated duration:{' '}
            {tripPreview
              ? formatDuration(tripPreview.estimatedDurationMinutes)
              : 'Pending route preview'}
          </Text>
          {submitError || actionState.notice ? (
            <View style={styles.requestIssueCard}>
              <Text style={styles.requestIssueTitle}>
                {submitError ? 'Request issue' : 'Ready check'}
              </Text>
              <Text style={styles.requestIssueText}>{submitError ?? actionState.notice}</Text>
            </View>
          ) : null}
          <View style={styles.summarySpacer} />
          <Button
            title="Send Request and Open Tracking"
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
    lineHeight: 34,
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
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
  quickChipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.sm,
    marginTop: -4,
    marginBottom: theme.spacing.md,
  },
  quickChip: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  quickChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#DCE7F9',
  },
  quickChipText: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  quickChipTextActive: {
    color: theme.colors.primaryDark,
  },
  helperText: {
    marginBottom: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  paymentRow: {
    marginBottom: theme.spacing.md,
    gap: theme.spacing.sm,
  },
  paymentChip: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    padding: theme.spacing.md,
  },
  paymentChipActive: {
    borderColor: theme.colors.primary,
    backgroundColor: '#DCE7F9',
  },
  paymentChipTitle: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  paymentChipTitleActive: {
    color: theme.colors.primaryDark,
  },
  paymentChipText: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  paymentChipTextActive: {
    color: theme.colors.primaryDark,
  },
  mapCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    ...theme.shadow,
  },
  mapHelper: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  mapStateWrap: {
    marginTop: theme.spacing.sm,
  },
  summaryCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  summaryLine: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  requestIssueCard: {
    marginTop: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: '#DCE7F9',
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
  },
  requestIssueTitle: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  requestIssueText: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  summarySpacer: {
    height: theme.spacing.lg,
  },
  centerCard: {
    flex: 1,
    margin: theme.spacing.xl,
    justifyContent: 'center',
  },
});
