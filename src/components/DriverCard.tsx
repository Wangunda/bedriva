import React from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { theme, appFonts } from '../constants/theme';
import { DriverProfile } from '../types';
import {
  formatDriverVerificationStatus,
  formatKes,
  formatRating,
  formatYears,
} from '../utils/formatters';

type DriverCardProps = {
  driver: DriverProfile;
  subtitle?: string;
  selected?: boolean;
  onPress?: () => void;
  actionLabel?: string;
  compact?: boolean;
};

function getInitials(name: string) {
  return name
    .split(' ')
    .map((segment) => segment.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function DriverCard({
  driver,
  subtitle,
  selected,
  onPress,
  actionLabel,
  compact,
}: DriverCardProps) {
  if (compact) {
    return (
      <Pressable
        disabled={!onPress}
        style={({ pressed }) => [
          styles.compactCard,
          pressed && onPress ? styles.pressedCard : null,
        ]}
        onPress={onPress}
      >
        {driver.profileImageUri ? (
          <Image source={{ uri: driver.profileImageUri }} style={styles.compactAvatar} />
        ) : (
          <View style={[styles.compactAvatar, styles.avatarFallback]}>
            <Text style={styles.compactAvatarText}>{getInitials(driver.fullName)}</Text>
          </View>
        )}
        <View style={styles.compactBody}>
          <Text style={styles.compactName} numberOfLines={1}>{driver.fullName}</Text>
          <Text style={styles.compactMeta} numberOfLines={1}>
            {formatRating(driver.averageRating, driver.reviewCount)}  ·  {formatKes(driver.feePerKm)}/km
            {subtitle ? `  ·  ${subtitle}` : ''}
          </Text>
        </View>
        <View style={[styles.badge, driver.available ? styles.badgeOpen : styles.badgeBusy]}>
          <Text style={[styles.badgeText, driver.available ? styles.badgeTextOpen : styles.badgeTextBusy]}>
            {driver.available ? 'Free' : 'Busy'}
          </Text>
        </View>
      </Pressable>
    );
  }

  return (
    <Pressable
      disabled={!onPress}
      style={({ pressed }) => [
        styles.card,
        selected ? styles.selectedCard : null,
        pressed && onPress ? styles.pressedCard : null,
      ]}
      onPress={onPress}
    >
      <View style={styles.headerRow}>
        <View style={styles.avatarWrap}>
          {driver.profileImageUri ? (
            <Image source={{ uri: driver.profileImageUri }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatar, styles.avatarFallback]}>
              <Text style={styles.avatarText}>{getInitials(driver.fullName)}</Text>
            </View>
          )}
        </View>
        <View style={styles.headerText}>
          <Text style={styles.name}>{driver.fullName}</Text>
          <Text style={styles.meta}>
            {formatYears(driver.experienceYears)} experience
          </Text>
          <Text style={styles.meta}>
            {formatKes(driver.feePerKm)} / km
          </Text>
          <Text style={styles.meta}>
            {formatRating(driver.averageRating, driver.reviewCount)}
          </Text>
        </View>
        <View style={[styles.badge, driver.available ? styles.badgeOpen : styles.badgeBusy]}>
          <Text
            style={[styles.badgeText, driver.available ? styles.badgeTextOpen : styles.badgeTextBusy]}
          >
            {driver.available ? 'Available' : 'On trip'}
          </Text>
        </View>
      </View>

      <View style={styles.statusRow}>
        <View
          style={[
            styles.statusBadge,
            driver.verificationStatus === 'verified'
              ? styles.verifiedBadge
              : styles.reviewBadge,
          ]}
        >
          <Text
            style={[
              styles.statusBadgeText,
              driver.verificationStatus === 'verified'
                ? styles.verifiedBadgeText
                : styles.reviewBadgeText,
            ]}
          >
            {formatDriverVerificationStatus(driver.verificationStatus)}
          </Text>
        </View>
      </View>

      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}

      {actionLabel ? <Text style={styles.actionLabel}>{actionLabel}</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.sm,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: 10,
    marginBottom: 8,
    gap: theme.spacing.sm,
  },
  compactAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    flexShrink: 0,
  },
  compactAvatarText: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  compactBody: {
    flex: 1,
  },
  compactName: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
  },
  compactMeta: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    marginTop: 1,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.lg,
    borderWidth: 1,
    borderColor: theme.colors.border,
    padding: theme.spacing.lg,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  selectedCard: {
    borderColor: theme.colors.primary,
    borderWidth: 2,
  },
  pressedCard: {
    opacity: 0.92,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    marginRight: theme.spacing.md,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  avatarFallback: {
    backgroundColor: theme.colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  name: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 18,
    fontWeight: '700',
  },
  meta: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 13,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeOpen: {
    backgroundColor: '#E4F7EE',
  },
  badgeBusy: {
    backgroundColor: '#FFF4E5',
  },
  badgeText: {
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  badgeTextOpen: {
    color: theme.colors.success,
  },
  badgeTextBusy: {
    color: theme.colors.warning,
  },
  subtitle: {
    marginTop: theme.spacing.md,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 14,
    lineHeight: 20,
  },
  actionLabel: {
    marginTop: theme.spacing.sm,
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 13,
    fontWeight: '700',
  },
  statusRow: {
    flexDirection: 'row',
    gap: theme.spacing.sm,
    marginTop: theme.spacing.md,
  },
  statusBadge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  verifiedBadge: {
    backgroundColor: '#E4F7EE',
  },
  reviewBadge: {
    backgroundColor: '#FFF4E5',
  },
  statusBadgeText: {
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },
  verifiedBadgeText: {
    color: theme.colors.success,
  },
  reviewBadgeText: {
    color: theme.colors.warning,
  },
});
