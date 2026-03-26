import React from 'react';
import { StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';
import { appFonts, theme } from '../constants/theme';

type InputProps = TextInputProps & {
  label?: string;
  helperText?: string;
  errorText?: string;
};

export default function Input({
  label,
  helperText,
  errorText,
  multiline,
  style,
  ...rest
}: InputProps) {
  return (
    <View style={styles.wrapper}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TextInput
        placeholderTextColor="#7B8BA1"
        style={[
          styles.input,
          multiline ? styles.multiline : null,
          errorText ? styles.inputError : null,
          style,
        ]}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        {...rest}
      />
      {errorText ? <Text style={styles.error}>{errorText}</Text> : null}
      {!errorText && helperText ? <Text style={styles.helper}>{helperText}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    marginBottom: theme.spacing.md,
  },
  label: {
    marginBottom: 8,
    color: theme.colors.text,
    fontFamily: appFonts.heading,
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    minHeight: 52,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
    color: theme.colors.text,
    fontFamily: appFonts.body,
    fontSize: 15,
  },
  inputError: {
    borderColor: '#FCA5A5',
    backgroundColor: '#FFF7F7',
  },
  multiline: {
    minHeight: 112,
    paddingVertical: theme.spacing.md,
  },
  helper: {
    marginTop: 6,
    color: theme.colors.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
  error: {
    marginTop: 6,
    color: theme.colors.danger,
    fontSize: 12,
    lineHeight: 18,
  },
});
