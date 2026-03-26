import 'react-native-reanimated';
import 'react-native-gesture-handler';
import React, { useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import {
  NavigationContainer,
  DefaultTheme,
  useNavigationContainerRef,
} from '@react-navigation/native';
import { StatusBar } from 'expo-status-bar';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import RootNavigator from './src/navigation';
import { AppProvider } from './src/context/AppContext';
import AppStatusBanner from './src/components/AppStatusBanner';
import CrashBoundary from './src/components/CrashBoundary';
import MobileNavigationBar from './src/components/MobileNavigationBar';
import { theme } from './src/constants/theme';
import { ReliabilityProvider } from './src/context/ReliabilityContext';
import { trackScreenView } from './src/services/analytics';
import './src/services/backgroundDriverLocation';
import { installGlobalErrorHandlers } from './src/services/errorMonitoring';
import { configureForegroundNotifications } from './src/services/pushNotifications';
import { RootStackParamList } from './src/navigation';

configureForegroundNotifications();
installGlobalErrorHandlers();

const navigationTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: theme.colors.background,
    card: theme.colors.surface,
    text: theme.colors.text,
    border: theme.colors.border,
    primary: theme.colors.primary,
  },
};

export default function App() {
  const RootContainer = Platform.OS === 'web' ? View : GestureHandlerRootView;
  const navigationRef = useNavigationContainerRef<RootStackParamList>();
  const routeNameRef = useRef<string | undefined>(undefined);
  const [currentRouteName, setCurrentRouteName] = useState<
    keyof RootStackParamList | undefined
  >(undefined);

  return (
    <RootContainer style={{ flex: 1 }}>
      <SafeAreaProvider>
        <CrashBoundary>
          <ReliabilityProvider>
            <AppProvider>
              <View style={{ flex: 1 }}>
                <AppStatusBanner />
                <NavigationContainer
                  ref={navigationRef}
                  theme={navigationTheme}
                  onReady={() => {
                    const routeName = navigationRef.getCurrentRoute()?.name;
                    routeNameRef.current = routeName;
                    setCurrentRouteName(routeName as keyof RootStackParamList | undefined);

                    if (routeName) {
                      void trackScreenView(routeName);
                    }
                  }}
                  onStateChange={() => {
                    const routeName = navigationRef.getCurrentRoute()?.name;

                    if (routeName && routeName !== routeNameRef.current) {
                      routeNameRef.current = routeName;
                      setCurrentRouteName(routeName as keyof RootStackParamList | undefined);
                      void trackScreenView(routeName);
                    }
                  }}
                >
                  <StatusBar style="dark" />
                  <RootNavigator />
                </NavigationContainer>
                <MobileNavigationBar
                  currentRouteName={currentRouteName}
                  navigationRef={navigationRef}
                />
              </View>
            </AppProvider>
          </ReliabilityProvider>
        </CrashBoundary>
      </SafeAreaProvider>
    </RootContainer>
  );
}
