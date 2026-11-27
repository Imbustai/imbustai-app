/**
 * Imbustai — vintage postal palette (Nov 2026). Muted inks on aged paper:
 * blu postale #0E3C68, rosso timbro #B5311D, giallo ocra #E5AC14,
 * carta #ECE2CF, carta scura #DED3BD, inchiostro #111211. All text pairs pass
 * WCAG AA (red on paper 4.8:1, blue on paper 8.8:1).
 */
import { createGlobalTheme } from '@vanilla-extract/css';
import { vars } from './contract.css';
import { sharedValues } from './shared-values';

createGlobalTheme('html[data-palette="imbustai"]:not(.dark)', vars, {
  color: {
    brand: '#0E3C68',
    signal: '#B5311D',
    highlight: '#E5AC14',
    surface: '#ECE2CF',
    contrast: '#111211',
    background: '#ECE2CF',
    foreground: '#111211',
    card: '#F4EEE2',
    cardForeground: '#111211',
    muted: '#DED3BD',
    mutedForeground: '#5A5347',
    border: 'color-mix(in srgb, #111211 18%, transparent)',
    input: 'color-mix(in srgb, #111211 24%, transparent)',
    ring: '#0E3C68',
    primary: '#0E3C68',
    primaryForeground: '#F4EEE2',
    secondary: '#B5311D',
    secondaryForeground: '#F4EEE2',
    accent: '#E5AC14',
    accentForeground: '#111211',
    destructive: '#B5311D',
    destructiveForeground: '#F4EEE2',
    popover: '#F4EEE2',
    popoverForeground: '#111211',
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
