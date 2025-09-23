import React, { useEffect, useState } from 'react';
import { ScrollView, ActivityIndicator, Platform } from 'react-native';
import styled from 'styled-components/native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '~/navigation';
import { getRequestById, findDriversForRequest } from '../services/driverMatching';
import DriverCard from '../components/DriverCard';

type Props = NativeStackScreenProps<RootStackParamList, 'DriverMatch'>;

const COLORS = {
  primary: '#FFD700', // Gold
  dark: '#1E1E1E',   // Dark background
  accent: '#B8860B', // Dark gold accent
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

const Message = styled.Text`
  font-size: 16px;
  color: ${COLORS.textMuted};
  text-align: center;
  margin-top: 32px;
`;

const LoaderContainer = styled.View`
  flex: 1;
  justify-content: center;
  align-items: center;
`;

export default function DriverMatchScreen({ route, navigation }: Props) {
  const requestId = route.params?.requestId;
  const [drivers, setDrivers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      if (!requestId) return navigation.replace('NotFound');
      const request = await getRequestById(requestId);
      const found = await findDriversForRequest(request);
      setDrivers(found);
      setLoading(false);
    }
    load();
  }, []);

  if (loading) {
    return (
      <LoaderContainer>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Message>Searching for drivers...</Message>
      </LoaderContainer>
    );
  }

  return (
    <Container>
      <Title>Found Drivers</Title>
      {drivers.length === 0 ? (
        <Message>No drivers nearby right now — try again later.</Message>
      ) : (
        <ScrollView
          contentContainerStyle={{ paddingBottom: 32 }}
          showsVerticalScrollIndicator={false}
        >
          {drivers.map((driver) => (
            <DriverCard key={driver.id} driver={driver} />
          ))}
        </ScrollView>
      )}
    </Container>
  );
}
