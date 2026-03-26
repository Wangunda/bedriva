export type ApiErrorCode =
  | 'offline'
  | 'network'
  | 'auth'
  | 'validation'
  | 'notFound'
  | 'server'
  | 'unknown';

type NormalizeApiErrorOptions = {
  status?: number;
  path?: string;
  method?: string;
};

export class ApiError extends Error {
  code: ApiErrorCode;
  status?: number;
  path?: string;
  method?: string;
  isRetryable: boolean;
  userMessage: string;

  constructor(message: string, options: NormalizeApiErrorOptions & { code: ApiErrorCode; isRetryable?: boolean; userMessage?: string } ) {
    super(message);
    this.name = 'ApiError';
    this.code = options.code;
    this.status = options.status;
    this.path = options.path;
    this.method = options.method;
    this.isRetryable = options.isRetryable ?? false;
    this.userMessage = options.userMessage ?? message;
  }
}

function getNavigatorOnlineState() {
  const navigatorRef = (globalThis as typeof globalThis & {
    navigator?: {
      onLine?: boolean;
    };
  }).navigator;

  return typeof navigatorRef?.onLine === 'boolean' ? navigatorRef.onLine : null;
}

function looksLikeConnectivityFailure(message: string) {
  return /(network request failed|failed to fetch|networkerror|load failed|timeout|abort)/i.test(
    message
  );
}

export function normalizeApiError(
  error: unknown,
  options: NormalizeApiErrorOptions = {}
): ApiError {
  if (error instanceof ApiError) {
    return error;
  }

  const status = options.status;
  const originalMessage =
    error instanceof Error ? error.message : typeof error === 'string' ? error : 'Unexpected error.';
  const message = originalMessage || 'Unexpected error.';

  if (status === 401 || status === 403) {
    return new ApiError(message, {
      ...options,
      code: 'auth',
      userMessage: 'Your session expired or access was denied. Sign in again to continue.',
    });
  }

  if (status === 400 || status === 409 || status === 422) {
    return new ApiError(message, {
      ...options,
      code: 'validation',
      userMessage: message,
    });
  }

  if (status === 404) {
    return new ApiError(message, {
      ...options,
      code: 'notFound',
      userMessage: 'The requested Bedriva resource could not be found.',
    });
  }

  if (status && status >= 500) {
    return new ApiError(message, {
      ...options,
      code: 'server',
      isRetryable: true,
      userMessage: 'Bedriva is reachable but returned a server error. Please try again shortly.',
    });
  }

  if (looksLikeConnectivityFailure(message)) {
    const onlineState = getNavigatorOnlineState();
    const isOffline = onlineState === false;

    return new ApiError(message, {
      ...options,
      code: isOffline ? 'offline' : 'network',
      isRetryable: true,
      userMessage: isOffline
        ? 'You appear to be offline. Reconnect to continue using Bedriva.'
        : 'Bedriva could not reach the network. Check your connection and retry.',
    });
  }

  return new ApiError(message, {
    ...options,
    code: 'unknown',
    userMessage: message,
  });
}

export function getErrorMessage(error: unknown) {
  return normalizeApiError(error).userMessage;
}

export function isConnectivityError(error: unknown) {
  const normalized = normalizeApiError(error);
  return normalized.code === 'offline' || normalized.code === 'network';
}
