import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import type { StatusKind } from '../lib/status';

/** The old Apps Script cards: ALL · URGENT · WATCH · NEW · DORMANT · HEALTHY. */
export const KIND_CARDS: { key: StatusKind | ''; label: string }[] = [
  { key: '', label: 'All parties' },
  { key: 'red', label: 'Urgent' },
  { key: 'amber', label: 'Watch' },
  { key: 'fresh', label: 'New' },
  { key: 'dormant', label: 'Dormant' },
  { key: 'green', label: 'Healthy' },
];

export default function KindCards({ counts, total, value, onChange }: {
  counts: Partial<Record<StatusKind, number>>;
  total: number;
  value: StatusKind | '';
  onChange: (k: StatusKind | '') => void;
}) {
  const t = useTheme();
  const tone: Record<string, string> = {
    '': t.palette.primary.main,
    red: t.palette.error.main,
    amber: t.palette.warning.main,
    fresh: t.palette.info.main,
    dormant: t.palette.grey[600],
    green: t.palette.success.main,
  };
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, 1fr)', md: 'repeat(6, 1fr)' }, gap: 1.5, mb: 2 }}>
      {KIND_CARDS.map((c) => {
        const on = value === c.key;
        const col = tone[c.key];
        const n = c.key ? counts[c.key] ?? 0 : total;
        return (
          <ButtonBase
            key={c.key || 'all'}
            onClick={() => onChange(on && c.key ? '' : c.key)}
            aria-pressed={on}
            sx={{
              display: 'block', textAlign: 'left', borderRadius: 2, px: 2, py: 1.25,
              border: 1, borderColor: on ? col : 'divider', borderTop: `4px solid ${col}`,
              // selected card is filled like the old sheet: blue fill, white text
              background: on ? `linear-gradient(135deg, ${t.palette.primary.main}, ${alpha(t.palette.primary.main, 0.55)})` : t.palette.background.paper,
              color: on ? t.palette.primary.contrastText : 'inherit',
              boxShadow: on ? 3 : 1, transition: 'box-shadow .15s, background-color .15s',
              '&:hover': { boxShadow: 3 },
            }}
          >
            <Typography variant="h5" sx={{ fontWeight: 700, lineHeight: 1.2 }}>{n}</Typography>
            <Typography variant="caption" sx={{ fontWeight: 700, letterSpacing: 1, textTransform: 'uppercase', color: on ? 'inherit' : 'text.secondary', opacity: on ? 0.9 : 1 }}>
              {c.label}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
