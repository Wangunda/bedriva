import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

let hasLoggedExpoGoNotice = false;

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

function shouldSkipPushRegistration() {
  return Platform.OS === 'web' || isExpoGo();
}

function logExpoGoNoticeOnce() {
  if (hasLoggedExpoGoNotice) {
    return;
  }

  hasLoggedExpoGoNotice = true;
  console.info(
    '[bedriva-notifications] Push registration is disabled in Expo Go. Use a development build for Android/iOS remote notifications.'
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
  if (shouldSkipPushRegistration()) {
    if (isExpoGo()) {
      logExpoGoNoticeOnce();
    }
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
  if (shouldSkipPushRegistration()) {
    if (isExpoGo()) {
      logExpoGoNoticeOnce();
    }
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
