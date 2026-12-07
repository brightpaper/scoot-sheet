import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import TrendingUp from '@mui/icons-material/TrendingUp';
import TrendingDown from '@mui/icons-material/TrendingDown';
import { alpha, useTheme } from '@mui/material/styles';
import { fmtPct } from '../lib/format';
import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string;
  sub?: ReactNode;
  delta?: number | null; // % vs comparison
  deltaLabel?: string;
  invertDelta?: boolean; // when going up is bad
  icon?: ReactNode;
  tone?: string; // accent colour for the icon bubble
}

export default function KpiTile({ label, value, sub, delta, deltaLabel, invertDelta, icon, tone }: Props) {
  const t = useTheme();
  const dark = t.palette.mode === 'dark';
  const hasDelta = delta !== undefined && delta !== null && isFinite(delta);
  const good = hasDelta && (invertDelta ? delta! < 0 : delta! >= 0);
  const dColor = good ? (dark ? '#4ade80' : '#0f7a3d') : dark ? '#f87171' : '#c62828';
  // calm by default: neutral grey icon; a tone is used only when explicitly asked for
  const accent = tone || t.palette.text.secondary;
  return (
    <Card sx={{ height: '100%', p: { xs: 1.75, sm: 2.25 }, position: 'relative', overflow: 'hidden' }}>
      <Stack direction="row" sx={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: 1 }}>
        <Typography sx={{ fontSize: 12, fontWeight: 650, color: 'text.secondary', letterSpacing: 0.2 }}>{label}</Typography>
        {icon && (
          <Box sx={{ width: 34, height: 34, borderRadius: 2.5, display: 'grid', placeItems: 'center', flexShrink: 0, color: accent, bgcolor: alpha(accent, dark ? 0.18 : 0.1), '& svg': { fontSize: 19 } }}>
            {icon}
          </Box>
        )}
      </Stack>
      <Typography sx={{ fontSize: { xs: 22, sm: 28 }, fontWeight: 800, letterSpacing: -0.8, lineHeight: 1.15, mt: icon ? 0.25 : 1, overflowWrap: 'anywhere', fontVariantNumeric: 'tabular-nums' }}>
        {value}
      </Typography>
      <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', mt: 1, minHeight: 22, flexWrap: 'wrap' }}>
        {hasDelta && (
          <Stack direction="row" spacing={0.4} sx={{ alignItems: 'center', px: 0.9, py: 0.2, borderRadius: 99, color: dColor, bgcolor: alpha(dColor, dark ? 0.16 : 0.1) }}>
            {delta! >= 0 ? <TrendingUp sx={{ fontSize: 15 }} /> : <TrendingDown sx={{ fontSize: 15 }} />}
            <Typography sx={{ fontSize: 12, fontWeight: 750, color: dColor }}>{fmtPct(delta!)}</Typography>
          </Stack>
        )}
        {(deltaLabel || sub) && (
          <Typography variant="caption" color="text.secondary" sx={{ lineHeight: 1.35 }}>
            {deltaLabel}
            {deltaLabel && sub ? ' · ' : ''}
            {sub}
          </Typography>
        )}
      </Stack>
    </Card>
  );
}
