import React, { useState } from "react";
import { KeyboardAvoidingView, Platform } from "react-native";
import styled from "styled-components/native";
import Input from "../components/Input";
import Button from "../components/Button";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "~/navigation";
import AsyncStorage from "@react-native-async-storage/async-storage";

type Props = NativeStackScreenProps<RootStackParamList, "Register">;

export default function RegisterScreen({ navigation }: Props) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");

  async function handleRegister() {
    const user = { id: "u1", name, phone };
    await AsyncStorage.setItem("user", JSON.stringify(user));
    navigation.replace("Home");
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <Container>
        {/* Title */}
        <Header>
          <Title>Create Account</Title>
          <Subtitle>
            Join Bedriva and request a safe, reliable driver anytime.
          </Subtitle>
        </Header>

        {/* Form */}
        <Form>
          <Input
            label="Name"
            placeholder="Your name"
            value={name}
            onChangeText={setName}
          />
          <Spacer />
          <Input
            label="Phone"
            placeholder="+254..."
            value={phone}
            onChangeText={setPhone}
            keyboardType="phone-pad"
          />
        </Form>

        {/* Action */}
        <Action>
          <Button title="Create Account" onPress={handleRegister} variant="primary" />
          <Spacer />
          <Button
            title="Back to Login"
            onPress={() => navigation.navigate("Login")}
            variant="outline"
          />
        </Action>
      </Container>
    </KeyboardAvoidingView>
  );
}

/* ================== STYLED COMPONENTS ================== */
const Container = styled.View`
  flex: 1;
  background-color: #0a0a0a;
  padding: 24px;
  justify-content: center;
`;

const Header = styled.View`
  margin-bottom: 40px;
  align-items: center;
`;

const Title = styled.Text`
  font-size: 28px;
  font-weight: 800;
  color: gold;
  margin-bottom: 8px;
`;

const Subtitle = styled.Text`
  font-size: 15px;
  color: #cccccc;
  text-align: center;
  line-height: 20px;
`;

const Form = styled.View`
  margin-bottom: 40px;
`;

const Action = styled.View`
  width: 100%;
`;

const Spacer = styled.View`
  height: 16px;
`;
