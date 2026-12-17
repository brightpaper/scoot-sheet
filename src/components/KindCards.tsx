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
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(3, 1fr)', md: 'repeat(6, 1fr)' }, gap: 1, mb: 2 }}>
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
              display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 1, textAlign: 'left',
              borderRadius: 2, px: 1.75, py: 1, border: 1, borderColor: on ? col : 'divider',
              borderLeft: `4px solid ${col}`,
              bgcolor: on ? alpha(col, t.palette.mode === 'dark' ? 0.2 : 0.08) : 'background.paper',
              transition: 'background-color .15s, border-color .15s',
              '&:hover': { bgcolor: alpha(col, t.palette.mode === 'dark' ? 0.15 : 0.05) },
            }}
          >
            <Typography variant="caption" noWrap sx={{ fontWeight: 600, letterSpacing: 0.6, textTransform: 'uppercase', color: on ? col : 'text.secondary' }}>
              {c.label}
            </Typography>
            <Typography variant="h6" sx={{ fontWeight: 700, lineHeight: 1.2, color: on ? col : 'text.primary' }}>{n}</Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
