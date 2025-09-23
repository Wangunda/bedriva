import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import styled from 'styled-components/native';
import Input from '../components/Input';
import Button from '../components/Button';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { RootStackParamList } from '~/navigation';
import { createRequest } from '../services/driverMatching';

type Props = NativeStackScreenProps<RootStackParamList, 'RequestDriver'>;

// Theme colors
const COLORS = {
  primary: '#FFD700', // Gold
  dark: '#1E1E1E', // Dark background
  accent: '#B8860B', // Dark gold accent
  textLight: '#FFFFFF',
};

const Container = styled(KeyboardAvoidingView)`
  flex: 1;
  background-color: ${COLORS.dark};
`;

const ScrollContainer = styled(ScrollView).attrs(() => ({
  contentContainerStyle: { padding: 24 },
}))``;

const Title = styled.Text`
  font-size: 28px;
  font-weight: bold;
  color: ${COLORS.primary};
  margin-bottom: 24px;
  text-align: center;
`;

const StyledButton = styled(Button)`
  background-color: ${COLORS.primary};
  margin-top: 24px;
  border-radius: 12px;
`;

export default function RequestDriverScreen({ navigation }: Props) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [pickupTime, setPickupTime] = useState('');

  async function handleRequest() {
    const request = await createRequest({ from, to, pickupTime });
    navigation.replace('DriverMatch', { requestId: request.id });
  }

  return (
    <Container behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollContainer>
        <Title>Request Driver</Title>

        <Input
          label="Pickup (from)"
          placeholder="e.g. Westlands"
          value={from}
          onChangeText={setFrom}
          placeholderTextColor="#CCC"
          style={{ marginBottom: 16 }}
        />

        <Input
          label="Destination (to)"
          placeholder="e.g. Karen"
          value={to}
          onChangeText={setTo}
          placeholderTextColor="#CCC"
          style={{ marginBottom: 16 }}
        />

        <Input
          label="Pickup time (ISO)"
          placeholder="YYYY-MM-DDTHH:mm"
          value={pickupTime}
          onChangeText={setPickupTime}
          placeholderTextColor="#CCC"
          style={{ marginBottom: 16 }}
        />

        <StyledButton title="Search Drivers" onPress={handleRequest} />
      </ScrollContainer>
    </Container>
  );
}
