import React from "react";
import { TextInputProps } from "react-native";
import styled from "styled-components/native";

type Props = TextInputProps & { label?: string };

export default function Input({ label, ...rest }: Props) {
  return (
    <Container>
      {label ? <Label>{label}</Label> : null}
      <StyledInput placeholderTextColor="#888" {...rest} />
    </Container>
  );
}

/* ================== STYLED COMPONENTS ================== */
const Container = styled.View`
  margin-bottom: 20px;
  width: 100%;
`;

const Label = styled.Text`
  color: gold;
  font-size: 14px;
  font-weight: 600;
  margin-bottom: 6px;
`;

const StyledInput = styled.TextInput`
  border: 1px solid gold;
  border-radius: 12px;
  padding: 12px 16px;
  font-size: 16px;
  color: #fff;
  background-color: #1a1a1a;
`;
