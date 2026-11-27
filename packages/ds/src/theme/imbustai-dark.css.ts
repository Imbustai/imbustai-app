import { createGlobalTheme } from '@vanilla-extract/css';
import { vars } from './contract.css';
import { sharedValues } from './shared-values';

createGlobalTheme('html[data-palette="imbustai"].dark', vars, {
  color: {
    brand: '#8FAFD0',
    signal: '#E06B52',
    highlight: '#E5AC14',
    surface: '#ECE2CF',
    contrast: '#ECE2CF',
    background: '#151412',
    foreground: '#ECE2CF',
    card: '#1E1C19',
    cardForeground: '#ECE2CF',
    muted: '#2A2723',
    mutedForeground: '#A49B8B',
    border: 'color-mix(in srgb, #ECE2CF 14%, transparent)',
    input: 'color-mix(in srgb, #ECE2CF 20%, transparent)',
    ring: '#8FAFD0',
    primary: '#8FAFD0',
    primaryForeground: '#151412',
    secondary: '#E06B52',
    secondaryForeground: '#151412',
    accent: '#E5AC14',
    accentForeground: '#151412',
    destructive: '#E06B52',
    destructiveForeground: '#151412',
    popover: '#1E1C19',
    popoverForeground: '#ECE2CF',
  },
  ...sharedValues,
  radius: {
    none: '0px',
    sm: '0px',
    md: '0px',
    lg: '0px',
    full: '9999px',
  },
});
