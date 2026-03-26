import Constants from 'expo-constants';
import { Platform } from 'react-native';

export const BEDRIVA_FRONTEND_VERSION = '1.0.0';
export const BEDRIVA_REQUIRED_BACKEND_API_VERSION = '2026.03.20';

export const BEDRIVA_REQUIRED_BACKEND_CAPABILITIES = [
  'auth.login.admin',
  'uploads.image',
  'maps.search',
  'maps.reverseGeocode',
  'maps.tripPreview',
  'drivers.location.write',
  'requests.tracking',
  // 'notifications.pushToken.write' — omitted until Firebase / FCM is configured
  // (see src/services/pushNotifications.ts → PUSH_NOTIFICATIONS_ENABLED)
] as const;

export type BedrivaBackendCapability =
  (typeof BEDRIVA_REQUIRED_BACKEND_CAPABILITIES)[number];

export type BedrivaHealthPayload = {
  status: string;
  timestamp: string;
  service?: string;
  appVersion?: string;
  apiVersion?: string;
  minimumClientVersion?: string;
  capabilities?: string[];
};

export type BedrivaBackendCompatibility = {
  isCompatible: boolean;
  reason: string | null;
  backendApiVersion: string | null;
  requiredApiVersion: string;
  backendCapabilities: string[];
  missingCapabilities: BedrivaBackendCapability[];
};

function extractHostname(value?: string | null) {
  const trimmed = value?.trim();

  if (!trimmed) {
    return null;
  }

  const normalized = trimmed.includes('://') ? trimmed : `http://${trimmed}`;

  try {
    return new URL(normalized).hostname || null;
  } catch (error) {
    const hostSegment = trimmed.split('/')[0]?.split(':')[0]?.trim();
    return hostSegment || null;
  }
}

function getExpoDevHostname() {
  const constantsWithExpoGo = Constants as typeof Constants & {
    expoGoConfig?: {
      debuggerHost?: string;
    } | null;
  };

  const hostCandidates = [
    Constants.expoConfig?.hostUri,
    constantsWithExpoGo.expoGoConfig?.debuggerHost,
    Constants.linkingUri,
    Constants.experienceUrl,
  ];

  for (const candidate of hostCandidates) {
    const hostname = extractHostname(candidate);

    if (hostname && hostname !== '127.0.0.1' && hostname !== 'localhost') {
      return hostname;
    }
  }

  return null;
}

function getDefaultApiBaseUrl() {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return `${window.location.protocol}//${window.location.hostname}:4000/api`;
  }

  const expoDevHostname = getExpoDevHostname();

  if (expoDevHostname) {
    return `http://${expoDevHostname}:4000/api`;
  }

  return Platform.OS === 'android'
    ? 'http://10.0.2.2:4000/api'
    : 'http://127.0.0.1:4000/api';
}

function normalizeVersionSegment(value: string) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : 0;
}

function compareApiVersions(left: string, right: string) {
  const leftSegments = left.split(/[.-]/).map(normalizeVersionSegment);
  const rightSegments = right.split(/[.-]/).map(normalizeVersionSegment);
  const segmentCount = Math.max(leftSegments.length, rightSegments.length);

  for (let index = 0; index < segmentCount; index += 1) {
    const leftValue = leftSegments[index] ?? 0;
    const rightValue = rightSegments[index] ?? 0;

    if (leftValue > rightValue) {
      return 1;
    }

    if (leftValue < rightValue) {
      return -1;
    }
  }

  return 0;
}

export function getCapabilityForApiPath(path: string): BedrivaBackendCapability | null {
  switch (path) {
    case '/uploads/image':
      return 'uploads.image';
    case '/maps/search':
      return 'maps.search';
    case '/maps/reverse-geocode':
      return 'maps.reverseGeocode';
    case '/maps/trip-preview':
      return 'maps.tripPreview';
    case '/drivers/me/location':
      return 'drivers.location.write';
    case '/requests':
    case '/requests/:requestId/tracking':
      return 'requests.tracking';
    case '/notifications/push-token':
    case '/notifications/push-token/remove':
      return 'notifications.pushToken.write';
    default:
      return null;
  }
}

export function describeBackendCompatibility(
  payload: BedrivaHealthPayload | null | undefined
): BedrivaBackendCompatibility {
  const backendApiVersion = payload?.apiVersion?.trim() || null;
  const backendCapabilities = Array.isArray(payload?.capabilities)
    ? payload.capabilities.filter((entry): entry is string => typeof entry === 'string')
    : [];
  const missingCapabilities = BEDRIVA_REQUIRED_BACKEND_CAPABILITIES.filter(
    (capability) => !backendCapabilities.includes(capability)
  );

  if (!backendApiVersion) {
    return {
      isCompatible: false,
      reason:
        'The Bedriva backend did not report an API version. You are likely connected to an older backend build. Restart the current backend with npm run backend.',
      backendApiVersion: null,
      requiredApiVersion: BEDRIVA_REQUIRED_BACKEND_API_VERSION,
      backendCapabilities,
      missingCapabilities,
    };
  }

  if (compareApiVersions(backendApiVersion, BEDRIVA_REQUIRED_BACKEND_API_VERSION) < 0) {
    return {
      isCompatible: false,
      reason: `The Bedriva backend API version ${backendApiVersion} is older than the required ${BEDRIVA_REQUIRED_BACKEND_API_VERSION}. Restart the current backend with npm run backend.`,
      backendApiVersion,
      requiredApiVersion: BEDRIVA_REQUIRED_BACKEND_API_VERSION,
      backendCapabilities,
      missingCapabilities,
    };
  }

  if (missingCapabilities.length > 0) {
    return {
      isCompatible: false,
      reason: `The Bedriva backend is missing required capabilities: ${missingCapabilities.join(', ')}. Restart the current backend with npm run backend.`,
      backendApiVersion,
      requiredApiVersion: BEDRIVA_REQUIRED_BACKEND_API_VERSION,
      backendCapabilities,
      missingCapabilities,
    };
  }

  return {
    isCompatible: true,
    reason: null,
    backendApiVersion,
    requiredApiVersion: BEDRIVA_REQUIRED_BACKEND_API_VERSION,
    backendCapabilities,
    missingCapabilities: [],
  };
}

export function getApiBaseUrl() {
  const configured =
    (
      globalThis as typeof globalThis & {
        process?: { env?: Record<string, string | undefined> };
      }
    ).process?.env?.EXPO_PUBLIC_API_BASE_URL?.trim() || '';

  return (configured || getDefaultApiBaseUrl()).replace(/\/$/, '');
}

export function buildApiUrl(path: string) {
  return `${getApiBaseUrl()}${path.startsWith('/') ? path : `/${path}`}`;
}
