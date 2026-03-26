import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// ─────────────────────────────────────────────────────────────────────────────
// Feature flag — set to true once you have added google-services.json (Android)
// and followed https://docs.expo.dev/push-notifications/fcm-credentials/
// Until then the app runs fully without push notifications; all alerts are
// delivered through the in-app Alerts screen via the polling bootstrap refresh.
// ─────────────────────────────────────────────────────────────────────────────
const PUSH_NOTIFICATIONS_ENABLED = false;

function isExpoGo() {
  const constantsWithOwnership = Constants as typeof Constants & {
    appOwnership?: string;
    executionEnvironment?: string;
  };

  return (
    constantsWithOwnership.appOwnership === 'expo' ||
    constantsWithOwnership.executionEnvironment === 'storeClient'
  );
}

function getConfiguredProjectId() {
  const envProjectId =
    (
      globalThis as typeof globalThis & {
        process?: { env?: Record<string, string | undefined> };
      }
    ).process?.env?.EXPO_PUBLIC_EAS_PROJECT_ID?.trim() || '';

  return Constants.expoConfig?.extra?.eas?.projectId || Constants.easConfig?.projectId || envProjectId;
}

export function configureForegroundNotifications() {
  if (!PUSH_NOTIFICATIONS_ENABLED) {
    return;
  }

  if (Platform.OS === 'web' || isExpoGo()) {
    return;
  }

  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldPlaySound: true,
      shouldSetBadge: true,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  });
}

export async function registerForPushNotificationsAsync() {
  if (!PUSH_NOTIFICATIONS_ENABLED) {
    return null;
  }

  if (Platform.OS === 'web' || isExpoGo()) {
    return null;
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'default',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#1D4ED8',
    });
  }

  if (!Device.isDevice) {
    return null;
  }

  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') {
    return null;
  }

  const projectId = getConfiguredProjectId();

  if (!projectId) {
    return null;
  }

  return (
    await Notifications.getExpoPushTokenAsync({
      projectId,
    })
  ).data;
}
