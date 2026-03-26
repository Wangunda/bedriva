import {
  BEDRIVA_REQUIRED_BACKEND_API_VERSION,
  BedrivaBackendCapability,
  BedrivaHealthPayload,
  buildApiUrl,
  describeBackendCompatibility,
} from './apiConfig';
import { normalizeApiError } from './apiErrors';

export type NetworkSnapshot = {
  isInternetReachable: boolean | null;
  isBackendReachable: boolean | null;
  backendCompatibilityStatus: 'unknown' | 'compatible' | 'outdated';
  backendCompatibilityMessage: string | null;
  backendApiVersion: string | null;
  requiredBackendApiVersion: string;
  missingBackendCapabilities: BedrivaBackendCapability[];
  isCheckingBackend: boolean;
  pendingRequestCount: number;
  lastCheckedAt: string | null;
  lastError: string | null;
};

type NetworkListener = (snapshot: NetworkSnapshot) => void;

const listeners = new Set<NetworkListener>();

let snapshot: NetworkSnapshot = {
  isInternetReachable:
    (
      globalThis as typeof globalThis & {
        navigator?: {
          onLine?: boolean;
        };
      }
    ).navigator?.onLine ?? null,
  isBackendReachable: null,
  backendCompatibilityStatus: 'unknown',
  backendCompatibilityMessage: null,
  backendApiVersion: null,
  requiredBackendApiVersion: BEDRIVA_REQUIRED_BACKEND_API_VERSION,
  missingBackendCapabilities: [],
  isCheckingBackend: false,
  pendingRequestCount: 0,
  lastCheckedAt: null,
  lastError: null,
};

function emitSnapshot() {
  listeners.forEach((listener) => {
    listener(snapshot);
  });
}

function updateSnapshot(partial: Partial<NetworkSnapshot>) {
  snapshot = {
    ...snapshot,
    ...partial,
  };
  emitSnapshot();
}

export function getNetworkSnapshot() {
  return snapshot;
}

export function subscribeNetworkSnapshot(listener: NetworkListener) {
  listeners.add(listener);
  listener(snapshot);

  return () => {
    listeners.delete(listener);
  };
}

export function markBrowserConnectivity(isOnline: boolean) {
  updateSnapshot({
    isInternetReachable: isOnline,
    lastCheckedAt: new Date().toISOString(),
    lastError: isOnline ? snapshot.lastError : 'You appear to be offline.',
  });
}

export function beginTrackedRequest() {
  updateSnapshot({
    pendingRequestCount: snapshot.pendingRequestCount + 1,
  });
}

export function endTrackedRequest() {
  updateSnapshot({
    pendingRequestCount: Math.max(snapshot.pendingRequestCount - 1, 0),
  });
}

export function reportApiSuccess() {
  const isBackendOutdated = snapshot.backendCompatibilityStatus === 'outdated';

  updateSnapshot({
    isInternetReachable:
      snapshot.isInternetReachable === false ? true : snapshot.isInternetReachable ?? true,
    isBackendReachable: true,
    lastCheckedAt: new Date().toISOString(),
    lastError: isBackendOutdated ? snapshot.backendCompatibilityMessage : null,
  });
}

export function reportApiFailure(error: unknown) {
  const normalized = normalizeApiError(error);
  const isCompatibilityFailure =
    normalized.code === 'notFound' &&
    /backend your app is reaching is outdated|restart the current backend/i.test(
      normalized.userMessage
    );

  updateSnapshot({
    isInternetReachable:
      normalized.code === 'offline'
        ? false
        : snapshot.isInternetReachable === false
          ? false
          : snapshot.isInternetReachable,
    isBackendReachable:
      normalized.code === 'offline' || normalized.code === 'network'
        ? false
        : isCompatibilityFailure
          ? true
        : normalized.status
          ? true
          : snapshot.isBackendReachable,
    backendCompatibilityStatus: isCompatibilityFailure
      ? 'outdated'
      : snapshot.backendCompatibilityStatus,
    backendCompatibilityMessage: isCompatibilityFailure
      ? normalized.userMessage
      : snapshot.backendCompatibilityMessage,
    lastCheckedAt: new Date().toISOString(),
    lastError: normalized.userMessage,
  });
}

export async function pingBackend() {
  updateSnapshot({
    isCheckingBackend: true,
  });

  let timeoutId: ReturnType<typeof setTimeout> | null = null;

  try {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;

    if (controller) {
      timeoutId = setTimeout(() => controller.abort(), 5000);
    }

    const response = await fetch(buildApiUrl('/health'), {
      method: 'GET',
      signal: controller?.signal,
    });

    if (!response.ok) {
      throw new Error(`Health check failed with status ${response.status}.`);
    }

    const payload = (await response.json()) as BedrivaHealthPayload;
    const compatibility = describeBackendCompatibility(payload);

    updateSnapshot({
      isInternetReachable:
        snapshot.isInternetReachable === false ? true : snapshot.isInternetReachable ?? true,
      isBackendReachable: true,
      backendCompatibilityStatus: compatibility.isCompatible ? 'compatible' : 'outdated',
      backendCompatibilityMessage: compatibility.reason,
      backendApiVersion: compatibility.backendApiVersion,
      requiredBackendApiVersion: compatibility.requiredApiVersion,
      missingBackendCapabilities: compatibility.missingCapabilities,
      lastCheckedAt: new Date().toISOString(),
      lastError: compatibility.isCompatible ? null : compatibility.reason,
    });

    return compatibility.isCompatible;
  } catch (error) {
    reportApiFailure(error);
    return false;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }

    updateSnapshot({
      isCheckingBackend: false,
    });
  }
}
