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

const PRIMARY_TABS: (keyof RootStackParamList)[] = [
  'Home',
  'RequestDriver',
  'TripHistory',
  'Profile',
];

function getCurrentLabel(routeName?: keyof RootStackParamList) {
  if (!routeName) return 'Bedriva';
  return ROUTE_LABELS[routeName] ?? routeName;
}

function navigateToTab(navigationRef: NavigationRefLike, tab: MobileTab) {
  if (!navigationRef.isReady() || tab.disabled) return;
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

  if (!shouldRenderTabs || !session) return null;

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
    tabs.find(
      (tab) => currentRouteName && tab.activeRouteNames.includes(currentRouteName)
    )?.key ?? undefined;

  const canGoBack = navigationRef.isReady() && navigationRef.canGoBack();
  const shouldShowBackRow =
    canGoBack &&
    currentRouteName !== undefined &&
    !PRIMARY_TABS.includes(currentRouteName);

  return (
    <View
      style={[styles.outer, { paddingBottom: Math.max(insets.bottom, 10) }]}
      accessibilityRole="toolbar"
      accessibilityLabel="Bottom navigation"
    >
      {/* ── Back row ──────────────────────────────────────────────────────── */}
      {shouldShowBackRow ? (
        <View style={styles.backRow}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => navigationRef.goBack()}
            style={({ pressed }) => [styles.backBtn, pressed && styles.pressed]}
          >
            <Ionicons name="chevron-back" size={15} color={theme.colors.primary} />
            <Text style={styles.backBtnText}>Back</Text>
          </Pressable>
          <Text style={styles.screenLabel}>{getCurrentLabel(currentRouteName)}</Text>
        </View>
      ) : null}

      {/* ── Tab bar ───────────────────────────────────────────────────────── */}
      <View style={styles.bar}>
        {tabs.map((tab) => {
          const isActive = activeTabKey === tab.key;

          return (
            <Pressable
              key={tab.key}
              accessibilityRole="button"
              accessibilityLabel={tab.label}
              accessibilityHint={tab.accessibilityHint}
              accessibilityState={{ selected: isActive, disabled: Boolean(tab.disabled) }}
              disabled={tab.disabled}
              onPress={() => navigateToTab(navigationRef, tab)}
              style={({ pressed }) => [
                styles.tabBtn,
                tab.disabled && styles.tabBtnDisabled,
                pressed && !tab.disabled && styles.pressed,
              ]}
            >
              {/* Active pill indicator */}
              <View style={[styles.activePill, isActive && styles.activePillVisible]} />

              {/* Icon */}
              <View style={[styles.iconWrap, isActive && styles.iconWrapActive]}>
                <Ionicons
                  name={isActive ? tab.activeIcon : tab.icon}
                  size={22}
                  color={
                    tab.disabled
                      ? theme.colors.border
                      : isActive
                        ? theme.colors.primary
                        : theme.colors.textMuted
                  }
                />
              </View>

              {/* Label */}
              <Text
                style={[
                  styles.tabLabel,
                  isActive && styles.tabLabelActive,
                  tab.disabled && styles.tabLabelDisabled,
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
    paddingHorizontal: theme.spacing.sm,
    paddingTop: 6,
    backgroundColor: theme.colors.surface,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    gap: 0,
  },

  // ── Back row ───────────────────────────────────────────────────────────────
  backRow: {
    height: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    marginBottom: 2,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingHorizontal: theme.spacing.sm,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#EEF3FB',
  },
  backBtnText: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  screenLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '600',
  },

  // ── Tab bar ────────────────────────────────────────────────────────────────
  bar: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-around',
    paddingTop: 4,
    paddingBottom: 2,
  },
  tabBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
    gap: 4,
  },
  tabBtnDisabled: {
    opacity: 0.38,
  },

  // Active indicator pill at the top of each tab
  activePill: {
    width: 20,
    height: 3,
    borderRadius: 999,
    backgroundColor: 'transparent',
    marginBottom: 4,
  },
  activePillVisible: {
    backgroundColor: theme.colors.primary,
  },

  iconWrap: {
    width: 44,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: '#EEF3FB',
  },

  tabLabel: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 11,
    textAlign: 'center',
    letterSpacing: 0.1,
  },
  tabLabelActive: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontWeight: '700',
  },
  tabLabelDisabled: {
    color: theme.colors.border,
  },
  pressed: {
    opacity: 0.6,
    transform: [{ scale: 0.95 }],
  },
});
