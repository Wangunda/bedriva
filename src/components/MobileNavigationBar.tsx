import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { appFonts, theme } from '../constants/theme';
import { useAppContext } from '../context/AppContext';
import { RootStackParamList } from '../navigation';

type NavigationRefLike = {
  isReady: () => boolean;
  canGoBack: () => boolean;
  goBack: () => void;
  navigate: (...args: any[]) => void;
};

type Props = {
  currentRouteName?: keyof RootStackParamList;
  navigationRef: NavigationRefLike;
};

type MobileTab = {
  key: 'home' | 'services' | 'activity' | 'account';
  label: string;
  icon: React.ComponentProps<typeof Ionicons>['name'];
  activeIcon: React.ComponentProps<typeof Ionicons>['name'];
  routeName: keyof RootStackParamList;
  params?: RootStackParamList[keyof RootStackParamList];
  activeRouteNames: (keyof RootStackParamList)[];
  accessibilityHint: string;
  disabled?: boolean;
};

const ROUTE_LABELS: Partial<Record<keyof RootStackParamList, string>> = {
  Welcome: 'Welcome',
  Login: 'Sign In',
  Register: 'Register',
  AdminPanel: 'Admin Panel',
  Home: 'Home',
  RequestDriver: 'Services',
  DriverMatch: 'Live Trip',
  Profile: 'Account',
  TripHistory: 'Activity',
  Alerts: 'Alerts',
  NotFound: 'Not Found',
};

const PRIMARY_TABS: (keyof RootStackParamList)[] = ['Home', 'RequestDriver', 'TripHistory', 'Profile'];

function getCurrentLabel(routeName?: keyof RootStackParamList) {
  if (!routeName) {
    return 'Bedriva';
  }

  return ROUTE_LABELS[routeName] ?? routeName;
}

function navigateToTab(navigationRef: NavigationRefLike, tab: MobileTab) {
  if (!navigationRef.isReady() || tab.disabled) {
    return;
  }

  if (tab.params === undefined) {
    navigationRef.navigate(tab.routeName);
    return;
  }

  navigationRef.navigate(tab.routeName, tab.params);
}

export default function MobileNavigationBar({ currentRouteName, navigationRef }: Props) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const { session, activeRequest } = useAppContext();

  const isPhoneWidth = width < 900;
  const shouldRenderTabs = isPhoneWidth && Boolean(session) && session?.role !== 'admin';

  if (!shouldRenderTabs || !session) {
    return null;
  }

  const tabs: MobileTab[] =
    session.role === 'customer'
      ? [
          {
            key: 'home',
            label: 'Home',
            icon: 'home-outline',
            activeIcon: 'home',
            routeName: 'Home',
            activeRouteNames: ['Home'],
            accessibilityHint: 'Opens the main dashboard',
          },
          {
            key: 'services',
            label: 'Services',
            icon: 'car-outline',
            activeIcon: 'car-sport',
            routeName: 'RequestDriver',
            activeRouteNames: ['RequestDriver'],
            accessibilityHint: 'Opens driver request services',
          },
          {
            key: 'activity',
            label: 'Activity',
            icon: 'time-outline',
            activeIcon: 'time',
            routeName: 'TripHistory',
            activeRouteNames: ['TripHistory', 'DriverMatch', 'Alerts'],
            accessibilityHint: 'Opens trip and activity history',
          },
          {
            key: 'account',
            label: 'Account',
            icon: 'person-outline',
            activeIcon: 'person',
            routeName: 'Profile',
            activeRouteNames: ['Profile'],
            accessibilityHint: 'Opens account settings and profile',
          },
        ]
      : [
          {
            key: 'home',
            label: 'Home',
            icon: 'home-outline',
            activeIcon: 'home',
            routeName: 'Home',
            activeRouteNames: ['Home'],
            accessibilityHint: 'Opens the driver dashboard',
          },
          {
            key: 'services',
            label: 'Services',
            icon: 'car-outline',
            activeIcon: 'car-sport',
            routeName: activeRequest ? 'DriverMatch' : 'Home',
            params: activeRequest ? { requestId: activeRequest.id } : undefined,
            activeRouteNames: activeRequest ? ['DriverMatch'] : [],
            accessibilityHint: activeRequest
              ? 'Opens the active trip service screen'
              : 'No active trip is available right now',
            disabled: !activeRequest,
          },
          {
            key: 'activity',
            label: 'Activity',
            icon: 'time-outline',
            activeIcon: 'time',
            routeName: 'TripHistory',
            activeRouteNames: ['TripHistory', 'Alerts'],
            accessibilityHint: 'Opens trip and activity history',
          },
          {
            key: 'account',
            label: 'Account',
            icon: 'person-outline',
            activeIcon: 'person',
            routeName: 'Profile',
            activeRouteNames: ['Profile'],
            accessibilityHint: 'Opens account settings and profile',
          },
        ];

  const activeTabKey =
    tabs.find((tab) => currentRouteName && tab.activeRouteNames.includes(currentRouteName))?.key ??
    undefined;
  const canGoBack = navigationRef.isReady() && navigationRef.canGoBack();
  const shouldShowBackRow =
    canGoBack && currentRouteName !== undefined && !PRIMARY_TABS.includes(currentRouteName);

  return (
    <View
      style={[
        styles.outer,
        {
          paddingBottom: Math.max(insets.bottom, theme.spacing.sm),
        },
      ]}
      accessibilityRole="toolbar"
      accessibilityLabel="Bottom navigation"
    >
      {shouldShowBackRow ? (
        <View style={styles.utilityRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            accessibilityHint="Returns to the previous screen"
            onPress={() => navigationRef.goBack()}
            style={({ pressed }) => [styles.backButton, pressed ? styles.pressed : null]}
          >
            <Text style={styles.backButtonText}>Back</Text>
          </Pressable>
          <Text style={styles.currentScreenText}>{getCurrentLabel(currentRouteName)}</Text>
        </View>
      ) : null}

      <View style={styles.bar}>
        {tabs.map((tab) => {
          const isActive = activeTabKey === tab.key;

          return (
            <Pressable
              key={tab.key}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityHint={tab.accessibilityHint}
              accessibilityState={{
                selected: isActive,
                disabled: Boolean(tab.disabled),
              }}
              disabled={tab.disabled}
              onPress={() => navigateToTab(navigationRef, tab)}
              style={({ pressed }) => [
                styles.tabButton,
                isActive ? styles.tabButtonActive : null,
                tab.disabled ? styles.tabButtonDisabled : null,
                pressed && !tab.disabled ? styles.pressed : null,
              ]}
            >
              <Ionicons
                name={isActive ? tab.activeIcon : tab.icon}
                size={20}
                color={
                  tab.disabled
                    ? theme.colors.textMuted
                    : isActive
                      ? theme.colors.primaryDark
                      : theme.colors.textMuted
                }
              />
              <Text
                style={[
                  styles.tabLabel,
                  isActive ? styles.tabLabelActive : null,
                  tab.disabled ? styles.tabLabelDisabled : null,
                ]}
              >
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  outer: {
    paddingHorizontal: theme.spacing.lg,
    paddingTop: theme.spacing.sm,
    backgroundColor: theme.colors.background,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: theme.spacing.sm,
  },
  utilityRow: {
    minHeight: 44,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: theme.spacing.md,
  },
  backButton: {
    minHeight: 34,
    paddingHorizontal: theme.spacing.md,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backButtonText: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  currentScreenText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 18,
  },
  bar: {
    minHeight: 82,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    padding: theme.spacing.xs,
    gap: theme.spacing.xs,
    ...theme.shadow,
  },
  tabButton: {
    flex: 1,
    minHeight: 72,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xs,
    paddingVertical: theme.spacing.sm,
    backgroundColor: theme.colors.surface,
  },
  tabButtonActive: {
    backgroundColor: '#DCE7F9',
  },
  tabButtonDisabled: {
    opacity: 0.5,
  },
  tabLabel: {
    marginTop: 6,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  tabLabelActive: {
    color: theme.colors.primaryDark,
  },
  tabLabelDisabled: {
    color: theme.colors.textMuted,
  },
  pressed: {
    transform: [{ scale: 0.98 }],
  },
});
