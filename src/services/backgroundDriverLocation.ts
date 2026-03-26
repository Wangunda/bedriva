import Constants from 'expo-constants';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { Platform } from 'react-native';
import { getStoredAuthToken, updateDriverLocation } from './api';

const DRIVER_BACKGROUND_LOCATION_TASK = 'bedriva-driver-background-location';

type DriverBackgroundLocationTaskData = {
  locations?: Location.LocationObject[];
};

type BackgroundTrackingStatus =
  | 'started'
  | 'stopped'
  | 'disabled'
  | 'unsupported'
  | 'permissionRequired';

let hasLoggedUnsupportedNotice = false;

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

function shouldSkipBackgroundLocation() {
  return Platform.OS === 'web' || isExpoGo();
}

function logUnsupportedBackgroundLocationNoticeOnce() {
  if (hasLoggedUnsupportedNotice) {
    return;
  }

  hasLoggedUnsupportedNotice = true;
  console.info(
    '[bedriva-location] Background driver tracking requires a development build. Expo Go and web fall back to foreground-only location updates.'
  );
}

function toSpeedKph(speed: number | null | undefined) {
  if (speed === null || speed === undefined) {
    return null;
  }

  return Math.max(speed, 0) * 3.6;
}

async function canUseBackgroundLocationTasks() {
  if (shouldSkipBackgroundLocation()) {
    if (isExpoGo()) {
      logUnsupportedBackgroundLocationNoticeOnce();
    }
    return false;
  }

  try {
    return await TaskManager.isAvailableAsync();
  } catch (error) {
    return false;
  }
}

async function ensureBackgroundLocationPermission(requestPermissions: boolean) {
  const foregroundPermission = requestPermissions
    ? await Location.requestForegroundPermissionsAsync()
    : await Location.getForegroundPermissionsAsync();

  if (!foregroundPermission.granted) {
    return false;
  }

  const isBackgroundAvailable = await Location.isBackgroundLocationAvailableAsync();

  if (!isBackgroundAvailable) {
    return false;
  }

  const backgroundPermission = requestPermissions
    ? await Location.requestBackgroundPermissionsAsync()
    : await Location.getBackgroundPermissionsAsync();

  return backgroundPermission.granted;
}

const BACKGROUND_LOCATION_OPTIONS: Location.LocationTaskOptions = {
  accuracy: Location.Accuracy.Balanced,
  activityType: Location.ActivityType.AutomotiveNavigation,
  deferredUpdatesDistance: 25,
  deferredUpdatesInterval: 15000,
  deferredUpdatesTimeout: 30000,
  distanceInterval: 25,
  pausesUpdatesAutomatically: true,
  showsBackgroundLocationIndicator: true,
  timeInterval: 15000,
  foregroundService: {
    notificationTitle: 'Bedriva driver tracking active',
    notificationBody:
      'Bedriva is keeping your live driver route updated while the app is minimized.',
    notificationColor: '#1D4ED8',
    killServiceOnDestroy: false,
  },
};

if (Platform.OS !== 'web' && !TaskManager.isTaskDefined(DRIVER_BACKGROUND_LOCATION_TASK)) {
  TaskManager.defineTask<DriverBackgroundLocationTaskData>(
    DRIVER_BACKGROUND_LOCATION_TASK,
    async ({ data, error }) => {
      if (error) {
        console.warn('[bedriva-location] Background driver task failed to start.', error.message);
        return;
      }

      const latestLocation = Array.isArray(data?.locations)
        ? data.locations[data.locations.length - 1]
        : null;

      if (!latestLocation?.coords) {
        return;
      }

      const authToken = await getStoredAuthToken();

      if (!authToken) {
        return;
      }

      try {
        await updateDriverLocation(
          {
            coordinates: {
              latitude: latestLocation.coords.latitude,
              longitude: latestLocation.coords.longitude,
            },
            heading: latestLocation.coords.heading ?? null,
            speedKph: toSpeedKph(latestLocation.coords.speed),
          },
          authToken
        );
      } catch (taskError) {
        console.warn('[bedriva-location] Background driver location sync failed.', taskError);
      }
    }
  );
}

export async function stopDriverBackgroundLocationUpdates() {
  if (!(await canUseBackgroundLocationTasks())) {
    return 'unsupported' as const;
  }

  const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_BACKGROUND_LOCATION_TASK);

  if (hasStarted) {
    await Location.stopLocationUpdatesAsync(DRIVER_BACKGROUND_LOCATION_TASK);
    return 'stopped' as const;
  }

  return 'disabled' as const;
}

export async function syncDriverBackgroundLocationUpdates(input: {
  enabled: boolean;
  shouldTrack: boolean;
  requestPermissions?: boolean;
}): Promise<BackgroundTrackingStatus> {
  const canUseTasks = await canUseBackgroundLocationTasks();

  if (!canUseTasks) {
    return 'unsupported';
  }

  if (!input.enabled || !input.shouldTrack) {
    const stopStatus = await stopDriverBackgroundLocationUpdates();
    return stopStatus === 'unsupported' ? 'unsupported' : 'disabled';
  }

  const authToken = await getStoredAuthToken();

  if (!authToken) {
    await stopDriverBackgroundLocationUpdates();
    return 'disabled';
  }

  const hasPermission = await ensureBackgroundLocationPermission(Boolean(input.requestPermissions));

  if (!hasPermission) {
    await stopDriverBackgroundLocationUpdates();
    return 'permissionRequired';
  }

  const hasStarted = await Location.hasStartedLocationUpdatesAsync(DRIVER_BACKGROUND_LOCATION_TASK);

  if (!hasStarted) {
    await Location.startLocationUpdatesAsync(
      DRIVER_BACKGROUND_LOCATION_TASK,
      BACKGROUND_LOCATION_OPTIONS
    );
  }

  return 'started';
}
