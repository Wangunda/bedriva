import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import Input from '../components/Input';
import { useAppContext } from '../context/AppContext';
import { useReliabilityContext } from '../context/ReliabilityContext';
import { appFonts, theme } from '../constants/theme';
import { RootStackParamList } from '../navigation';
import { UserRole } from '../types';
import { getErrorMessage } from '../services/apiErrors';
import { getLoginActionState } from '../utils/screenState';
import { validateLoginForm } from '../utils/validation';

type Props = NativeStackScreenProps<RootStackParamList, 'Login'>;

export default function LoginScreen({ navigation, route }: Props) {
  const [role, setRole] = useState<UserRole>(route.params?.role ?? 'customer');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [didAttemptSubmit, setDidAttemptSubmit] = useState(false);
  const { login } = useAppContext();
  const { network } = useReliabilityContext();
  const validation = validateLoginForm({ role, phone, pin });
  const showValidation = didAttemptSubmit || Boolean(phone.trim()) || Boolean(pin.trim());
  const actionState = getLoginActionState({
    loading,
    isInternetReachable: network.isInternetReachable,
    isBackendReachable: network.isBackendReachable,
    validationError: showValidation ? validation.formError : undefined,
  });

  async function handleLogin() {
    setDidAttemptSubmit(true);
    setFeedback(null);

    if (!validation.isValid) {
      setFeedback(validation.formError ?? 'Review the highlighted fields and try again.');
      return;
    }

    try {
      setLoading(true);
      await login(validation.normalized);
    } catch (error) {
      setFeedback(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <View style={styles.heroCard}>
            <Text style={styles.eyebrow}>Secure Access</Text>
            <Text style={styles.title}>Sign in to your Bedriva workspace</Text>
            <Text style={styles.subtitle}>
              Use your Kenyan phone number and 4-digit PIN to continue.
            </Text>
          </View>

          <View style={styles.formCard}>
            <Text style={styles.sectionTitle}>Account role</Text>
            <View style={styles.roleRow}>
              <Pressable
                onPress={() => {
                  setRole('customer');
                  setFeedback(null);
                  setDidAttemptSubmit(false);
                }}
                style={[styles.roleChip, role === 'customer' ? styles.roleChipActive : null]}
              >
                <Text
                  style={[
                    styles.roleText,
                    role === 'customer' ? styles.roleTextActive : null,
                  ]}
                >
                  Customer
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setRole('driver');
                  setFeedback(null);
                  setDidAttemptSubmit(false);
                }}
                style={[styles.roleChip, role === 'driver' ? styles.roleChipActive : null]}
              >
                <Text
                  style={[styles.roleText, role === 'driver' ? styles.roleTextActive : null]}
                >
                  Driver
                </Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setRole('admin');
                  setFeedback(null);
                  setDidAttemptSubmit(false);
                }}
                style={[styles.roleChip, role === 'admin' ? styles.roleChipActive : null]}
              >
                <Text style={[styles.roleText, role === 'admin' ? styles.roleTextActive : null]}>
                  Admin
                </Text>
              </Pressable>
            </View>

            <Input
              label="Kenyan phone number"
              placeholder="+254712345678"
              keyboardType="phone-pad"
              value={phone}
              onChangeText={setPhone}
              errorText={showValidation ? validation.fieldErrors.phone : undefined}
            />
            <Input
              label="4-digit PIN"
              placeholder="1234"
              keyboardType="number-pad"
              secureTextEntry
              maxLength={4}
              value={pin}
              onChangeText={setPin}
              errorText={showValidation ? validation.fieldErrors.pin : undefined}
            />

            {feedback || actionState.notice ? (
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackTitle}>
                  {feedback ? 'Sign-in issue' : 'Ready check'}
                </Text>
                <Text style={styles.feedbackText}>{feedback ?? actionState.notice}</Text>
              </View>
            ) : null}

            {role === 'driver' ? (
              <Text style={styles.helper}>
                Demo driver accounts are preloaded. Example: Martin Njoroge, +254712345111,
                PIN 1111.
              </Text>
            ) : null}
            {role === 'admin' ? (
              <Text style={styles.helper}>
                Demo admin account: +254700000999, PIN 0000. Use this to approve drivers,
                monitor trips, and review payment and alert logs.
              </Text>
            ) : null}

            <Button
              title="Sign In"
              loading={loading}
              disabled={actionState.disabled}
              onPress={handleLogin}
            />
            {role !== 'admin' ? (
              <>
                <View style={styles.buttonSpacer} />
                <Button
                  title="Create New Account"
                  variant="secondary"
                  onPress={() => navigation.navigate('Register', { role })}
                />
              </>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  flex: {
    flex: 1,
  },
  content: {
    padding: theme.spacing.xl,
  },
  heroCard: {
    backgroundColor: theme.colors.backgroundStrong,
    borderRadius: theme.radius.lg,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  eyebrow: {
    color: '#9FB8D2',
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
  },
  subtitle: {
    marginTop: theme.spacing.sm,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
  formCard: {
    marginTop: theme.spacing.xl,
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  sectionTitle: {
    marginBottom: theme.spacing.sm,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },
  roleRow: {
    flexDirection: 'row',
    marginBottom: theme.spacing.lg,
    gap: theme.spacing.sm,
  },
  roleChip: {
    flex: 1,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: theme.colors.surfaceMuted,
  },
  roleChipActive: {
    backgroundColor: '#DCE7F9',
    borderColor: theme.colors.primary,
  },
  roleText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  roleTextActive: {
    color: theme.colors.primaryDark,
  },
  helper: {
    marginBottom: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  feedbackCard: {
    marginBottom: theme.spacing.md,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: '#DCE7F9',
    backgroundColor: '#F8FBFF',
    padding: theme.spacing.md,
  },
  feedbackTitle: {
    color: theme.colors.primaryDark,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  feedbackText: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 19,
  },
  buttonSpacer: {
    height: theme.spacing.sm,
  },
});
