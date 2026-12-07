import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import ArrowDownward from '@mui/icons-material/ArrowDownward';
import { useTheme } from '@mui/material/styles';
import { fmtPct } from '../lib/format';
import type { ReactNode } from 'react';

interface Props {
  label: string;
  value: string;
  sub?: ReactNode;
  delta?: number | null; // % vs comparison
  deltaLabel?: string;
  invertDelta?: boolean; // jab badhna kharab ho
}

export default function KpiTile({ label, value, sub, delta, deltaLabel, invertDelta }: Props) {
  const t = useTheme();
  const dark = t.palette.mode === 'dark';
  const hasDelta = delta !== undefined && delta !== null && isFinite(delta);
  const good = hasDelta && (invertDelta ? delta! < 0 : delta! >= 0);
  const color = good ? (dark ? '#53c556' : '#006c10') : dark ? '#eb6263' : '#c62828';
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent sx={{ p: { xs: 1.5, sm: 2 }, '&:last-child': { pb: { xs: 1.5, sm: 2 } } }}>
        <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.8, fontWeight: 600 }}>
          {label}
        </Typography>
        <Typography sx={{ fontSize: { xs: 20, sm: 26 }, fontWeight: 650, lineHeight: 1.25, mt: 0.5, overflowWrap: 'anywhere' }}>{value}</Typography>
        <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', mt: 0.5, minHeight: 20, flexWrap: 'wrap' }}>
          {hasDelta && (
            <Stack direction="row" sx={{ alignItems: 'center', color }}>
              {delta! >= 0 ? <ArrowUpward sx={{ fontSize: 14 }} /> : <ArrowDownward sx={{ fontSize: 14 }} />}
              <Typography variant="caption" sx={{ fontWeight: 700, color }}>{fmtPct(delta!)}</Typography>
            </Stack>
          )}
          {(deltaLabel || sub) && (
            <Typography variant="caption" color="text.secondary">
              {deltaLabel}
              {deltaLabel && sub ? ' · ' : ''}
              {sub}
            </Typography>
          )}
        </Stack>
      </CardContent>
    </Card>
  );
}
