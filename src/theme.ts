import { alpha, createTheme } from '@mui/material/styles';
import type {} from '@mui/x-data-grid/themeAugmentation';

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

/** Brand: deep paper-mill navy + kraft accent */
export const BRAND = {
  navy: '#0d2a50',
  navy2: '#163d6e',
  kraft: '#c8893b',
  kraftSoft: '#f6ead9',
};

export function makeTheme(mode: 'light' | 'dark') {
  const dark = mode === 'dark';
  const divider = dark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.08)';
  return createTheme({
    palette: {
      mode,
      primary: { main: dark ? '#6ea4ef' : '#2f6bd1', contrastText: '#fff' },
      secondary: { main: dark ? '#9fb0c6' : '#64748b' },
      background: dark ? { default: '#121821', paper: '#19212d' } : { default: '#f6f7f9', paper: '#ffffff' },
      text: dark ? { primary: '#dfe5ed', secondary: '#93a1b3' } : { primary: '#1f2937', secondary: '#64748b' },
      divider,
    },
    shape: { borderRadius: 12 },
    typography: {
      fontFamily: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
      h4: { fontWeight: 700, letterSpacing: -0.5 },
      h5: { fontWeight: 700, letterSpacing: -0.3 },
      h6: { fontWeight: 700, letterSpacing: -0.2 },
      subtitle1: { fontWeight: 650 },
      subtitle2: { fontWeight: 650, letterSpacing: -0.1 },
      overline: { fontWeight: 700, letterSpacing: 1.1, fontSize: 11, lineHeight: 1.6 },
      button: { fontWeight: 650 },
    },
    components: {
      MuiCssBaseline: {
        styleOverrides: {
          body: { fontFeatureSettings: '"cv11", "ss01"', WebkitFontSmoothing: 'antialiased' },
          '*::-webkit-scrollbar': { width: 10, height: 10 },
          '*::-webkit-scrollbar-thumb': { background: dark ? '#2a3a55' : '#cfd7e3', borderRadius: 8, border: '2px solid transparent', backgroundClip: 'padding-box' },
        },
      },
      MuiPaper: { defaultProps: { elevation: 0 }, styleOverrides: { root: { backgroundImage: 'none' } } },
      MuiCard: {
        styleOverrides: {
          root: {
            borderRadius: 16,
            border: `1px solid ${divider}`,
            boxShadow: 'none',
          },
        },
      },
      MuiCardContent: { styleOverrides: { root: { padding: 20, '&:last-child': { paddingBottom: 20 } } } },
      MuiButton: {
        defaultProps: { disableElevation: true },
        styleOverrides: { root: { textTransform: 'none', borderRadius: 10, paddingInline: 16 }, sizeSmall: { borderRadius: 8, paddingInline: 10 } },
      },
      MuiChip: { styleOverrides: { root: { fontWeight: 650, borderRadius: 999 } } },
      MuiOutlinedInput: {
        styleOverrides: {
          root: ({ theme }) => ({
            borderRadius: 10,
            backgroundColor: theme.palette.background.paper,
            '& .MuiOutlinedInput-notchedOutline': { borderColor: divider },
          }),
        },
      },
      MuiTooltip: { styleOverrides: { tooltip: { fontSize: 12, borderRadius: 8, padding: '6px 10px' } } },
      MuiTableCell: {
        styleOverrides: {
          head: ({ theme }) => ({ fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5, color: theme.palette.text.secondary }),
          root: { borderColor: divider },
        },
      },
      MuiDataGrid: {
        styleOverrides: {
          root: ({ theme }) => ({
            border: 0,
            '--DataGrid-rowBorderColor': divider,
            '& .MuiDataGrid-columnHeaders': { backgroundColor: dark ? '#161d28' : '#f9fafb' },
            '& .MuiDataGrid-columnHeader': { backgroundColor: dark ? '#161d28' : '#f9fafb' },
            '& .MuiDataGrid-columnHeaderTitle': { fontSize: 11.5, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.4, color: theme.palette.text.secondary },
            '& .MuiDataGrid-row:hover': { backgroundColor: alpha(theme.palette.primary.main, dark ? 0.08 : 0.04) },
            '& .MuiDataGrid-cell:focus, & .MuiDataGrid-columnHeader:focus': { outline: 'none' },
            '& .MuiDataGrid-cell': { fontVariantNumeric: 'tabular-nums' },
          }),
        },
      },
    },
  });
}
