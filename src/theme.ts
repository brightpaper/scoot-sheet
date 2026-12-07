import { createTheme } from '@mui/material/styles';

// Chart colours: validated reference palette (categorical slots + reserved status colours)
export const VIZ = {
  light: {
    series: ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'],
    neutral: '#a3a3a3',
    grid: '#e7e7e7',
  },
  dark: {
    series: ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'],
    neutral: '#6b6b6b',
    grid: '#303030',
  },
  status: { good: '#0aac23', warning: '#fbb315', serious: '#f18a59', critical: '#dc3c3d', neutral: '#8a8a8a' },
};

export function makeTheme(mode: 'light' | 'dark') {
  const dark = mode === 'dark';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#338ced' : '#1b64be' },
      background: dark ? { default: '#0b0b0b', paper: '#191919' } : { default: '#f6f7f9', paper: '#ffffff' },
      text: dark ? { primary: '#efefef', secondary: '#9c9c9c' } : { primary: '#191919', secondary: '#666666' },
      divider: dark ? 'rgba(255,255,255,0.10)' : 'rgba(11,11,11,0.10)',
    },
    shape: { borderRadius: 10 },
    typography: {
      fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      h5: { fontWeight: 650 },
      h6: { fontWeight: 650 },
      subtitle2: { fontWeight: 600 },
    },
    components: {
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: { styleOverrides: { root: ({ theme }) => ({ border: `1px solid ${theme.palette.divider}` }) } },
      MuiButton: { defaultProps: { disableElevation: true }, styleOverrides: { root: { textTransform: 'none', fontWeight: 600 } } },
      MuiChip: { styleOverrides: { root: { fontWeight: 600 } } },
    },
  });
}
