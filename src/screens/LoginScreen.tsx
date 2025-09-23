import React, { useState } from "react";
import styled from "styled-components/native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import Input from "../components/Input";
import Button from "../components/Button";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { RootStackParamList } from "~/navigation";

type Props = NativeStackScreenProps<RootStackParamList, "Login">;

export default function LoginScreen({ navigation }: Props) {
  const [phone, setPhone] = useState("");

  async function handleLogin() {
    const user = { id: "u1", name: "Guest", phone };
    await AsyncStorage.setItem("user", JSON.stringify(user));
    navigation.replace("Home");
  }

  return (
    <Container>
      <Header>
        <Title>Welcome Back</Title>
        <Subtitle>Login to continue with Bedriva</Subtitle>
      </Header>

      <Form>
        <Input
          label="Phone Number"
          placeholder="+254..."
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
        />

        <Button
          title="Login"
          onPress={handleLogin}
          style={{ marginTop: 20 }}
        />

        <CreateAccountButton onPress={() => navigation.navigate("Register")}>
          <CreateAccountText>Create a new account</CreateAccountText>
        </CreateAccountButton>
      </Form>
    </Container>
  );
}

/* ================== STYLED COMPONENTS ================== */
const Container = styled.View`
  flex: 1;
  background-color: #121212;
  padding: 20px;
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
  margin-bottom: 6px;
`;

const Subtitle = styled.Text`
  font-size: 16px;
  color: #aaa;
  text-align: center;
`;

const Form = styled.View`
  width: 100%;
`;

const CreateAccountButton = styled.TouchableOpacity`
  margin-top: 20px;
  align-items: center;
`;

const CreateAccountText = styled.Text`
  color: gold;
  font-size: 16px;
  font-weight: 600;
`;
