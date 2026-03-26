import React from 'react';
import Constants from 'expo-constants';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { appFonts, theme } from '../constants/theme';
import { Coordinates, Place } from '../types';
import { calculateDistanceKm, getMapRegion } from '../utils/geo';

type RouteMapProps = {
  points: Coordinates[];
  pickup: Place;
  destination: Place;
  movingPoint?: Coordinates;
  movingLabel?: string;
  height?: number;
};

// react-native-maps requires a native development build — it is NOT bundled in
// Expo Go.  Attempting to import it statically crashes the screen because the
// underlying TurboModule (RNMaps) is not registered.  We detect Expo Go at
// runtime and skip the native map entirely, showing a route-summary card instead.
const isExpoGo = Constants.executionEnvironment === 'storeClient';

// In LOCAL_MODE (stakeholder APK) there is no Google Maps API key embedded in
// the build, so MapView throws java.lang.IllegalStateException: API key not found
// and crashes the entire app.  Skip native map and show the route-summary fallback.
const isLocalMode = process.env.EXPO_PUBLIC_LOCAL_MODE === 'true';

// ── Expo Go fallback ──────────────────────────────────────────────────────────
function RouteFallback({
  pickup,
  destination,
  movingPoint,
  movingLabel = 'Driver',
  height = 280,
}: Omit<RouteMapProps, 'points'>) {
  const distanceKm = calculateDistanceKm(pickup.coordinates, destination.coordinates);

  return (
    <View style={[fallback.card, { minHeight: height }]}>
      {/* Header notice */}
      <View style={fallback.headerRow}>
        <Ionicons name="map-outline" size={16} color={theme.colors.textMuted} />
        <Text style={fallback.headerText}>
          Live map requires the Bedriva development build
        </Text>
      </View>

      {/* Route track */}
      <View style={fallback.routeRow}>
        <View style={fallback.track}>
          <View style={fallback.originDot} />
          <View style={fallback.trackLine} />
          {movingPoint ? <View style={fallback.driverDot} /> : null}
          <View style={fallback.destDot} />
        </View>

        <View style={fallback.labels}>
          <Text style={fallback.stopLabel} numberOfLines={2}>
            {pickup.name}
          </Text>
          <Text style={fallback.stopAddress} numberOfLines={1}>
            {pickup.address}
          </Text>

          {movingPoint ? (
            <View style={fallback.driverRow}>
              <Ionicons name="navigate" size={12} color={theme.colors.primary} />
              <Text style={fallback.driverLabel} numberOfLines={1}>
                {movingLabel} — en route
              </Text>
            </View>
          ) : null}

          <Text style={[fallback.stopLabel, fallback.destLabel]} numberOfLines={2}>
            {destination.name}
          </Text>
          <Text style={fallback.stopAddress} numberOfLines={1}>
            {destination.address}
          </Text>
        </View>
      </View>

      {/* Stats strip */}
      <View style={fallback.statsRow}>
        <View style={fallback.stat}>
          <Ionicons name="resize-outline" size={13} color={theme.colors.primary} />
          <Text style={fallback.statText}>~{distanceKm.toFixed(1)} km straight-line</Text>
        </View>
        <View style={fallback.stat}>
          <Ionicons name="location-outline" size={13} color={theme.colors.textMuted} />
          <Text style={fallback.statText}>Nairobi service zone</Text>
        </View>
      </View>
    </View>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function RouteMap({
  points,
  pickup,
  destination,
  movingPoint,
  movingLabel = 'Driver',
  height = 280,
}: RouteMapProps) {
  // ── Expo Go / LOCAL_MODE path: native map not available ────────────────────
  if (isExpoGo || isLocalMode) {
    return (
      <RouteFallback
        pickup={pickup}
        destination={destination}
        movingPoint={movingPoint}
        movingLabel={movingLabel}
        height={height}
      />
    );
  }

  // ── Dev / production build path: native map available ─────────────────────
  // Use require() rather than a top-level import so that the native module is
  // never touched in Expo Go (the early return above already guards against
  // that, but keeping require() local avoids any module-level evaluation).
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const RNMaps = require('react-native-maps') as typeof import('react-native-maps');
    const MapView = RNMaps.default;
    const { Marker, Polyline } = RNMaps;
    const region = getMapRegion(points);

    return (
      <View style={styles.wrapper}>
        <MapView
          style={[styles.map, { height }]}
          initialRegion={region}
          region={region}
        >
          {movingPoint ? (
            <Marker
              coordinate={movingPoint}
              title={movingLabel}
              description={movingLabel}
              pinColor={theme.colors.primary}
            />
          ) : null}
          <Marker
            coordinate={pickup.coordinates}
            title="Pickup"
            description={pickup.name}
          />
          <Marker
            coordinate={destination.coordinates}
            title="Destination"
            description={destination.name}
            pinColor={theme.colors.accent}
          />
          <Polyline
            coordinates={points}
            strokeColor={theme.colors.primary}
            strokeWidth={4}
          />
        </MapView>
      </View>
    );
  } catch {
    // Native module failed to load even in a non-Expo-Go context — show fallback
    return (
      <RouteFallback
        pickup={pickup}
        destination={destination}
        movingPoint={movingPoint}
        movingLabel={movingLabel}
        height={height}
      />
    );
  }
}

// ── Styles: full map (dev/prod builds) ───────────────────────────────────────
const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  map: {
    width: '100%',
    borderRadius: theme.radius.md,
  },
});

// ── Styles: route fallback (Expo Go) ─────────────────────────────────────────
const fallback = StyleSheet.create({
  card: {
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surfaceMuted,
    padding: theme.spacing.lg,
    justifyContent: 'center',
  },

  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: theme.spacing.lg,
  },
  headerText: {
    flex: 1,
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 16,
  },

  // Route track (dots + line)
  routeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: theme.spacing.md,
    marginBottom: theme.spacing.lg,
  },
  track: {
    alignItems: 'center',
    width: 14,
    paddingTop: 3,
    gap: 0,
  },
  originDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: theme.colors.primary,
    borderWidth: 2,
    borderColor: theme.colors.primaryDark,
  },
  trackLine: {
    width: 2,
    flex: 1,
    minHeight: 28,
    backgroundColor: theme.colors.border,
    marginVertical: 4,
  },
  driverDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: theme.colors.primary,
    marginVertical: 4,
  },
  destDot: {
    width: 10,
    height: 10,
    borderRadius: 2,
    backgroundColor: theme.colors.text,
  },

  // Stop labels
  labels: {
    flex: 1,
    gap: 2,
  },
  stopLabel: {
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 20,
  },
  destLabel: {
    marginTop: theme.spacing.md,
  },
  stopAddress: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
    lineHeight: 16,
  },
  driverRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: theme.spacing.sm,
    marginBottom: theme.spacing.sm,
    backgroundColor: '#EEF3FB',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
    alignSelf: 'flex-start',
  },
  driverLabel: {
    color: theme.colors.primary,
    fontFamily: appFonts.heading,
    fontSize: 12,
    fontWeight: '700',
  },

  // Stats strip
  statsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: theme.spacing.md,
    borderTopWidth: 1,
    borderTopColor: theme.colors.border,
    paddingTop: theme.spacing.md,
  },
  stat: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  statText: {
    color: theme.colors.textMuted,
    fontFamily: appFonts.body,
    fontSize: 12,
  },
});
