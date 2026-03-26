import AsyncStorage from '@react-native-async-storage/async-storage';

const ERROR_STORAGE_KEY = 'bedriva.error.log.v1';
const MAX_ERROR_LOGS = 100;

export type ErrorContext = {
  source: string;
  fatal?: boolean;
  metadata?: Record<string, string | number | boolean | null | undefined>;
};

export type LoggedError = {
  id: string;
  name: string;
  message: string;
  stack?: string;
  source: string;
  fatal: boolean;
  metadata?: Record<string, string | number | boolean | null | undefined>;
  timestamp: string;
};

let cachedErrors: LoggedError[] | null = null;
let hydrationPromise: Promise<void> | null = null;
let globalHandlerInstalled = false;

function createErrorId() {
  return `err-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function ensureHydrated() {
  if (cachedErrors) {
    return;
  }

  if (!hydrationPromise) {
    hydrationPromise = (async () => {
      try {
        const raw = await AsyncStorage.getItem(ERROR_STORAGE_KEY);
        cachedErrors = raw ? (JSON.parse(raw) as LoggedError[]) : [];
      } catch (error) {
        cachedErrors = [];
      }
    })();
  }

  await hydrationPromise;
}

async function persistErrors() {
  await AsyncStorage.setItem(
    ERROR_STORAGE_KEY,
    JSON.stringify((cachedErrors ?? []).slice(0, MAX_ERROR_LOGS))
  );
}

function toError(error: unknown) {
  if (error instanceof Error) {
    return error;
  }

  return new Error(typeof error === 'string' ? error : 'Unexpected Bedriva error.');
}

export async function recordError(error: unknown, context: ErrorContext) {
  const normalized = toError(error);

  await ensureHydrated();

  const entry: LoggedError = {
    id: createErrorId(),
    name: normalized.name || 'Error',
    message: normalized.message || 'Unexpected error.',
    stack: normalized.stack,
    source: context.source,
    fatal: Boolean(context.fatal),
    metadata: context.metadata,
    timestamp: new Date().toISOString(),
  };

  cachedErrors = [entry, ...(cachedErrors ?? [])].slice(0, MAX_ERROR_LOGS);
  await persistErrors();

  console.error('[bedriva-error]', entry.message, entry);
}

export function installGlobalErrorHandlers() {
  if (globalHandlerInstalled) {
    return;
  }

  const errorUtils = (globalThis as typeof globalThis & {
    ErrorUtils?: {
      getGlobalHandler?: () => ((error: Error, isFatal?: boolean) => void) | undefined;
      setGlobalHandler?: (handler: (error: Error, isFatal?: boolean) => void) => void;
    };
  }).ErrorUtils;

  if (!errorUtils?.setGlobalHandler) {
    return;
  }

  globalHandlerInstalled = true;
  const existingHandler = errorUtils.getGlobalHandler?.();

  errorUtils.setGlobalHandler((error, isFatal) => {
    void recordError(error, {
      source: 'global-handler',
      fatal: Boolean(isFatal),
    });

    existingHandler?.(error, isFatal);
  });
}
