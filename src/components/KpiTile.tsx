import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { alpha } from '@mui/material/styles';
import { fmtPct } from '../lib/format';
import type { ReactNode } from 'react';

export type TileColor = 'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error';

interface Props {
  label: string;
  value: string;
  sub?: ReactNode;
  delta?: number | null; // % vs comparison
  deltaLabel?: string;
  invertDelta?: boolean; // when going up is bad
  icon?: ReactNode;
  color?: TileColor; // accent bar + light fill, Power BI style
  onClick?: () => void; // makes the whole tile clickable (pointer cursor + hover shadow)
  hint?: string; // accessible name for the clickable tile
}

/** MUI card with a coloured accent bar on the left and a light fill of the same colour. */
export default function KpiTile({ label, value, sub, delta, deltaLabel, invertDelta, icon, color = 'primary', onClick, hint }: Props) {
  const hasDelta = delta !== undefined && delta !== null && isFinite(delta);
  const good = hasDelta && (invertDelta ? delta! < 0 : delta! >= 0);

  const body = (
    <CardContent>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', color: `${color}.main` }}>
        <Typography variant="subtitle2" sx={{ color: (t) => (t.palette.mode === 'dark' ? `${color}.light` : `${color}.dark`), fontWeight: 600 }}>{label}</Typography>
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
  );

  return (
    <Card
      variant="outlined"
      sx={(t) => ({
        height: '100%',
        borderLeft: `5px solid ${t.palette[color].main}`,
        bgcolor: alpha(t.palette[color].main, t.palette.mode === 'dark' ? 0.16 : 0.07),
        transition: 'box-shadow .15s',
        ...(onClick ? { '&:hover': { boxShadow: t.shadows[4] } } : {}),
      })}
    >
      {onClick ? (
        <CardActionArea onClick={onClick} aria-label={hint || label} sx={{ height: '100%', display: 'block' }}>
          {body}
        </CardActionArea>
      ) : body}
    </Card>
  );
}
