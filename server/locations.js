const SERVICE_LOCATIONS = [
  {
    key: 'westlands',
    name: 'Westlands',
    zone: 'Commercial hub',
    address: 'Westlands Road, Nairobi',
    coordinates: { latitude: -1.2676, longitude: 36.8108 },
  },
  {
    key: 'upper-hill',
    name: 'Upper Hill',
    zone: 'Corporate district',
    address: 'Upper Hill, Nairobi',
    coordinates: { latitude: -1.3006, longitude: 36.8156 },
  },
  {
    key: 'kilimani',
    name: 'Kilimani',
    zone: 'Residential zone',
    address: 'Argwings Kodhek Road, Nairobi',
    coordinates: { latitude: -1.2921, longitude: 36.7838 },
  },
  {
    key: 'karen',
    name: 'Karen',
    zone: 'Suburban south',
    address: 'Karen Shopping Centre, Nairobi',
    coordinates: { latitude: -1.3197, longitude: 36.7062 },
  },
  {
    key: 'gigiri',
    name: 'Gigiri',
    zone: 'Diplomatic zone',
    address: 'UN Avenue, Nairobi',
    coordinates: { latitude: -1.2328, longitude: 36.8052 },
  },
  {
    key: 'jkia',
    name: 'JKIA',
    zone: 'Airport corridor',
    address: 'Jomo Kenyatta International Airport, Nairobi',
    coordinates: { latitude: -1.3192, longitude: 36.9278 },
  },
];

function getLocationByKey(key) {
  return SERVICE_LOCATIONS.find((location) => location.key === key) ?? null;
}

function toRadians(value) {
  return (value * Math.PI) / 180;
}

function calculateDistanceKm(origin, destination) {
  const earthRadiusKm = 6371;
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

  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function normalizeCoordinates(value) {
  if (!value) {
    return null;
  }

  const latitude = Number.parseFloat(String(value.latitude ?? value.lat ?? '').trim());
  const longitude = Number.parseFloat(String(value.longitude ?? value.lng ?? '').trim());

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    latitude,
    longitude,
  };
}

function buildPlace({ name, address, coordinates }) {
  const normalizedCoordinates = normalizeCoordinates(coordinates);

  if (!normalizedCoordinates) {
    return null;
  }

  return {
    name: String(name || address || 'Pinned location').trim(),
    address: String(address || name || 'Pinned location').trim(),
    coordinates: normalizedCoordinates,
  };
}

function resolvePlaceFromKey(key) {
  const serviceLocation = getLocationByKey(key);

  if (!serviceLocation) {
    return null;
  }

  return buildPlace(serviceLocation);
}

function resolveStoredPlace(row, prefix) {
  const place = buildPlace({
    name: row[`${prefix}_name`],
    address: row[`${prefix}_address`],
    coordinates: {
      latitude: row[`${prefix}_lat`],
      longitude: row[`${prefix}_lng`],
    },
  });

  if (place) {
    return place;
  }

  return resolvePlaceFromKey(row[`${prefix}_key`]);
}

function getDriverBasePlace(driver) {
  return resolvePlaceFromKey(driver.location_key);
}

function getDriverLiveLocation(driver) {
  const coordinates = normalizeCoordinates({
    latitude: driver.current_lat,
    longitude: driver.current_lng,
  });

  if (!coordinates) {
    const fallback = getDriverBasePlace(driver);

    if (!fallback) {
      return null;
    }

    return {
      ...fallback.coordinates,
      heading: null,
      speedKph: null,
      updatedAt: driver.last_location_at || driver.updated_at || null,
    };
  }

  return {
    ...coordinates,
    heading:
      driver.current_heading === null || driver.current_heading === undefined
        ? null
        : Number(driver.current_heading),
    speedKph:
      driver.current_speed_kph === null || driver.current_speed_kph === undefined
        ? null
        : Number(driver.current_speed_kph),
    updatedAt: driver.last_location_at || driver.updated_at || null,
  };
}

module.exports = {
  SERVICE_LOCATIONS,
  buildPlace,
  calculateDistanceKm,
  getDriverBasePlace,
  getDriverLiveLocation,
  getLocationByKey,
  normalizeCoordinates,
  resolvePlaceFromKey,
  resolveStoredPlace,
};
