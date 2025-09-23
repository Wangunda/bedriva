import React from "react";
import { TouchableOpacityProps } from "react-native";
import styled from "styled-components/native";

type ButtonProps = TouchableOpacityProps & {
  title: string;
  variant?: "primary" | "outline"; // two button styles
};

export default function Button({ title, variant = "primary", ...props }: ButtonProps) {
  return (
    <StyledButton variant={variant} {...props}>
      <StyledText variant={variant}>{title}</StyledText>
    </StyledButton>
  );
}

/* ================== STYLED COMPONENTS ================== */
const StyledButton = styled.TouchableOpacity<{ variant: "primary" | "outline" }>`
  width: 100%;
  padding: 14px;
  border-radius: 16px;
  align-items: center;
  justify-content: center;

  ${({ variant }) =>
    variant === "primary"
      ? `
    background-color: gold;
  `
      : `
    border: 2px solid gold;
    background-color: transparent;
  `}
`;

const StyledText = styled.Text<{ variant: "primary" | "outline" }>`
  font-size: 18px;
  font-weight: bold;

  ${({ variant }) =>
    variant === "primary"
      ? `
    color: #0a0a0a; /* dark text on gold */
  `
      : `
    color: gold; /* gold text on dark background */
  `}
`;
