import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { appFonts, theme } from '../constants/theme';
import { useReliabilityContext } from '../context/ReliabilityContext';

export default function AppStatusBanner() {
  const {
    network: {
      isInternetReachable,
      isBackendReachable,
      backendCompatibilityStatus,
      backendCompatibilityMessage,
      backendApiVersion,
      requiredBackendApiVersion,
      isCheckingBackend,
      lastError,
    },
    refreshConnectivity,
  } = useReliabilityContext();

  const isOffline = isInternetReachable === false;
  const isBackendDown = !isOffline && isBackendReachable === false;
  const isBackendOutdated = !isOffline && !isBackendDown && backendCompatibilityStatus === 'outdated';

  if (!isOffline && !isBackendDown && !isBackendOutdated) {
    return null;
  }

  return (
    <View style={styles.wrap}>
      <View
        style={[
          styles.banner,
          isOffline
            ? styles.offlineBanner
            : isBackendOutdated
              ? styles.outdatedBanner
              : styles.backendBanner,
        ]}
      >
        <View style={styles.copy}>
          <Text style={styles.title}>
            {isOffline
              ? 'You are offline'
              : isBackendOutdated
                ? 'Bedriva backend is outdated'
                : 'Bedriva backend is unreachable'}
          </Text>
          <Text style={styles.text}>
            {isBackendOutdated
              ? backendCompatibilityMessage ||
                `The backend API version ${
                  backendApiVersion || 'unknown'
                } does not meet the required ${requiredBackendApiVersion}. Restart the current backend with npm run backend.`
              : lastError ||
                (isOffline
                  ? 'Reconnect to sync drivers, trips, payments, and alerts.'
                  : 'The app will keep retrying. You can trigger a fresh health check now.')}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            void refreshConnectivity();
          }}
          style={({ pressed }) => [
            styles.retryButton,
            pressed ? styles.retryPressed : null,
            isCheckingBackend ? styles.retryDisabled : null,
          ]}
          disabled={isCheckingBackend}
        >
          <Text style={styles.retryText}>{isCheckingBackend ? 'Checking...' : 'Retry'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: theme.spacing.xl,
    paddingTop: theme.spacing.md,
  },
  banner: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing.md,
  },
  offlineBanner: {
    backgroundColor: '#FFF4E5',
    borderColor: '#FCD9A5',
  },
  backendBanner: {
    backgroundColor: '#FFF4F1',
    borderColor: '#FFD8CF',
  },
  outdatedBanner: {
    backgroundColor: '#FFF7E8',
    borderColor: '#F4C777',
  },
  copy: {
    flex: 1,
  },
  title: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  text: {
    marginTop: 4,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  retryButton: {
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
  },
  retryPressed: {
    opacity: 0.85,
  },
  retryDisabled: {
    opacity: 0.6,
  },
  retryText: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
});
