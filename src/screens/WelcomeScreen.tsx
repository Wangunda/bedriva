import React from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import Button from '../components/Button';
import { appFonts, theme } from '../constants/theme';
import { RootStackParamList } from '../navigation';

type Props = NativeStackScreenProps<RootStackParamList, 'Welcome'>;

export default function WelcomeScreen({ navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const isCompact = width < 520;
  const isVeryCompact = width < 390;
  const shouldTopAlign = isCompact || height < 760;

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            justifyContent: shouldTopAlign ? 'flex-start' : 'center',
            paddingHorizontal: isCompact ? theme.spacing.lg : theme.spacing.xl,
            paddingVertical: isCompact ? theme.spacing.lg : theme.spacing.xxl,
            minHeight: height,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.canvas}>
          <View
            style={[
              styles.topGlow,
              isCompact ? { width: 140, height: 140, borderRadius: 70, top: 24 } : null,
            ]}
          />
          <View
            style={[
              styles.bottomGlow,
              isCompact
                ? { width: 140, height: 140, borderRadius: 70, bottom: 56, left: -20 }
                : null,
            ]}
          />

          <View
            style={[
              styles.logoBadge,
              isCompact
                ? {
                    width: 72,
                    height: 72,
                    borderRadius: 22,
                    marginBottom: theme.spacing.lg,
                  }
                : null,
            ]}
          >
            <Image
              source={require('../../assets/logo.png')}
              style={[
                styles.logo,
                isCompact ? { width: 44, height: 44 } : null,
              ]}
              resizeMode="contain"
            />
          </View>

          <Text
            style={[
              styles.eyebrow,
              isCompact ? { fontSize: 12, marginBottom: theme.spacing.xs } : null,
            ]}
          >
            Bedriva Enterprise Mobility
          </Text>
          <Text
            style={[
              styles.title,
              isCompact
                ? {
                    fontSize: isVeryCompact ? 24 : 27,
                    lineHeight: isVeryCompact ? 31 : 35,
                  }
                : null,
            ]}
          >
            Book a trusted driver for your own car, track the route live, and close cash
            payments with audit-ready alerts.
          </Text>
          <Text
            style={[
              styles.subtitle,
              isCompact ? { fontSize: 15, lineHeight: 22 } : null,
            ]}
          >
            Customers can request vetted drivers across Nairobi service zones. Drivers can
            manage assignments, pricing, and availability from one dashboard.
          </Text>

          <View
            style={[
              styles.panel,
              isCompact ? { marginTop: theme.spacing.xl, padding: theme.spacing.md } : null,
            ]}
          >
            <Button
              title="Create Customer Account"
              onPress={() => navigation.navigate('Register', { role: 'customer' })}
              variant="primary"
            />
            <View style={styles.spacer} />
            <Button
              title="Join as Driver"
              onPress={() => navigation.navigate('Register', { role: 'driver' })}
              variant="secondary"
            />
            <View style={styles.spacer} />
            <Button
              title="Sign In"
              onPress={() => navigation.navigate('Login')}
              variant="ghost"
            />
            <View style={styles.spacer} />
            <Button
              title="Admin Sign In"
              onPress={() => navigation.navigate('Login', { role: 'admin' })}
              variant="ghost"
            />
          </View>

          <Text
            style={[
              styles.footer,
              isCompact ? { fontSize: 12, lineHeight: 18 } : null,
            ]}
          >
            Cash payment is enabled by default. Email notifications are logged for account,
            request, and payment events.
          </Text>

          <View style={styles.legalRow}>
            <Pressable onPress={() => navigation.navigate('PrivacyPolicy')}>
              <Text style={styles.legalLink}>Privacy Policy</Text>
            </Pressable>
            <Text style={styles.legalDivider}>·</Text>
            <Pressable onPress={() => navigation.navigate('Terms')}>
              <Text style={styles.legalLink}>Terms of Service</Text>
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
  scrollContent: {
    flexGrow: 1,
  },
  canvas: {
    width: '100%',
    maxWidth: 640,
    alignSelf: 'center',
  },
  topGlow: {
    position: 'absolute',
    top: 52,
    right: -30,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: '#1E3A8A',
    opacity: 0.35,
  },
  bottomGlow: {
    position: 'absolute',
    bottom: 90,
    left: -40,
    width: 180,
    height: 180,
    borderRadius: 90,
    backgroundColor: '#0F766E',
    opacity: 0.25,
  },
  logoBadge: {
    width: 88,
    height: 88,
    borderRadius: 28,
    backgroundColor: '#153E75',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: theme.spacing.xl,
  },
  logo: {
    width: 58,
    height: 58,
  },
  eyebrow: {
    color: '#9FB8D2',
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
    marginBottom: theme.spacing.sm,
  },
  title: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 32,
    fontWeight: '800',
    lineHeight: 40,
  },
  subtitle: {
    marginTop: theme.spacing.lg,
    color: '#D6E3F2',
    fontFamily: appFonts.body,
    fontSize: 16,
    lineHeight: 24,
  },
  panel: {
    marginTop: theme.spacing.xxl,
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.12)',
    padding: theme.spacing.lg,
  },
  spacer: {
    height: theme.spacing.sm,
  },
  footer: {
    marginTop: theme.spacing.lg,
    color: '#B5C8DD',
    fontFamily: appFonts.body,
    fontSize: 13,
    lineHeight: 20,
  },
  legalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  legalLink: {
    color: '#9FB8D2',
    fontFamily: appFonts.body,
    fontSize: 13,
    textDecorationLine: 'underline',
  },
  legalDivider: {
    color: '#9FB8D2',
    fontFamily: appFonts.body,
    fontSize: 13,
  },
});
