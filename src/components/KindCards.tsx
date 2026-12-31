import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import type { StatusKind } from '../lib/status';

/** The old Apps Script cards: ALL · URGENT · WATCH · HEALTHY (no NEW or DORMANT card). */
export const KIND_CARDS: { key: StatusKind | ''; label: string }[] = [
  { key: '', label: 'Approved parties' },
  { key: 'red', label: 'Urgent' },
  { key: 'amber', label: 'Watch' },
  // NEW (switched off): { key: 'fresh', label: 'New' },
  // Dormant card (switched off on request): { key: 'dormant', label: 'Dormant' },
  { key: 'green', label: 'Healthy' },
];

export default function KindCards({ counts, total, value, onChange, dnd }: {
  counts: Partial<Record<StatusKind, number>>;
  total: number;
  value: StatusKind | '';
  onChange: (k: StatusKind | '') => void;
  /** The "Do not deal" card: the Company Master's Do Not Deal parties of this company */
  dnd?: { count: number; on: boolean; onToggle: () => void };
}) {
  const t = useTheme();
  const tone: Record<string, string> = {
    '': t.palette.primary.main,
    red: t.palette.error.main,
    amber: t.palette.warning.main,
    // NEW (switched off): fresh: t.palette.info.main,
    dormant: t.palette.grey[600],
    green: t.palette.success.main,
    dnd: t.palette.mode === 'dark' ? t.palette.grey[400] : t.palette.grey[900],
  };
  const cards: { key: string; label: string; n: number; on: boolean; click: () => void }[] = KIND_CARDS.map((c) => {
    const on = !dnd?.on && value === c.key;
    return { key: c.key, label: c.label, n: c.key ? counts[c.key] ?? 0 : total, on, click: () => onChange(on && c.key ? '' : c.key) };
  });
  if (dnd) cards.push({ key: 'dnd', label: 'Do not deal', n: dnd.count, on: dnd.on, click: dnd.onToggle });
  return (
    <Box sx={{ display: 'grid', gridTemplateColumns: { xs: `repeat(${cards.length > 6 ? 4 : 3}, 1fr)`, md: `repeat(${cards.length}, 1fr)` }, gap: 1.5, mb: 2 }}>
      {cards.map((c) => {
        const { on, n } = c;
        const col = tone[c.key];
        return (
          <ButtonBase
            key={c.key || 'all'}
            onClick={c.click}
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
