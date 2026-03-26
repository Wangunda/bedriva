import { Place, ServiceLocation } from '../types';

export const SERVICE_LOCATIONS: ServiceLocation[] = [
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
    address: 'Jomo Kenyatta International Airport',
    coordinates: { latitude: -1.3192, longitude: 36.9278 },
  },
];

export function getLocationByKey(key: string) {
  return SERVICE_LOCATIONS.find((location) => location.key === key);
}

export function serviceLocationToPlace(location: ServiceLocation): Place {
  return {
    name: location.name,
    address: location.address,
    coordinates: location.coordinates,
  };
}
