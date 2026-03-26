import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ImagePickerAsset } from 'expo-image-picker';
import { Platform } from 'react-native';
import * as LocalApi from './localApi';

// ── Local-mode flag (set via EXPO_PUBLIC_LOCAL_MODE=true in eas.json) ─────────
// When true, ALL API calls go to local AsyncStorage — no backend required.
// Flip to false (or remove the env var) to use a real backend.
const LOCAL_MODE = process.env.EXPO_PUBLIC_LOCAL_MODE === 'true';
import {
  AuthResponse,
  BootstrapPayload,
  Coordinates,
  CustomerProfileUpdate,
  CustomerRegistrationInput,
  DriverProfile,
  DriverProfileUpdate,
  DriverRegistrationInput,
  LoginInput,
  Place,
  PlaceSearchResult,
  ReviewInput,
  RideRequest,
  RideRequestInput,
  SupportReportInput,
  TrackingPayload,
  TripShareInput,
  TripPreview,
  UploadCategory,
  UploadedImage,
} from '../types';
import { trackEvent } from './analytics';
import { buildApiUrl, getApiBaseUrl, getCapabilityForApiPath } from './apiConfig';
import { ApiError, normalizeApiError } from './apiErrors';
import { recordError } from './errorMonitoring';
import {
  beginTrackedRequest,
  endTrackedRequest,
  reportApiFailure,
  reportApiSuccess,
} from './networkStatus';

const TOKEN_STORAGE_KEY = 'bedriva.auth.token.v1';

type ApiResponseWithBootstrap = {
  bootstrap: BootstrapPayload;
};

type CreateRequestResponse = {
  request: RideRequest;
  bootstrap: BootstrapPayload;
};

type TripPreviewResponse = {
  driver: DriverProfile;
  pickup: Place;
  destination: Place;
  preview: TripPreview;
};

type PlaceSearchResponse = {
  results: PlaceSearchResult[];
};

type ReverseGeocodeResponse = {
  place: Place;
};

type DriverLocationResponse = {
  driver: DriverProfile;
};

type RequestExecutionOptions = {
  suppressAnalytics?: boolean;
  suppressErrorMonitoring?: boolean;
};

function canFallbackToDriverLocationSync(error: unknown) {
  return (
    error instanceof ApiError &&
    error.path === '/drivers/me/location' &&
    (error.code === 'notFound' ||
      error.code === 'server' ||
      error.code === 'network' ||
      error.code === 'offline')
  );
}

function canFallbackToLocalReverseGeocode(error: unknown) {
  return (
    error instanceof ApiError &&
    error.path === '/maps/reverse-geocode' &&
    (error.code === 'notFound' ||
      error.code === 'server' ||
      error.code === 'network' ||
      error.code === 'offline')
  );
}

function buildCurrentLocationFallbackPlace(coordinates: Coordinates): Place {
  const latitude = coordinates.latitude.toFixed(5);
  const longitude = coordinates.longitude.toFixed(5);

  return {
    name: 'Current location',
    address: `Current location (${latitude}, ${longitude})`,
    coordinates,
  };
}

function normalizeCapabilityAwareApiError(error: ApiError) {
  const capability = error.path ? getCapabilityForApiPath(error.path) : null;

  if (!capability || error.code !== 'notFound') {
    return error;
  }

  return new ApiError(error.message, {
    code: error.code,
    status: error.status,
    path: error.path,
    method: error.method,
    isRetryable: false,
    userMessage: `The Bedriva backend your app is reaching is outdated and does not support ${capability}. Stop old backend processes and restart the current backend with npm run backend.`,
  });
}

function isFormDataBody(body: BodyInit | null | undefined): body is FormData {
  return typeof FormData !== 'undefined' && body instanceof FormData;
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null,
  executionOptions: RequestExecutionOptions = {}
): Promise<T> {
  const headers = new Headers(options.headers);
  const method = options.method ?? 'GET';

  if (!headers.has('Content-Type') && options.body && !isFormDataBody(options.body)) {
    headers.set('Content-Type', 'application/json');
  }

  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  beginTrackedRequest();

  try {
    const response = await fetch(buildApiUrl(path), {
      ...options,
      headers,
    });
    const raw = await response.text();

    let payload: unknown = null;

    if (raw) {
      try {
        payload = JSON.parse(raw);
      } catch (error) {
        payload = raw;
      }
    }

    if (!response.ok) {
      const message =
        typeof payload === 'object' && payload !== null && 'error' in payload
          ? String((payload as { error?: unknown }).error ?? '')
          : `Request failed with status ${response.status}.`;

      throw normalizeApiError(new Error(message), {
        status: response.status,
        path,
        method,
      });
    }

    reportApiSuccess();
    if (!executionOptions.suppressAnalytics) {
      void trackEvent('api.request.succeeded', {
        path,
        method,
        status: response.status,
      });
    }

    return payload as T;
  } catch (error) {
    const normalized = normalizeCapabilityAwareApiError(
      normalizeApiError(error, {
        path,
        method,
      })
    );

    reportApiFailure(normalized);
    if (!executionOptions.suppressAnalytics) {
      void trackEvent('api.request.failed', {
        path,
        method,
        code: normalized.code,
        status: normalized.status ?? 0,
      });
    }

    if (!executionOptions.suppressErrorMonitoring) {
      void recordError(normalized, {
        source: 'api.request',
        fatal: false,
        metadata: {
          path,
          method,
          status: normalized.status ?? null,
        },
      });
    }

    throw normalized;
  } finally {
    endTrackedRequest();
  }
}

export async function getStoredAuthToken() {
  return AsyncStorage.getItem(TOKEN_STORAGE_KEY);
}

export async function storeAuthToken(token: string) {
  await AsyncStorage.setItem(TOKEN_STORAGE_KEY, token);
}

export async function clearStoredAuthToken() {
  await AsyncStorage.removeItem(TOKEN_STORAGE_KEY);
}

// ── Local-mode: re-export token helpers unchanged (AsyncStorage same) ─────────
// getStoredAuthToken / storeAuthToken / clearStoredAuthToken are below and work
// for both modes — local tokens are just prefixed strings like "local:id:role".

export async function uploadImage(
  asset: ImagePickerAsset,
  category: UploadCategory,
  token?: string
) {
  if (LOCAL_MODE) return LocalApi.uploadImage(asset, category);
  const formData = new FormData();

  formData.append('category', category);

  if (Platform.OS === 'web' && asset.file) {
    formData.append('file', asset.file, asset.file.name);
  } else if (Platform.OS === 'web') {
    const response = await fetch(asset.uri);
    const blob = await response.blob();

    formData.append('file', blob, asset.fileName || `bedriva-${Date.now()}.jpg`);
  } else {
    formData.append(
      'file',
      {
        uri: asset.uri,
        name: asset.fileName || `bedriva-${Date.now()}.jpg`,
        type: asset.mimeType || 'image/jpeg',
      } as unknown as Blob
    );
  }

  return request<UploadedImage>(
    '/uploads/image',
    {
      method: 'POST',
      body: formData,
    },
    token,
    {
      suppressAnalytics: true,
      suppressErrorMonitoring: true,
    }
  );
}

export async function registerCustomer(input: CustomerRegistrationInput) {
  if (LOCAL_MODE) return LocalApi.registerCustomer(input);
  return request<AuthResponse>('/auth/register/customer', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function registerDriver(input: DriverRegistrationInput) {
  if (LOCAL_MODE) return LocalApi.registerDriver(input);
  return request<AuthResponse>('/auth/register/driver', {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export async function login(input: LoginInput) {
  if (LOCAL_MODE) return LocalApi.login(input);
  return request<AuthResponse>(
    '/auth/login',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    undefined,
    {
      suppressErrorMonitoring: true,
    }
  );
}

export async function logout(token: string) {
  if (LOCAL_MODE) return LocalApi.logout(token);
  return request<void>(
    '/auth/logout',
    {
      method: 'POST',
    },
    token
  );
}

export async function fetchBootstrap(token: string) {
  if (LOCAL_MODE) return LocalApi.fetchBootstrap(token);
  return request<BootstrapPayload>(
    '/bootstrap',
    {
      method: 'GET',
    },
    token
  );
}

export async function updateCustomerProfile(input: CustomerProfileUpdate, token: string) {
  if (LOCAL_MODE) return LocalApi.updateCustomerProfile(input, token);
  return request<ApiResponseWithBootstrap>(
    '/customers/me',
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function updateDriverProfile(input: DriverProfileUpdate, token: string) {
  if (LOCAL_MODE) return LocalApi.updateDriverProfile(input, token);
  return request<ApiResponseWithBootstrap>(
    '/drivers/me',
    {
      method: 'PATCH',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function toggleDriverAvailability(available: boolean, token: string) {
  if (LOCAL_MODE) return LocalApi.toggleDriverAvailability(available, token);
  return request<ApiResponseWithBootstrap>(
    '/drivers/me/availability',
    {
      method: 'PATCH',
      body: JSON.stringify({ available }),
    },
    token
  );
}

export async function createRideRequest(input: RideRequestInput, token: string) {
  if (LOCAL_MODE) return LocalApi.createRideRequest(input, token);
  return request<CreateRequestResponse>(
    '/requests',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function acceptRideRequest(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.acceptRideRequest(requestId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/accept`,
    {
      method: 'POST',
    },
    token
  );
}

export async function rejectRideRequest(requestId: string, reason: string, token: string) {
  if (LOCAL_MODE) return LocalApi.rejectRideRequest(requestId, reason, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/reject`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
    token
  );
}

export async function markDriverArrived(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.markDriverArrived(requestId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/arrive`,
    {
      method: 'POST',
    },
    token
  );
}

export async function markRideInProgress(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.markRideInProgress(requestId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/start`,
    {
      method: 'POST',
    },
    token
  );
}

export async function initiateMpesaPayment(
  requestId: string,
  phone: string | undefined,
  token: string
) {
  if (LOCAL_MODE) return LocalApi.initiateMpesaPayment(requestId, phone, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/payments/mpesa/initiate`,
    {
      method: 'POST',
      body: JSON.stringify(phone ? { phone } : {}),
    },
    token
  );
}

export async function verifyRidePayment(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.verifyRidePayment(requestId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/payments/verify`,
    {
      method: 'POST',
    },
    token
  );
}

export async function cancelRideRequest(requestId: string, reason: string, token: string) {
  if (LOCAL_MODE) return LocalApi.cancelRideRequest(requestId, reason, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/cancel`,
    {
      method: 'POST',
      body: JSON.stringify({ reason }),
    },
    token
  );
}

export async function completePaidRide(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.completePaidRide(requestId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/complete-paid`,
    {
      method: 'POST',
    },
    token
  );
}

export async function completeRideWithCash(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.completeRideWithCash(requestId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/complete-cash`,
    {
      method: 'POST',
    },
    token
  );
}

export async function submitRideReview(requestId: string, input: ReviewInput, token: string) {
  if (LOCAL_MODE) return LocalApi.submitRideReview(requestId, input, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/review`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function shareTrip(requestId: string, input: TripShareInput, token: string) {
  if (LOCAL_MODE) return LocalApi.shareTrip(requestId, input, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/share`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function revokeTripShare(requestId: string, shareId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.revokeTripShare(requestId, shareId, token);
  return request<ApiResponseWithBootstrap>(
    `/requests/${requestId}/shares/${shareId}/revoke`,
    {
      method: 'POST',
    },
    token
  );
}

export async function createSupportReport(input: SupportReportInput, token: string) {
  if (LOCAL_MODE) return LocalApi.createSupportReport(input, token);
  return request<ApiResponseWithBootstrap>(
    '/support-reports',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function searchPlaces(query: string, token: string, focus?: Coordinates): Promise<PlaceSearchResult[]> {
  if (LOCAL_MODE) return LocalApi.searchPlaces(query, token, focus);
  const params = new URLSearchParams();
  params.set('query', query);

  if (focus) {
    params.set('focusLat', String(focus.latitude));
    params.set('focusLng', String(focus.longitude));
  }

  const response = await request<PlaceSearchResponse>(
    `/maps/search?${params.toString()}`,
    {
      method: 'GET',
    },
    token
  );

  return response.results;
}

export async function reverseGeocodeLocation(coordinates: Coordinates, token: string) {
  if (LOCAL_MODE) return LocalApi.reverseGeocodeLocation(coordinates, token);
  try {
    const response = await request<ReverseGeocodeResponse>(
      '/maps/reverse-geocode',
      {
        method: 'POST',
        body: JSON.stringify(coordinates),
      },
      token,
      {
        suppressAnalytics: true,
        suppressErrorMonitoring: true,
      }
    );

    return response.place;
  } catch (error) {
    if (canFallbackToLocalReverseGeocode(error)) {
      return buildCurrentLocationFallbackPlace(coordinates);
    }

    throw error;
  }
}

export async function previewTrip(input: RideRequestInput, token: string) {
  if (LOCAL_MODE) return LocalApi.previewTrip(input, token);
  const response = await request<TripPreviewResponse>(
    '/maps/trip-preview',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );

  return response;
}

export async function updateDriverLocation(
  input: {
    coordinates: Coordinates;
    heading?: number | null;
    speedKph?: number | null;
  },
  token: string
) {
  if (LOCAL_MODE) return LocalApi.updateDriverLocation(input, token);
  try {
    const response = await request<DriverLocationResponse>(
      '/drivers/me/location',
      {
        method: 'PATCH',
        body: JSON.stringify(input),
      },
      token,
      {
        suppressAnalytics: true,
        suppressErrorMonitoring: true,
      }
    );

    return response.driver;
  } catch (error) {
    if (canFallbackToDriverLocationSync(error)) {
      return null;
    }

    throw error;
  }
}

export async function fetchRequestTracking(requestId: string, token: string) {
  if (LOCAL_MODE) return LocalApi.fetchRequestTracking(requestId, token);
  return request<TrackingPayload>(
    `/requests/${requestId}/tracking`,
    {
      method: 'GET',
    },
    token
  );
}

export async function registerPushToken(
  input: {
    token: string;
    platform: string;
    deviceLabel?: string;
  },
  token: string
) {
  if (LOCAL_MODE) return LocalApi.registerPushToken();
  return request<void>(
    '/notifications/push-token',
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
    token
  );
}

export async function unregisterPushToken(pushToken: string, token: string) {
  if (LOCAL_MODE) return LocalApi.unregisterPushToken();
  return request<void>(
    '/notifications/push-token/remove',
    {
      method: 'POST',
      body: JSON.stringify({ token: pushToken }),
    },
    token
  );
}
