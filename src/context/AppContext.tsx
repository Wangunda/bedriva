import React, { createContext, ReactNode, useContext, useEffect, useRef, useState } from 'react';
import * as Location from 'expo-location';
import {
  AdminProfile,
  BootstrapPayload,
  CustomerProfile,
  CustomerProfileUpdate,
  CustomerRegistrationInput,
  DriverProfile,
  DriverVerificationUpdateInput,
  DriverProfileUpdate,
  DriverRegistrationInput,
  EmailAlert,
  LoginInput,
  PaymentRecord,
  PayoutRecord,
  PayoutUpdateInput,
  ReviewInput,
  ReviewRecord,
  RideRequest,
  RideRequestInput,
  Session,
  SupportReport,
  SupportReportInput,
  SupportReportStatus,
  TripShareInput,
  TripShareRecord,
} from '../types';
import {
  acceptRideRequest as acceptRideRequestRequest,
  cancelRideRequest as cancelRideRequestRequest,
  clearStoredAuthToken,
  createSupportReport as createSupportReportRequest,
  completePaidRide as completePaidRideRequest,
  markDriverArrived as markDriverArrivedRequest,
  completeRideWithCash as completeRideWithCashRequest,
  createRideRequest as createRideRequestRequest,
  fetchBootstrap,
  getStoredAuthToken,
  initiateMpesaPayment as initiateMpesaPaymentRequest,
  login as loginRequest,
  logout as logoutRequest,
  markRideInProgress as markRideInProgressRequest,
  rejectRideRequest as rejectRideRequestRequest,
  registerPushToken as registerPushTokenRequest,
  registerCustomer as registerCustomerRequest,
  registerDriver as registerDriverRequest,
  revokeTripShare as revokeTripShareRequest,
  shareTrip as shareTripRequest,
  storeAuthToken,
  submitRideReview as submitRideReviewRequest,
  toggleDriverAvailability as toggleDriverAvailabilityRequest,
  updateDriverVerification as updateDriverVerificationRequest,
  updatePayoutStatus as updatePayoutStatusRequest,
  updateSupportReportStatus as updateSupportReportStatusRequest,
  retryAlertDelivery as retryAlertDeliveryRequest,
  unregisterPushToken as unregisterPushTokenRequest,
  updateDriverLocation as updateDriverLocationRequest,
  updateCustomerProfile as updateCustomerProfileRequest,
  updateDriverProfile as updateDriverProfileRequest,
  verifyRidePayment as verifyRidePaymentRequest,
} from '../services/api';
import { trackEvent } from '../services/analytics';
import {
  stopDriverBackgroundLocationUpdates,
  syncDriverBackgroundLocationUpdates,
} from '../services/backgroundDriverLocation';
import { recordError } from '../services/errorMonitoring';
import { registerForPushNotificationsAsync } from '../services/pushNotifications';

function createEmptyState(): BootstrapPayload {
  return {
    session: null,
    admins: [],
    customers: [],
    drivers: [],
    requests: [],
    payments: [],
    payouts: [],
    reviews: [],
    tripShares: [],
    supportReports: [],
    alerts: [],
    currentAdmin: null,
    currentCustomer: null,
    currentDriver: null,
  };
}

function normalizeBootstrapPayload(bootstrap?: Partial<BootstrapPayload> | null): BootstrapPayload {
  const emptyState = createEmptyState();

  return {
    ...emptyState,
    ...bootstrap,
    admins: Array.isArray(bootstrap?.admins) ? bootstrap.admins : emptyState.admins,
    customers: Array.isArray(bootstrap?.customers) ? bootstrap.customers : emptyState.customers,
    drivers: Array.isArray(bootstrap?.drivers) ? bootstrap.drivers : emptyState.drivers,
    requests: Array.isArray(bootstrap?.requests) ? bootstrap.requests : emptyState.requests,
    payments: Array.isArray(bootstrap?.payments) ? bootstrap.payments : emptyState.payments,
    payouts: Array.isArray(bootstrap?.payouts) ? bootstrap.payouts : emptyState.payouts,
    reviews: Array.isArray(bootstrap?.reviews) ? bootstrap.reviews : emptyState.reviews,
    tripShares: Array.isArray(bootstrap?.tripShares) ? bootstrap.tripShares : emptyState.tripShares,
    supportReports: Array.isArray(bootstrap?.supportReports)
      ? bootstrap.supportReports
      : emptyState.supportReports,
    alerts: Array.isArray(bootstrap?.alerts) ? bootstrap.alerts : emptyState.alerts,
    currentAdmin: bootstrap?.currentAdmin ?? emptyState.currentAdmin,
    currentCustomer: bootstrap?.currentCustomer ?? emptyState.currentCustomer,
    currentDriver: bootstrap?.currentDriver ?? emptyState.currentDriver,
  };
}

function isOpenRequestStatus(status: RideRequest['status']) {
  return status !== 'completed' && status !== 'rejected' && status !== 'cancelled';
}

type AppContextValue = {
  isHydrated: boolean;
  session: Session | null;
  admins: AdminProfile[];
  customers: CustomerProfile[];
  drivers: DriverProfile[];
  requests: RideRequest[];
  payments: PaymentRecord[];
  payouts: PayoutRecord[];
  reviews: ReviewRecord[];
  tripShares: TripShareRecord[];
  supportReports: SupportReport[];
  alerts: EmailAlert[];
  currentAdmin: AdminProfile | null;
  currentCustomer: CustomerProfile | null;
  currentDriver: DriverProfile | null;
  activeRequest: RideRequest | null;
  registerCustomer: (input: CustomerRegistrationInput) => Promise<void>;
  registerDriver: (input: DriverRegistrationInput) => Promise<void>;
  login: (input: LoginInput) => Promise<void>;
  logout: () => Promise<void>;
  updateCustomerProfile: (input: CustomerProfileUpdate) => Promise<void>;
  updateDriverProfile: (input: DriverProfileUpdate) => Promise<void>;
  createRideRequest: (input: RideRequestInput) => Promise<RideRequest>;
  acceptRideRequest: (requestId: string) => Promise<void>;
  rejectRideRequest: (requestId: string, reason: string) => Promise<void>;
  markDriverArrived: (requestId: string) => Promise<void>;
  markRideInProgress: (requestId: string) => Promise<void>;
  initiateMpesaPayment: (requestId: string, phone?: string) => Promise<void>;
  verifyRidePayment: (requestId: string) => Promise<void>;
  cancelRideRequest: (requestId: string, reason: string) => Promise<void>;
  completePaidRide: (requestId: string) => Promise<void>;
  completeRideWithCash: (requestId: string) => Promise<void>;
  submitRideReview: (requestId: string, input: ReviewInput) => Promise<void>;
  shareTrip: (requestId: string, input: TripShareInput) => Promise<void>;
  revokeTripShare: (requestId: string, shareId: string) => Promise<void>;
  createSupportReport: (input: SupportReportInput) => Promise<void>;
  updateDriverVerification: (
    driverId: string,
    input: DriverVerificationUpdateInput
  ) => Promise<void>;
  updateSupportReportStatus: (reportId: string, status: SupportReportStatus) => Promise<void>;
  updatePayoutStatus: (payoutId: string, input: PayoutUpdateInput) => Promise<void>;
  retryAlertDelivery: (alertId: string) => Promise<void>;
  toggleDriverAvailability: (available: boolean) => Promise<void>;
  refreshState: () => Promise<void>;
  getDriverById: (driverId: string) => DriverProfile | undefined;
  getRequestById: (requestId: string) => RideRequest | undefined;
  getPaymentByRequestId: (requestId: string) => PaymentRecord | undefined;
  getPayoutByRequestId: (requestId: string) => PayoutRecord | undefined;
  getReviewByRequestId: (requestId: string) => ReviewRecord | undefined;
  getTripSharesByRequestId: (requestId: string) => TripShareRecord[];
  getSupportReportsByRequestId: (requestId: string) => SupportReport[];
};

const AppContext = createContext<AppContextValue | undefined>(undefined);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BootstrapPayload>(createEmptyState());
  const [isHydrated, setIsHydrated] = useState(false);
  const pushTokenRef = useRef<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function hydrate() {
      try {
        const token = await getStoredAuthToken();

        if (!token) {
          if (mounted) {
            setState(createEmptyState());
            setIsHydrated(true);
          }
          return;
        }

        const bootstrap = await fetchBootstrap(token);

        if (mounted) {
          setState(normalizeBootstrapPayload(bootstrap));
          setIsHydrated(true);
        }
      } catch (error) {
        await clearStoredAuthToken();
        void recordError(error, {
          source: 'app.hydrate',
          fatal: false,
        });

        if (mounted) {
          setState(createEmptyState());
          setIsHydrated(true);
        }
      }
    }

    hydrate();

    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    async function syncPushRegistration() {
      if (!isHydrated || !state.session) {
        return;
      }

      try {
        const authToken = await getStoredAuthToken();

        if (!authToken || !active) {
          return;
        }

        const pushToken = await registerForPushNotificationsAsync();

        if (!pushToken || !active) {
          return;
        }

        pushTokenRef.current = pushToken;

        await registerPushTokenRequest(
          {
            token: pushToken,
            platform: 'expo',
            deviceLabel: state.session.role,
          },
          authToken
        );
      } catch (error) {
        void recordError(error, {
          source: 'push.registration',
          fatal: false,
        });
      }
    }

    void syncPushRegistration();

    return () => {
      active = false;
    };
  }, [isHydrated, state.session?.role, state.session?.userId]);

  useEffect(() => {
    let mounted = true;
    let subscription: Location.LocationSubscription | null = null;

    async function syncDriverLocation(position: Pick<Location.LocationObjectCoords, 'latitude' | 'longitude' | 'heading' | 'speed'>) {
      try {
        const token = await getStoredAuthToken();

        if (!token || !mounted) {
          return;
        }

        const driver = await updateDriverLocationRequest(
          {
            coordinates: {
              latitude: position.latitude,
              longitude: position.longitude,
            },
            heading: position.heading ?? null,
            speedKph:
              position.speed === null || position.speed === undefined
                ? null
                : Math.max(position.speed, 0) * 3.6,
          },
          token
        );

        if (!mounted) {
          return;
        }

        const localLiveLocation = {
          latitude: position.latitude,
          longitude: position.longitude,
          heading: position.heading ?? null,
          speedKph:
            position.speed === null || position.speed === undefined
              ? null
              : Math.max(position.speed, 0) * 3.6,
          updatedAt: new Date().toISOString(),
        };

        if (!driver) {
          setState((current) => {
            if (!current.currentDriver) {
              return current;
            }

            const locallyUpdatedDriver = {
              ...current.currentDriver,
              currentLocation: localLiveLocation,
            };

            return {
              ...current,
              drivers: current.drivers.map((entry) =>
                entry.id === locallyUpdatedDriver.id ? locallyUpdatedDriver : entry
              ),
              currentDriver: locallyUpdatedDriver,
            };
          });
          return;
        }

        setState((current) => ({
          ...current,
          drivers: current.drivers.map((entry) => (entry.id === driver.id ? driver : entry)),
          currentDriver: current.currentDriver?.id === driver.id ? driver : current.currentDriver,
        }));
      } catch (error) {
        void recordError(error, {
          source: 'driver.location.sync',
          fatal: false,
        });
      }
    }

    async function startLocationTracking() {
      if (!isHydrated || state.session?.role !== 'driver' || !state.currentDriver) {
        return;
      }

      try {
        const permission = await Location.requestForegroundPermissionsAsync();

        if (!permission.granted) {
          return;
        }

        const initialPosition = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });
        await syncDriverLocation(initialPosition.coords);

        subscription = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.Balanced,
            timeInterval: 8000,
            distanceInterval: 20,
          },
          (position) => {
            void syncDriverLocation(position.coords);
          }
        );
      } catch (error) {
        void recordError(error, {
          source: 'driver.location.setup',
          fatal: false,
        });
      }
    }

    void startLocationTracking();

    return () => {
      mounted = false;
      subscription?.remove();
    };
  }, [isHydrated, state.currentDriver?.id, state.session?.role]);

  useEffect(() => {
    let active = true;

    async function syncDriverBackgroundTracking() {
      if (!isHydrated) {
        return;
      }

      if (state.session?.role !== 'driver' || !state.currentDriver) {
        await stopDriverBackgroundLocationUpdates();
        return;
      }

      const hasActiveAssignment = state.requests.some(
        (request) => request.driverId === state.session?.userId && isOpenRequestStatus(request.status)
      );

      try {
        await syncDriverBackgroundLocationUpdates({
          enabled: Boolean(state.currentDriver.backgroundLocationEnabled),
          shouldTrack: Boolean(state.currentDriver.available) || hasActiveAssignment,
        });
      } catch (error) {
        if (!active) {
          return;
        }

        void recordError(error, {
          source: 'driver.location.background',
          fatal: false,
        });
      }
    }

    void syncDriverBackgroundTracking();

    return () => {
      active = false;
    };
  }, [
    isHydrated,
    state.currentDriver?.available,
    state.currentDriver?.backgroundLocationEnabled,
    state.currentDriver?.id,
    state.requests,
    state.session?.role,
    state.session?.userId,
  ]);

  useEffect(() => {
    if (!isHydrated || !state.session) {
      return;
    }

    let active = true;

    const interval = setInterval(async () => {
      if (!active) {
        return;
      }

      try {
        const token = await getStoredAuthToken();

        if (!token || !active) {
          return;
        }

        const bootstrap = await fetchBootstrap(token);

        if (!active) {
          return;
        }

        setState(normalizeBootstrapPayload(bootstrap));
      } catch {
        // Silent — background refresh should never disrupt the user
      }
    }, 30000);

    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [isHydrated, state.session?.userId]);

  const activeRequest =
    state.session?.role === 'customer'
      ? state.requests.find(
          (request) =>
            request.customerId === state.session?.userId && isOpenRequestStatus(request.status)
        ) ?? null
      : state.session?.role === 'driver'
        ? state.requests.find(
            (request) =>
              request.driverId === state.session?.userId && isOpenRequestStatus(request.status)
          ) ?? null
        : null;

  async function requireToken() {
    const token = await getStoredAuthToken();

    if (!token) {
      throw new Error('Session expired. Please sign in again.');
    }

    return token;
  }

  async function applyAuthenticatedState(token: string, bootstrap: BootstrapPayload) {
    await storeAuthToken(token);
    setState(normalizeBootstrapPayload(bootstrap));
  }

  async function refreshState() {
    const token = await requireToken();
    const bootstrap = await fetchBootstrap(token);
    const normalizedBootstrap = normalizeBootstrapPayload(bootstrap);
    setState(normalizedBootstrap);
    return normalizedBootstrap;
  }

  async function registerCustomer(input: CustomerRegistrationInput) {
    const response = await registerCustomerRequest(input);
    void trackEvent('auth.register.customer', {
      role: 'customer',
    });
    await applyAuthenticatedState(response.token, response.bootstrap);
  }

  async function registerDriver(input: DriverRegistrationInput) {
    const response = await registerDriverRequest(input);
    void trackEvent('auth.register.driver', {
      role: 'driver',
    });
    await applyAuthenticatedState(response.token, response.bootstrap);
  }

  async function login(input: LoginInput) {
    const response = await loginRequest(input);
    void trackEvent('auth.login', {
      role: input.role,
    });
    await applyAuthenticatedState(response.token, response.bootstrap);
  }

  async function logout() {
    const token = await getStoredAuthToken();

    if (token) {
      try {
        if (pushTokenRef.current) {
          await unregisterPushTokenRequest(pushTokenRef.current, token);
        }

        await logoutRequest(token);
      } catch (error) {
        void recordError(error, {
          source: 'auth.logout',
          fatal: false,
        });
      }
    }

    await stopDriverBackgroundLocationUpdates();
    pushTokenRef.current = null;
    await clearStoredAuthToken();
    void trackEvent('auth.logout', {
      hadSession: state.session ? 1 : 0,
    });
    setState(createEmptyState());
  }

  async function updateCustomerProfile(input: CustomerProfileUpdate) {
    const token = await requireToken();
    const response = await updateCustomerProfileRequest(input, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function updateDriverProfile(input: DriverProfileUpdate) {
    const token = await requireToken();
    const response = await updateDriverProfileRequest(input, token);
    const normalizedBootstrap = normalizeBootstrapPayload(response.bootstrap);
    setState(normalizedBootstrap);

    if (normalizedBootstrap.session?.role === 'driver' && normalizedBootstrap.currentDriver) {
      const hasActiveAssignment = normalizedBootstrap.requests.some(
        (request) =>
          request.driverId === normalizedBootstrap.session?.userId &&
          isOpenRequestStatus(request.status)
      );
      const isEnablingBackgroundTracking =
        !state.currentDriver?.backgroundLocationEnabled &&
        Boolean(normalizedBootstrap.currentDriver.backgroundLocationEnabled);

      try {
        await syncDriverBackgroundLocationUpdates({
          enabled: Boolean(normalizedBootstrap.currentDriver.backgroundLocationEnabled),
          shouldTrack:
            Boolean(normalizedBootstrap.currentDriver.available) ||
            hasActiveAssignment ||
            isEnablingBackgroundTracking,
          requestPermissions: isEnablingBackgroundTracking,
        });
      } catch (error) {
        void recordError(error, {
          source: 'driver.location.background.profile-update',
          fatal: false,
        });
      }
    }
  }

  async function createRideRequest(input: RideRequestInput) {
    const token = await requireToken();
    const response = await createRideRequestRequest(input, token);
    void trackEvent('ride.request.created', {
      paymentMethod: input.paymentMethod,
    });
    setState(normalizeBootstrapPayload(response.bootstrap));
    return response.request;
  }

  async function acceptRideRequest(requestId: string) {
    const token = await requireToken();
    const response = await acceptRideRequestRequest(requestId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function rejectRideRequest(requestId: string, reason: string) {
    const token = await requireToken();
    const response = await rejectRideRequestRequest(requestId, reason, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function markDriverArrived(requestId: string) {
    const token = await requireToken();
    const response = await markDriverArrivedRequest(requestId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function markRideInProgress(requestId: string) {
    const token = await requireToken();
    const response = await markRideInProgressRequest(requestId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function initiateMpesaPayment(requestId: string, phone?: string) {
    const token = await requireToken();
    const response = await initiateMpesaPaymentRequest(requestId, phone, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function verifyRidePayment(requestId: string) {
    const token = await requireToken();
    const response = await verifyRidePaymentRequest(requestId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function cancelRideRequest(requestId: string, reason: string) {
    const token = await requireToken();
    const response = await cancelRideRequestRequest(requestId, reason, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function completePaidRide(requestId: string) {
    const token = await requireToken();
    const response = await completePaidRideRequest(requestId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function completeRideWithCash(requestId: string) {
    const token = await requireToken();
    const response = await completeRideWithCashRequest(requestId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function submitRideReview(requestId: string, input: ReviewInput) {
    const token = await requireToken();
    const response = await submitRideReviewRequest(requestId, input, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function shareTrip(requestId: string, input: TripShareInput) {
    const token = await requireToken();
    const response = await shareTripRequest(requestId, input, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function revokeTripShare(requestId: string, shareId: string) {
    const token = await requireToken();
    const response = await revokeTripShareRequest(requestId, shareId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function createSupportReport(input: SupportReportInput) {
    const token = await requireToken();
    const response = await createSupportReportRequest(input, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function updateDriverVerification(driverId: string, input: DriverVerificationUpdateInput) {
    const token = await requireToken();
    const response = await updateDriverVerificationRequest(driverId, input, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function updateSupportReportStatus(reportId: string, status: SupportReportStatus) {
    const token = await requireToken();
    const response = await updateSupportReportStatusRequest(reportId, status, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function updatePayoutStatus(payoutId: string, input: PayoutUpdateInput) {
    const token = await requireToken();
    const response = await updatePayoutStatusRequest(payoutId, input, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function retryAlertDelivery(alertId: string) {
    const token = await requireToken();
    const response = await retryAlertDeliveryRequest(alertId, token);
    setState(normalizeBootstrapPayload(response.bootstrap));
  }

  async function toggleDriverAvailability(available: boolean) {
    const token = await requireToken();
    const response = await toggleDriverAvailabilityRequest(available, token);
    const normalizedBootstrap = normalizeBootstrapPayload(response.bootstrap);
    setState(normalizedBootstrap);

    if (normalizedBootstrap.session?.role === 'driver' && normalizedBootstrap.currentDriver) {
      const hasActiveAssignment = normalizedBootstrap.requests.some(
        (request) =>
          request.driverId === normalizedBootstrap.session?.userId &&
          isOpenRequestStatus(request.status)
      );

      try {
        await syncDriverBackgroundLocationUpdates({
          enabled: Boolean(normalizedBootstrap.currentDriver.backgroundLocationEnabled),
          shouldTrack: Boolean(normalizedBootstrap.currentDriver.available) || hasActiveAssignment,
          requestPermissions:
            available && Boolean(normalizedBootstrap.currentDriver.backgroundLocationEnabled),
        });
      } catch (error) {
        void recordError(error, {
          source: 'driver.location.background.availability',
          fatal: false,
        });
      }
    }
  }

  function getDriverById(driverId: string) {
    return state.drivers.find((driver) => driver.id === driverId);
  }

  function getRequestById(requestId: string) {
    return state.requests.find((request) => request.id === requestId);
  }

  function getPaymentByRequestId(requestId: string) {
    return state.payments.find((payment) => payment.requestId === requestId);
  }

  function getPayoutByRequestId(requestId: string) {
    return state.payouts.find((payout) => payout.requestId === requestId);
  }

  function getReviewByRequestId(requestId: string) {
    return state.reviews.find((review) => review.requestId === requestId);
  }

  function getTripSharesByRequestId(requestId: string) {
    return state.tripShares.filter((share) => share.requestId === requestId);
  }

  function getSupportReportsByRequestId(requestId: string) {
    return state.supportReports.filter((report) => report.requestId === requestId);
  }

  return (
    <AppContext.Provider
      value={{
        isHydrated,
        session: state.session,
        admins: state.admins,
        customers: state.customers,
        drivers: state.drivers,
        requests: state.requests,
        payments: state.payments,
        payouts: state.payouts,
        reviews: state.reviews,
        tripShares: state.tripShares,
        supportReports: state.supportReports,
        alerts: state.alerts,
        currentAdmin: state.currentAdmin,
        currentCustomer: state.currentCustomer,
        currentDriver: state.currentDriver,
        activeRequest,
        registerCustomer,
        registerDriver,
        login,
        logout,
        updateCustomerProfile,
        updateDriverProfile,
        createRideRequest,
        acceptRideRequest,
        rejectRideRequest,
        markDriverArrived,
        markRideInProgress,
        initiateMpesaPayment,
        verifyRidePayment,
        cancelRideRequest,
        completePaidRide,
        completeRideWithCash,
        submitRideReview,
        shareTrip,
        revokeTripShare,
        createSupportReport,
        updateDriverVerification,
        updateSupportReportStatus,
        updatePayoutStatus,
        retryAlertDelivery,
        toggleDriverAvailability,
        refreshState,
        getDriverById,
        getRequestById,
        getPaymentByRequestId,
        getPayoutByRequestId,
        getReviewByRequestId,
        getTripSharesByRequestId,
        getSupportReportsByRequestId,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useAppContext() {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error('useAppContext must be used inside AppProvider.');
  }

  return context;
}
