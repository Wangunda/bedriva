import AsyncStorage from '@react-native-async-storage/async-storage';

const ANALYTICS_STORAGE_KEY = 'bedriva.analytics.events.v1';
const MAX_ANALYTICS_EVENTS = 200;

export type AnalyticsEvent = {
  id: string;
  name: string;
  timestamp: string;
  properties: Record<string, string | number | boolean | null>;
};

let cachedEvents: AnalyticsEvent[] | null = null;
let hydrationPromise: Promise<void> | null = null;

function createEventId() {
  return `evt-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

async function ensureHydrated() {
  if (cachedEvents) {
    return;
  }

  if (!hydrationPromise) {
    hydrationPromise = (async () => {
      try {
        const raw = await AsyncStorage.getItem(ANALYTICS_STORAGE_KEY);
        cachedEvents = raw ? (JSON.parse(raw) as AnalyticsEvent[]) : [];
      } catch (error) {
        cachedEvents = [];
      }
    })();
  }

  await hydrationPromise;
}

async function persistEvents() {
  await AsyncStorage.setItem(
    ANALYTICS_STORAGE_KEY,
    JSON.stringify((cachedEvents ?? []).slice(0, MAX_ANALYTICS_EVENTS))
  );
}

export async function trackEvent(
  name: string,
  properties: Record<string, string | number | boolean | null> = {}
) {
  await ensureHydrated();

  cachedEvents = [
    {
      id: createEventId(),
      name,
      timestamp: new Date().toISOString(),
      properties,
    },
    ...(cachedEvents ?? []),
  ].slice(0, MAX_ANALYTICS_EVENTS);

  await persistEvents();

  if ((globalThis as typeof globalThis & { __DEV__?: boolean }).__DEV__) {
    console.info('[bedriva-analytics]', name, properties);
  }
}

export async function trackScreenView(screenName: string) {
  await trackEvent('screen.view', {
    screenName,
  });
}
