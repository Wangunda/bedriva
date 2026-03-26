import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppContext } from '../context/AppContext';
import StatePanel from '../components/StatePanel';
import { theme } from '../constants/theme';
import AlertsScreen from '../screens/AlertsScreen';
import DriverMatchScreen from '../screens/DriverMatchScreen';
import HomeScreen from '../screens/HomeScreen';
import LoginScreen from '../screens/LoginScreen';
import NotFoundScreen from '../screens/NotFoundScreen';
import PrivacyPolicyScreen from '../screens/PrivacyPolicyScreen';
import ProfileScreen from '../screens/ProfileScreen';
import RegisterScreen from '../screens/RegisterScreen';
import RequestDriverScreen from '../screens/RequestDriverScreen';
import TermsScreen from '../screens/TermsScreen';
import TripHistoryScreen from '../screens/TripHistoryScreen';
import WelcomeScreen from '../screens/WelcomeScreen';
export type RootStackParamList = {
  Welcome: undefined;
  Login: { role?: 'customer' | 'driver' } | undefined;
  Register: { role?: 'customer' | 'driver' } | undefined;
  Home: undefined;
  RequestDriver: undefined;
  DriverMatch: { requestId: string };
  Profile: undefined;
  TripHistory: undefined;
  Alerts: undefined;
  PrivacyPolicy: undefined;
  Terms: undefined;
  NotFound: undefined;
};

const Stack = createNativeStackNavigator<RootStackParamList>();

function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <StatePanel
        variant="loading"
        title="Preparing Bedriva workspace"
        description="Syncing drivers, requests, payments, and alerts."
      />
    </View>
  );
}

export default function RootNavigator() {
  const { isHydrated, session } = useAppContext();

  if (!isHydrated) {
    return <LoadingScreen />;
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      {session && session.role !== 'admin' ? (
        <>
          <Stack.Screen name="Home" component={HomeScreen} />
          <Stack.Screen name="RequestDriver" component={RequestDriverScreen} />
          <Stack.Screen name="DriverMatch" component={DriverMatchScreen} />
          <Stack.Screen name="Profile" component={ProfileScreen} />
          <Stack.Screen name="TripHistory" component={TripHistoryScreen} />
          <Stack.Screen name="Alerts" component={AlertsScreen} />
        </>
      ) : (
        <>
          <Stack.Screen name="Welcome" component={WelcomeScreen} />
          <Stack.Screen name="Login" component={LoginScreen} />
          <Stack.Screen name="Register" component={RegisterScreen} />
        </>
      )}
      <Stack.Screen name="PrivacyPolicy" component={PrivacyPolicyScreen} />
      <Stack.Screen name="Terms" component={TermsScreen} />
      <Stack.Screen name="NotFound" component={NotFoundScreen} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: theme.spacing.xl,
    backgroundColor: theme.colors.background,
  },
});
