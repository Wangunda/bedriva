import React from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import { theme } from '../constants/theme';
import { Coordinates, Place } from '../types';
import { getMapRegion } from '../utils/geo';

type RouteMapProps = {
  points: Coordinates[];
  pickup: Place;
  destination: Place;
  movingPoint?: Coordinates;
  movingLabel?: string;
  height?: number;
};

export default function RouteMap({
  points,
  pickup,
  destination,
  movingPoint,
  movingLabel = 'Driver',
  height = 280,
}: RouteMapProps) {
  return (
    <View style={styles.wrapper}>
      <MapView
        style={[styles.map, { height }]}
        initialRegion={getMapRegion(points)}
        region={getMapRegion(points)}
      >
        {movingPoint ? (
          <Marker
            coordinate={movingPoint}
            title={movingLabel}
            description={movingLabel}
            pinColor={theme.colors.primary}
          />
        ) : null}
        <Marker coordinate={pickup.coordinates} title="Pickup" description={pickup.name} />
        <Marker
          coordinate={destination.coordinates}
          title="Destination"
          description={destination.name}
          pinColor={theme.colors.accent}
        />
        <Polyline coordinates={points} strokeColor={theme.colors.primary} strokeWidth={4} />
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    width: '100%',
  },
  map: {
    width: '100%',
    borderRadius: theme.radius.md,
  },
});
