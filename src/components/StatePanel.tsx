import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Button from './Button';
import { appFonts, theme } from '../constants/theme';

type StateVariant = 'loading' | 'empty' | 'error' | 'offline';

type StatePanelProps = {
  variant?: StateVariant;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  compact?: boolean;
};

const toneByVariant: Record<StateVariant, { badge: string; badgeText: string }> = {
  loading: {
    badge: '#DCE7F9',
    badgeText: theme.colors.primaryDark,
  },
  empty: {
    badge: theme.colors.surfaceMuted,
    badgeText: theme.colors.textMuted,
  },
  error: {
    badge: '#FFF4F1',
    badgeText: theme.colors.danger,
  },
  offline: {
    badge: '#FFF4E5',
    badgeText: theme.colors.warning,
  },
};

export default function StatePanel({
  variant = 'empty',
  title,
  description,
  actionLabel,
  onAction,
  compact = false,
}: StatePanelProps) {
  const tone = toneByVariant[variant];
  const badgeLabel =
    variant === 'loading'
      ? 'Loading'
      : variant === 'offline'
        ? 'Offline'
        : variant === 'error'
          ? 'Issue'
          : 'Empty';

  return (
    <View style={[styles.card, compact ? styles.compactCard : null]}>
      <View
        style={[
          styles.badge,
          {
            backgroundColor: tone.badge,
          },
        ]}
      >
        {variant === 'loading' ? (
          <ActivityIndicator size="small" color={tone.badgeText} />
        ) : (
          <Text
            style={[
              styles.badgeText,
              {
                color: tone.badgeText,
              },
            ]}
          >
            {badgeLabel}
          </Text>
        )}
      </View>
      <Text style={styles.title}>{title}</Text>
      <Text style={styles.description}>{description}</Text>
      {actionLabel && onAction ? (
        <View style={styles.actionRow}>
          <Button
            title={actionLabel}
            variant={variant === 'error' || variant === 'offline' ? 'secondary' : 'primary'}
            onPress={onAction}
          />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    padding: theme.spacing.xl,
    ...theme.shadow,
  },
  compactCard: {
    padding: theme.spacing.lg,
  },
  badge: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    minHeight: 32,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  badgeText: {
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  title: {
    marginTop: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  description: {
    marginTop: theme.spacing.sm,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 21,
  },
  actionRow: {
    marginTop: theme.spacing.lg,
  },
});
