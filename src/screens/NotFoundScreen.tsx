import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { appFonts, theme } from '../constants/theme';

export default function NotFoundScreen() {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.card}>
        <Text style={styles.title}>Screen unavailable</Text>
        <Text style={styles.text}>
          The requested route could not be loaded in this Bedriva build.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.colors.background,
    justifyContent: 'center',
    padding: theme.spacing.xl,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  title: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 24,
    fontWeight: '700',
  },
  text: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 15,
    lineHeight: 22,
  },
});
