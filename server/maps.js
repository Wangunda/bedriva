const {
  buildPlace,
  calculateDistanceKm,
  getDriverBasePlace,
  getDriverLiveLocation,
} = require('./locations');

function getMapsConfig() {
  const apiKey = String(process.env.BEDRIVA_ORS_API_KEY || '').trim();

  if (!apiKey) {
    return null;
  }

  return {
    apiKey,
    baseUrl: 'https://api.openrouteservice.org',
  };
}

function ensureMapsConfigured() {
  const config = getMapsConfig();

  if (!config) {
    const error = new Error(
      'Maps are not configured. Set BEDRIVA_ORS_API_KEY in the backend environment.'
    );
    error.status = 503;
    throw error;
  }

  return config;
}

async function requestJson(path, options = {}) {
  const config = ensureMapsConfigured();
  const response = await fetch(`${config.baseUrl}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      Authorization: config.apiKey,
      ...(options.headers || {}),
    },
  });
  const payload = await response.json().catch(() => null);

  if (!response.ok) {
    const error = new Error(
      payload?.error?.message ||
        payload?.message ||
        'Map provider request failed. Check your routing configuration.'
    );
    error.status = response.status >= 400 && response.status < 600 ? response.status : 502;
    throw error;
  }

  return payload;
}

function parseGeocodeFeature(feature) {
  const [longitude, latitude] = feature?.geometry?.coordinates || [];
  const properties = feature?.properties || {};

  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
    return null;
  }

  return {
    name:
      String(
        properties.name ||
          properties.locality ||
          properties.label ||
          properties.street ||
          'Pinned location'
      ).trim(),
    address: String(properties.label || properties.name || 'Pinned location').trim(),
    coordinates: {
      latitude,
      longitude,
    },
  };
}

async function searchPlaces(query, focusCoordinates) {
  const searchText = String(query || '').trim();

  if (searchText.length < 3) {
    return [];
  }

  const params = new URLSearchParams({
    text: searchText,
    size: '5',
    'boundary.country': 'KEN',
  });

  if (focusCoordinates) {
    params.set('focus.point.lon', String(focusCoordinates.longitude));
    params.set('focus.point.lat', String(focusCoordinates.latitude));
  }

  const payload = await requestJson(`/geocode/search?${params.toString()}`);
  return (payload.features || []).map(parseGeocodeFeature).filter(Boolean);
}

async function reverseGeocode(coordinates) {
  const params = new URLSearchParams({
    size: '1',
    'boundary.country': 'KEN',
    'point.lon': String(coordinates.longitude),
    'point.lat': String(coordinates.latitude),
  });
  const payload = await requestJson(`/geocode/reverse?${params.toString()}`);
  const place = (payload.features || []).map(parseGeocodeFeature).find(Boolean);

  return (
    place ||
    buildPlace({
      name: 'Current location',
      address: 'Pinned location',
      coordinates,
    })
  );
}

function buildStaticRoute(origin, destination) {
  const distanceKm = calculateDistanceKm(origin.coordinates, destination.coordinates);
  return {
    distanceKm,
    durationMinutes: Math.max(distanceKm / 0.6, 1),
    etaAt: new Date(Date.now() + Math.max(distanceKm / 0.6, 1) * 60 * 1000).toISOString(),
    coordinates: [origin.coordinates, destination.coordinates],
    steps: [
      {
        instruction: `Head from ${origin.name} toward ${destination.name}.`,
        distanceKm,
        durationMinutes: Math.max(distanceKm / 0.6, 1),
        type: 'depart',
      },
    ],
  };
}

async function buildDirections(origin, destination) {
  const directDistance = calculateDistanceKm(origin.coordinates, destination.coordinates);

  if (directDistance < 0.05) {
    return buildStaticRoute(origin, destination);
  }

  if (!getMapsConfig()) {
    return buildStaticRoute(origin, destination);
  }

  const payload = await requestJson('/v2/directions/driving-car/geojson', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      coordinates: [
        [origin.coordinates.longitude, origin.coordinates.latitude],
        [destination.coordinates.longitude, destination.coordinates.latitude],
      ],
      instructions: true,
      instructions_format: 'text',
      language: 'en',
    }),
  });
  const feature = payload.features?.[0];
  const summary = feature?.properties?.summary;
  const segments = feature?.properties?.segments || [];
  const geometry = feature?.geometry?.coordinates || [];

  if (!summary || !geometry.length) {
    return buildStaticRoute(origin, destination);
  }

  return {
    distanceKm: Number(summary.distance || 0) / 1000,
    durationMinutes: Number(summary.duration || 0) / 60,
    etaAt: new Date(Date.now() + Number(summary.duration || 0) * 1000).toISOString(),
    coordinates: geometry.map(([longitude, latitude]) => ({
      latitude,
      longitude,
    })),
    steps: segments.flatMap((segment) =>
      (segment.steps || []).map((step) => ({
        instruction: step.instruction,
        distanceKm: Number(step.distance || 0) / 1000,
        durationMinutes: Number(step.duration || 0) / 60,
        type: String(step.type ?? ''),
      }))
    ),
  };
}

async function buildTripPreview(driverRow, pickup, destination) {
  const driverLocation = getDriverLiveLocation(driverRow);
  const driverBase = getDriverBasePlace(driverRow);
  const driverOrigin = buildPlace({
    name: driverRow.full_name,
    address: driverBase?.address || 'Driver current location',
    coordinates: driverLocation || driverBase?.coordinates,
  });

  if (!driverOrigin) {
    const error = new Error('Driver does not have a valid current location yet.');
    error.status = 400;
    throw error;
  }

  const driverToPickup = await buildDirections(driverOrigin, pickup);
  const tripRoute = await buildDirections(pickup, destination);
  const billableDistanceKm = Math.max(tripRoute.distanceKm, 1);

  return {
    driverToPickup,
    tripRoute,
    pickupDistanceKm: driverToPickup.distanceKm,
    tripDistanceKm: tripRoute.distanceKm,
    driverEtaMinutes: driverToPickup.durationMinutes,
    estimatedDurationMinutes: tripRoute.durationMinutes,
    amountKes: Math.round(billableDistanceKm * Number(driverRow.fee_per_km)),
  };
}

module.exports = {
  buildDirections,
  buildTripPreview,
  getMapsConfig,
  reverseGeocode,
  searchPlaces,
};
