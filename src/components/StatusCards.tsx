import Box from '@mui/material/Box';
import ButtonBase from '@mui/material/ButtonBase';
import Typography from '@mui/material/Typography';
import { alpha, useTheme } from '@mui/material/styles';
import { STATUS_GROUPS, type StatusGroup } from '../lib/analytics';
import { KIND_COLORS } from '../lib/status';
import { KindDot } from './StatusChip';

/**
 * Clickable status summary: one card per COMP status name with its party count.
 * Scrolls sideways on a phone. Empty statuses are hidden.
 */
export default function StatusCards({ counts, total, value, onChange }: { counts: Record<string, number>; total: number; value: StatusGroup | ''; onChange: (g: StatusGroup | '') => void }) {
  const t = useTheme();
  const dark = t.palette.mode === 'dark';
  const items = [
    { key: '' as const, label: 'ALL PARTIES', count: total, fg: t.palette.primary.main, kind: null },
    ...STATUS_GROUPS.filter((s) => counts[s.key] || value === s.key).map((s) => ({ key: s.key, label: s.label, count: counts[s.key] ?? 0, fg: KIND_COLORS[s.kind].fg, kind: s.kind })),
  ];
  return (
    <Box sx={{ display: 'flex', gap: 1.25, overflowX: 'auto', pb: 0.5, mb: 2, mx: { xs: -1.5, sm: 0 }, px: { xs: 1.5, sm: 0 }, scrollbarWidth: 'thin' }}>
      {items.map((s) => {
        const active = value === s.key;
        const fg = dark && s.kind ? alpha(s.fg, 1) : s.fg;
        return (
          <ButtonBase
            key={s.key || 'all'}
            onClick={() => onChange(active && s.key ? '' : s.key)}
            aria-pressed={active}
            sx={{
              flex: '0 0 auto', minWidth: 148, textAlign: 'left', display: 'block', px: 1.75, py: 1.4, borderRadius: 3.5,
              border: `1.5px solid ${active ? fg : t.palette.divider}`,
              bgcolor: active ? alpha(fg, dark ? 0.16 : 0.07) : 'background.paper',
              transition: 'all .15s',
              '&:hover': { borderColor: fg },
            }}
          >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9, mb: 0.6 }}>
              {s.kind ? <KindDot kind={s.kind} size={8} /> : <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: fg }} />}
              <Typography sx={{ fontSize: 10.5, fontWeight: 750, letterSpacing: 0.5, color: 'text.secondary', whiteSpace: 'nowrap' }}>{s.label}</Typography>
            </Box>
            <Typography sx={{ fontSize: 26, fontWeight: 800, letterSpacing: -0.8, lineHeight: 1, color: active ? fg : 'text.primary', fontVariantNumeric: 'tabular-nums' }}>
              {s.count}
            </Typography>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
