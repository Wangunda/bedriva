import { getLocationByKey } from '../constants/locations';
import { DriverProfile, Place } from '../types';
import { calculateDistanceKm } from '../utils/geo';

function getDriverReferenceCoordinates(driver: DriverProfile) {
  if (driver.currentLocation) {
    return driver.currentLocation;
  }

  return getLocationByKey(driver.locationKey)?.coordinates ?? null;
}

export function estimateDriverDistanceToPickup(driver: DriverProfile, pickup: Place | null) {
  const referenceCoordinates = getDriverReferenceCoordinates(driver);

  if (!pickup || !referenceCoordinates) {
    return null;
  }

  return calculateDistanceKm(referenceCoordinates, pickup.coordinates);
}

export function rankDriversForPickup(drivers: DriverProfile[], pickup: Place | null) {
  if (!pickup) {
    return drivers
      .filter((driver) => driver.available)
      .sort((left, right) => left.feePerKm - right.feePerKm);
  }

  return drivers
    .filter((driver) => driver.available)
    .map((driver) => ({
      driver,
      distanceToPickup: estimateDriverDistanceToPickup(driver, pickup) ?? Number.MAX_SAFE_INTEGER,
    }))
    .sort((left, right) => {
      const scoreLeft = left.distanceToPickup + left.driver.feePerKm / 20 - left.driver.experienceYears / 10;
      const scoreRight =
        right.distanceToPickup + right.driver.feePerKm / 20 - right.driver.experienceYears / 10;

      return scoreLeft - scoreRight;
    })
    .map((entry) => entry.driver);
}
