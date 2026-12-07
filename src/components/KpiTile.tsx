import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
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
}

/** Standard MUI card: label, big number, optional % change chip. */
export default function KpiTile({ label, value, sub, delta, deltaLabel, invertDelta, icon }: Props) {
  const hasDelta = delta !== undefined && delta !== null && isFinite(delta);
  const good = hasDelta && (invertDelta ? delta! < 0 : delta! >= 0);
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', color: 'text.secondary' }}>
          <Typography variant="subtitle2" color="text.secondary">{label}</Typography>
          {icon}
        </Stack>
        <Typography variant="h5" sx={{ mt: 1, fontWeight: 500 }}>{value}</Typography>
        <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', mt: 1, flexWrap: 'wrap' }}>
          {hasDelta && <Chip size="small" color={good ? 'success' : 'error'} label={fmtPct(delta!)} />}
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
