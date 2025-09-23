import React from 'react';
import { ScrollView } from 'react-native';
import styled from 'styled-components/native';

// Example Trip type
type Trip = {
  id: string;
  from: string;
  to: string;
  date: string;
  time: string;
  driverName: string;
  vehicle: string;
  fee: number;
};

const COLORS = {
  primary: '#FFD700',   // Gold
  dark: '#1E1E1E',      // Dark background
  accent: '#B8860B',    // Dark gold accent
  textLight: '#FFFFFF',
  textMuted: '#CCCCCC',
};

const Container = styled.View`
  flex: 1;
  background-color: ${COLORS.dark};
  padding: 16px;
`;

const Title = styled.Text`
  font-size: 26px;
  font-weight: bold;
  color: ${COLORS.primary};
  margin-bottom: 16px;
  text-align: center;
`;

const TripCard = styled.View`
  background-color: ${COLORS.dark};
  border-radius: 12px;
  padding: 16px;
  margin-bottom: 12px;
  shadow-color: #000;
  shadow-offset: 0px 4px;
  shadow-opacity: 0.3;
  shadow-radius: 6px;
  elevation: 4;
`;

const TripRoute = styled.Text`
  font-size: 18px;
  font-weight: bold;
  color: ${COLORS.primary};
  margin-bottom: 4px;
`;

const TripDetails = styled.Text`
  font-size: 14px;
  color: ${COLORS.textLight};
  margin-bottom: 2px;
`;

const TripFee = styled.Text`
  font-size: 14px;
  color: ${COLORS.accent};
  margin-top: 4px;
`;

export default function TripHistoryScreen() {
  // Sample trip data (replace with fetch from server/storage)
  const trips: Trip[] = [
    {
      id: '1',
      from: 'Westlands',
      to: 'Karen',
      date: '2025-09-23',
      time: '14:30',
      driverName: 'John Doe',
      vehicle: 'Toyota Prius - KBC123A',
      fee: 450,
    },
    {
      id: '2',
      from: 'CBD',
      to: 'Langata',
      date: '2025-09-20',
      time: '09:15',
      driverName: 'Jane Smith',
      vehicle: 'Honda Civic - KBA456B',
      fee: 350,
    },
  ];

  return (
    <Container>
      <Title>Trip History</Title>
      <ScrollView contentContainerStyle={{ paddingBottom: 32 }}>
        {trips.length === 0 ? (
          <TripDetails>No trips yet.</TripDetails>
        ) : (
          trips.map((trip) => (
            <TripCard key={trip.id}>
              <TripRoute>
                {trip.from} → {trip.to}
              </TripRoute>
              <TripDetails>Date: {trip.date}</TripDetails>
              <TripDetails>Time: {trip.time}</TripDetails>
              <TripDetails>Driver: {trip.driverName}</TripDetails>
              <TripDetails>Vehicle: {trip.vehicle}</TripDetails>
              <TripFee>Fee: KES {trip.fee}</TripFee>
            </TripCard>
          ))
        )}
      </ScrollView>
    </Container>
  );
}
