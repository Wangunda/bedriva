import React, { useEffect, useState } from "react";
import styled from "styled-components/native";
import Button from "../components/Button";
import AsyncStorage from "@react-native-async-storage/async-storage";

export default function ProfileScreen() {
  const [user, setUser] = useState<any>(null);

  useEffect(() => {
    (async () => {
      const raw = await AsyncStorage.getItem("user");
      setUser(raw ? JSON.parse(raw) : null);
    })();
  }, []);

  async function logout() {
    await AsyncStorage.removeItem("user");
    // In a real app: navigate back to Welcome or reset auth store
  }

  // Generate initials from name
  const getInitials = (name: string) => {
    return name
      ? name
          .split(" ")
          .map((n: string) => n[0])
          .join("")
          .toUpperCase()
      : "U";
  };

  return (
    <Container>
      <Header>
        <Title>My Profile</Title>
        <Subtitle>Manage your account details</Subtitle>
      </Header>

      {user ? (
        <ProfileCard>
          {/* Avatar */}
          <AvatarWrapper>
            <Avatar>
              <AvatarText>{getInitials(user.name)}</AvatarText>
            </Avatar>
          </AvatarWrapper>

          <InfoRow>
            <Label>Name</Label>
            <Value>{user.name}</Value>
          </InfoRow>
          <InfoRow>
            <Label>Phone</Label>
            <Value>{user.phone}</Value>
          </InfoRow>

          <ButtonWrapper>
            <Button title="Logout" onPress={logout} />
          </ButtonWrapper>
        </ProfileCard>
      ) : (
        <EmptyState>
          <EmptyText>No profile found.</EmptyText>
        </EmptyState>
      )}
    </Container>
  );
}

/* ================== STYLED COMPONENTS ================== */

const Container = styled.View`
  flex: 1;
  background-color: #121212;
  padding: 20px;
`;

const Header = styled.View`
  align-items: center;
  margin-bottom: 30px;
`;

const Title = styled.Text`
  font-size: 26px;
  font-weight: 800;
  color: gold;
`;

const Subtitle = styled.Text`
  font-size: 14px;
  color: #aaa;
  margin-top: 5px;
`;

const ProfileCard = styled.View`
  background-color: #1e1e1e;
  padding: 20px;
  border-radius: 16px;
  shadow-color: #000;
  shadow-opacity: 0.15;
  shadow-radius: 6px;
  elevation: 3;
  align-items: center;
`;

const AvatarWrapper = styled.View`
  margin-bottom: 20px;
`;

const Avatar = styled.View`
  width: 90px;
  height: 90px;
  border-radius: 45px;
  background-color: gold;
  justify-content: center;
  align-items: center;
`;

const AvatarText = styled.Text`
  font-size: 32px;
  font-weight: bold;
  color: #121212;
`;

const InfoRow = styled.View`
  flex-direction: row;
  justify-content: space-between;
  width: 100%;
  padding-vertical: 12px;
  border-bottom-width: 1px;
  border-bottom-color: #333;
`;

const Label = styled.Text`
  font-size: 16px;
  font-weight: 600;
  color: #ccc;
`;

const Value = styled.Text`
  font-size: 16px;
  color: #fff;
`;

const ButtonWrapper = styled.View`
  margin-top: 30px;
  width: 100%;
`;

const EmptyState = styled.View`
  flex: 1;
  justify-content: center;
  align-items: center;
`;

const EmptyText = styled.Text`
  color: #888;
  font-size: 16px;
`;
