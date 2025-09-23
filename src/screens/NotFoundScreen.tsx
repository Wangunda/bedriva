import React from 'react';
import styled from 'styled-components/native';

const COLORS = {
  primary: '#FFD700',   // Gold
  dark: '#1E1E1E',      // Dark background
  textLight: '#FFFFFF',
  textMuted: '#CCCCCC',
};

const Container = styled.View`
  flex: 1;
  background-color: ${COLORS.dark};
  justify-content: center;
  align-items: center;
  padding: 24px;
`;

const Title = styled.Text`
  font-size: 28px;
  font-weight: bold;
  color: ${COLORS.primary};
  margin-bottom: 12px;
  text-align: center;
`;

const Message = styled.Text`
  font-size: 16px;
  color: ${COLORS.textMuted};
  text-align: center;
`;

export default function NotFoundScreen() {
  return (
    <Container>
      <Title>Not Found</Title>
      <Message>We couldn't find that screen.</Message>
    </Container>
  );
}
