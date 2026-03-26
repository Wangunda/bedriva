import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { appFonts, theme } from '../constants/theme';

type AvatarBadgeProps = {
  fullName: string;
  imageUri?: string;
  size?: number;
};

function getInitials(name: string) {
  return name
    .split(' ')
    .map((segment) => segment.charAt(0))
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function AvatarBadge({ fullName, imageUri, size = 64 }: AvatarBadgeProps) {
  if (imageUri) {
    return (
      <Image
        source={{ uri: imageUri }}
        style={[styles.image, { width: size, height: size, borderRadius: size / 2 }]}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width: size, height: size, borderRadius: size / 2 },
      ]}
    >
      <Text style={[styles.initials, { fontSize: size / 2.6 }]}>{getInitials(fullName)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  image: {
    backgroundColor: theme.colors.surfaceMuted,
  },
  fallback: {
    backgroundColor: theme.colors.primaryDark,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    color: theme.colors.textInverse,
    fontFamily: appFonts.heading,
    fontWeight: '700',
  },
});
