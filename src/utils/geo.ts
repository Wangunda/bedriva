import { Coordinates } from '../types';

const EARTH_RADIUS_KM = 6371;

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

export function calculateDistanceKm(origin: Coordinates, destination: Coordinates) {
  const deltaLatitude = toRadians(destination.latitude - origin.latitude);
  const deltaLongitude = toRadians(destination.longitude - origin.longitude);
  const originLatitude = toRadians(origin.latitude);
  const destinationLatitude = toRadians(destination.latitude);

  const a =
    Math.sin(deltaLatitude / 2) * Math.sin(deltaLatitude / 2) +
    Math.sin(deltaLongitude / 2) *
      Math.sin(deltaLongitude / 2) *
      Math.cos(originLatitude) *
      Math.cos(destinationLatitude);

  return EARTH_RADIUS_KM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function interpolateCoordinates(
  start: Coordinates,
  end: Coordinates,
  progress: number
): Coordinates {
  return {
    latitude: start.latitude + (end.latitude - start.latitude) * progress,
    longitude: start.longitude + (end.longitude - start.longitude) * progress,
  };
}

export function mergeRouteCoordinates(...segments: Coordinates[][]) {
  const merged: Coordinates[] = [];

  for (const segment of segments) {
    for (const point of segment) {
      const previous = merged[merged.length - 1];

      if (
        previous &&
        Math.abs(previous.latitude - point.latitude) < 0.000001 &&
        Math.abs(previous.longitude - point.longitude) < 0.000001
      ) {
        continue;
      }

      merged.push(point);
    }
  }

  return merged;
}

export function getMapRegion(points: Coordinates[]) {
  if (!points.length) {
    return {
      latitude: -1.286389,
      longitude: 36.817223,
      latitudeDelta: 0.12,
      longitudeDelta: 0.12,
    };
  }

  const latitudes = points.map((point) => point.latitude);
  const longitudes = points.map((point) => point.longitude);
  const minLatitude = Math.min(...latitudes);
  const maxLatitude = Math.max(...latitudes);
  const minLongitude = Math.min(...longitudes);
  const maxLongitude = Math.max(...longitudes);

  return {
    latitude: (minLatitude + maxLatitude) / 2,
    longitude: (minLongitude + maxLongitude) / 2,
    latitudeDelta: Math.max(0.08, (maxLatitude - minLatitude) * 1.8),
    longitudeDelta: Math.max(0.08, (maxLongitude - minLongitude) * 1.8),
  };
}
