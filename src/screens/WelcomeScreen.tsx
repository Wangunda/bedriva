import React from "react";
import { Image } from "react-native";
import styled from "styled-components/native";
import Button from "../components/Button";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "~/navigation";

type Props = NativeStackScreenProps<RootStackParamList, "Welcome">;

export default function WelcomeScreen({ navigation }: Props) {
  return (
    <Container>
      {/* Logo / Hero Image */}
      <Logo
        source={require("../../assets/logo.png")}
        resizeMode="contain"
      />

      {/* App Title */}
      <Title>Welcome to Bedriva</Title>

      {/* Tagline */}
      <Tagline>
        Request a driver to drive your car for a small fee — safe, convenient,
        and easy.
      </Tagline>

      {/* Buttons */}
      <ButtonWrapper>
        <Button
          title="Get Started"
          onPress={() => navigation.navigate("Register")}
          className="bg-primary" // ❌ remove later if Button is rewritten in styled-components
        />

        <Spacer />

        <Button
          title="Login"
          onPress={() => navigation.navigate("Login")}
          className="border border-primary"
        />
      </ButtonWrapper>
    </Container>
  );
}

/* ================== STYLED COMPONENTS ================== */
const Container = styled.View`
  flex: 1;
  background-color: #0a0a0a; /* dark theme */
  align-items: center;
  justify-content: center;
  padding: 24px;
`;

const Logo = styled.Image`
  width: 128px;
  height: 128px;
  margin-bottom: 32px;
`;

const Title = styled.Text`
  font-size: 32px;
  font-weight: 800;
  color: gold;
  text-align: center;
  margin-bottom: 12px;
`;

const Tagline = styled.Text`
  font-size: 16px;
  color: #cccccc;
  text-align: center;
  margin-bottom: 40px;
  padding: 0 16px;
`;

const ButtonWrapper = styled.View`
  width: 100%;
`;

const Spacer = styled.View`
  height: 16px;
`;
