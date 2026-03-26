import { Platform } from 'react-native';

export const theme = {
  colors: {
    background: '#EEF3F8',
    backgroundStrong: '#102A43',
    surface: '#FFFFFF',
    surfaceMuted: '#E4ECF5',
    border: '#D3DEEA',
    primary: '#1D4ED8',
    primaryDark: '#102A43',
    accent: '#0F766E',
    warning: '#B45309',
    danger: '#C2410C',
    success: '#047857',
    text: '#102A43',
    textMuted: '#52667A',
    textInverse: '#F8FBFF',
    chip: '#DCE7F5',
    chipText: '#17324D',
  },
  radius: {
    sm: 10,
    md: 14,
    lg: 20,
  },
  spacing: {
    xs: 8,
    sm: 12,
    md: 16,
    lg: 20,
    xl: 24,
    xxl: 32,
  },
  shadow: Platform.select({
    ios: {
      shadowColor: '#0F172A',
      shadowOffset: { width: 0, height: 12 },
      shadowOpacity: 0.08,
      shadowRadius: 16,
    },
    android: {
      elevation: 4,
    },
    default: {},
  }),
};

export const appFonts = {
  heading: Platform.select({
    ios: 'Avenir Next',
    android: 'sans-serif-medium',
    default: 'system-ui',
  }),
  body: Platform.select({
    ios: 'Avenir',
    android: 'sans-serif',
    default: 'system-ui',
  }),
};
