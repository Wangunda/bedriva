import React from 'react';
import styled from 'styled-components/native';
import { Driver } from '~/types';

const COLORS = {
  primary: '#FFD700',   // Gold
  dark: '#1E1E1E',      // Dark background
  accent: '#B8860B',    // Dark gold accent
  textLight: '#FFFFFF',
  textMuted: '#CCCCCC',
};

const Card = styled.View`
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

const Name = styled.Text`
  font-size: 18px;
  font-weight: bold;
  color: ${COLORS.primary};
  margin-bottom: 4px;
`;

const Vehicle = styled.Text`
  font-size: 16px;
  color: ${COLORS.textLight};
  margin-bottom: 4px;
`;

const Fee = styled.Text`
  font-size: 14px;
  color: ${COLORS.accent};
`;

export default function DriverCard({ driver }: { driver: Driver }) {
  return (
    <Card>
      <Name>{driver.name}</Name>
      <Vehicle>
        {driver.vehicleModel ?? 'Vehicle unknown'} • {driver.vehiclePlate ?? ''}
      </Vehicle>
      <Fee>Fee/km: {driver.feePerKm ?? 'N/A'}</Fee>
    </Card>
  );
}
