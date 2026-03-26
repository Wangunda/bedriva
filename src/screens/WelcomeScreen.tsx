import React from 'react';
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import { appFonts, theme } from '../constants/theme';
import { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

const FEATURES = [
  { icon: 'shield-checkmark-outline' as const, label: 'Vetted drivers' },
  { icon: 'navigate-outline' as const, label: 'Live tracking' },
  { icon: 'receipt-outline' as const, label: 'Audit alerts' },
];

export default function WelcomeScreen({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 520;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          {
            paddingHorizontal: isCompact ? theme.spacing.lg : theme.spacing.xl,
            minHeight: height,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Ambient glows */}
        <View style={styles.glowTop} />
        <View style={styles.glowBottom} />

        <View style={styles.canvas}>
          {/* ── Hero ─────────────────────────────────────────────────────── */}
          <View style={styles.hero}>
            <View style={styles.logoBadge}>
              <Image
                source={require('../../assets/logo.png')}
                style={styles.logo}
                resizeMode="contain"
              />
            </View>

            <Text style={styles.brandEyebrow}>Bedriva</Text>

            <Text style={[styles.heroTitle, isCompact && { fontSize: 34, lineHeight: 42 }]}>
              Your car.{'\n'}A trusted{'\n'}driver.
            </Text>

            <Text style={styles.heroBody}>
              Book a vetted designated driver across Nairobi — track the route
              live, pay cash, and receive audit-ready notifications.
            </Text>

            {/* Feature pills */}
            <View style={styles.pillRow}>
              {FEATURES.map((f) => (
                <View key={f.icon} style={styles.pill}>
                  <Ionicons name={f.icon} size={12} color="#7FA8C9" />
                  <Text style={styles.pillText}>{f.label}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* ── Actions ──────────────────────────────────────────────────── */}
          <View style={styles.actions}>
            <Button
              title="Create Customer Account"
              onPress={() => navigation.navigate('Register', { role: 'customer' })}
              variant="primary"
            />
            <View style={styles.btnGap} />
            <Button
              title="Join as Driver"
              onPress={() => navigation.navigate('Register', { role: 'driver' })}
              variant="secondary"
            />

            {/* Divider */}
            <View style={styles.orRow}>
              <View style={styles.orLine} />
              <Text style={styles.orText}>already have an account?</Text>
              <View style={styles.orLine} />
            </View>

            <Pressable
              style={({ pressed }) => [styles.signInBtn, pressed && styles.signInBtnPressed]}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.signInBtnText}>Sign In</Text>
            </Pressable>
          </View>

          {/* ── Footer ───────────────────────────────────────────────────── */}
          <View style={styles.footer}>
            <Pressable onPress={() => navigation.navigate('Login', { role: 'admin' })}>
              <Text style={styles.footerLink}>Admin</Text>
            </Pressable>
            <Text style={styles.footerDot}>·</Text>
            <Pressable onPress={() => navigation.navigate('PrivacyPolicy')}>
              <Text style={styles.footerLink}>Privacy</Text>
            </Pressable>
            <Text style={styles.footerDot}>·</Text>
            <Pressable onPress={() => navigation.navigate('Terms')}>
              <Text style={styles.footerLink}>Terms</Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.backgroundStrong,
  },
  scroll: {
    flexGrow: 1,
    paddingBottom: theme.spacing.xxl,
  },

  // ── Ambient glows ────────────────────────────────────────────────────────
  glowTop: {
    position: 'absolute',
    top: 36,
    right: -24,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#1E3A8A',
    opacity: 0.28,
  },
  glowBottom: {
    position: 'absolute',
    bottom: 100,
    left: -36,
    width: 200,
    height: 200,
    borderRadius: 100,
    backgroundColor: '#0F766E',
    opacity: 0.18,
  },

  canvas: {
    flex: 1,
    maxWidth: 480,
    alignSelf: 'center',
    width: '100%',
  },

  // ── Hero ─────────────────────────────────────────────────────────────────
  hero: {
    paddingTop: 60,
    paddingBottom: 44,
  },
  logoBadge: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: '#153E75',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 26,
  },
  logo: {
    width: 50,
    height: 50,
  },
  brandEyebrow: {
    color: '#7FA8C9',
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  heroTitle: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 42,
    fontWeight: '800',
    lineHeight: 50,
    marginBottom: 18,
  },
  heroBody: {
    color: '#C0D6EA',
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 26,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(255,255,255,0.07)',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
  },
  pillText: {
    color: '#7FA8C9',
    fontFamily: appFonts.body,
    fontSize: 12,
  },

  // ── Actions ──────────────────────────────────────────────────────────────
  actions: {
    marginBottom: theme.spacing.xl,
  },
  btnGap: {
    height: 10,
  },
  orRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 20,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  orText: {
    color: '#5C7A94',
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  signInBtn: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: 'rgba(255,255,255,0.06)',
    paddingVertical: 15,
    alignItems: 'center',
  },
  signInBtnPressed: {
    opacity: 0.65,
  },
  signInBtnText: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 15,
    fontWeight: '700',
  },

  // ── Footer ───────────────────────────────────────────────────────────────
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    paddingVertical: theme.spacing.sm,
  },
  footerLink: {
    color: '#5C7A94',
    fontFamily: appFonts.body,
    fontSize: 12,
  },
  footerDot: {
    color: '#3A5068',
    fontSize: 12,
  },
});
