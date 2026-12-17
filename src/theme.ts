import { createTheme } from '@mui/material/styles';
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

/** Standard Material (MUI default) look. Only a light grey page background so cards stand out. */
// Chart tooltips sit on the hovered bar. With the default pointer anchor MUI X draws the
// tooltip at the page's top-left for one frame before it moves to the mouse (a flash
// over the sidebar title). Not in the x-charts theme types, hence the untyped object.
const chartTooltipFix = { MuiChartsTooltipContainer: { defaultProps: { anchor: 'node' } } };

export function makeTheme(mode: 'light' | 'dark') {
  return createTheme({
    palette: {
      mode,
      ...(mode === 'light' ? { background: { default: '#f5f5f5', paper: '#ffffff' } } : {}),
    },
    components: {
      MuiButton: { styleOverrides: { root: { textTransform: 'none' } } },
      MuiTab: { styleOverrides: { root: { textTransform: 'none', fontWeight: 500 } } },
      ...chartTooltipFix,
    },
  });
}
