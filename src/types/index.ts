// src/types/index.ts
import 'react-native-reanimated';
export type User = {
  id: string;
  name: string;
  phone: string;
  email?: string;
  rating?: number;
};

export type Driver = {
  id: string;
  name: string;
  phone: string;
  vehicleModel?: string;
  vehiclePlate?: string;
  location?: { lat: number; lng: number };
  rating?: number;
  feePerKm?: number;
};

export type DriverRequest = {
  id: string;
  userId: string;
  from: string;
  to: string;
  pickupTime: string; // ISO
  status: 'searching' | 'matched' | 'ongoing' | 'completed' | 'cancelled';
  matchedDriverId?: string;
  createdAt: string;
};
