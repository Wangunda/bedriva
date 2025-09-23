import React from "react";
import { ScrollView } from "react-native";
import styled from "styled-components/native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "~/navigation";
import Button from "../components/Button";

type Props = NativeStackScreenProps<RootStackParamList, "Home">;

export default function HomeScreen({ navigation }: Props) {
  return (
    <Container>
      <ScrollContent>
        <Title>Find a Driver</Title>
        <Subtitle>
          Need someone to drive your car? Request a driver for now or schedule
          for later.
        </Subtitle>

        <Button
          title="Request a Driver Now"
          onPress={() => navigation.navigate("RequestDriver")}
        />
        <Spacer />
        <Button
          title="Driver Matches"
          onPress={() => navigation.navigate("DriverMatch")}
        />
        <Spacer />
        <Button
          title="Trip History"
          onPress={() => navigation.navigate("TripHistory")}
        />
        <Spacer />
        <Button
          title="Profile"
          onPress={() => navigation.navigate("Profile")}
        />
      </ScrollContent>

      {/* Bottom Navigation */}
      <BottomNav>
        <NavButton onPress={() => navigation.navigate("Home")}>
          <NavText>🏠 Home</NavText>
        </NavButton>
        <NavButton onPress={() => navigation.navigate("Profile")}>
          <NavText>👤 Profile</NavText>
        </NavButton>
      </BottomNav>
    </Container>
  );
}

/* ================== STYLED COMPONENTS ================== */
const Container = styled.View`
  flex: 1;
  background-color: #121212;
`;

const ScrollContent = styled.ScrollView.attrs({
  contentContainerStyle: {
    padding: 20,
    paddingBottom: 100, // leave space for bottom nav
  },
})``;

const Title = styled.Text`
  font-size: 24px;
  font-weight: 800;
  color: gold;
  margin-bottom: 10px;
`;

const Subtitle = styled.Text`
  font-size: 16px;
  color: #ccc;
  margin-bottom: 20px;
  line-height: 22px;
`;

const Spacer = styled.View`
  height: 14px;
`;

const BottomNav = styled.View`
  position: absolute;
  bottom: 0;
  left: 0;
  right: 0;
  background-color: #1e1e1e;
  flex-direction: row;
  justify-content: space-around;
  padding: 14px 0;
  border-top-width: 1px;
  border-top-color: gold;
`;

const NavButton = styled.TouchableOpacity`
  align-items: center;
`;

const NavText = styled.Text`
  color: gold;
  font-size: 16px;
  font-weight: 600;
`;
