import { DriverRequest, Driver } from '~/types';
import { v4 as uuidv4 } from 'uuid';

// simple in-memory store for demo purposes
const requests: Record<string, DriverRequest> = {};
const drivers: Driver[] = [
  { id: 'd1', name: 'John Doe', phone: '+254700000001', vehicleModel: 'Toyota Axio', vehiclePlate: 'KCA 123A', feePerKm: 30, rating: 4.8 },
  { id: 'd2', name: 'Mary W', phone: '+254700000002', vehicleModel: 'Nissan Note', vehiclePlate: 'KDA 456B', feePerKm: 28, rating: 4.6 },
];

// create a request
export async function createRequest(input: { from: string; to: string; pickupTime: string }) {
  const id = uuidv4();
  const r: DriverRequest = {
    id,
    userId: 'u1',
    from: input.from,
    to: input.to,
    pickupTime: input.pickupTime || new Date().toISOString(),
    status: 'searching',
    createdAt: new Date().toISOString()
  };
  requests[id] = r;
  // simulate async
  return new Promise<DriverRequest>((res) => setTimeout(() => res(r), 500));
}

export async function getRequestById(id: string) {
  return requests[id];
}

export async function findDriversForRequest(request: DriverRequest) {
  // very simple: return available drivers list ordered by rating
  return drivers.sort((a,b) => (b.rating ?? 0) - (a.rating ?? 0));
}
