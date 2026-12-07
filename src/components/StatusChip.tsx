import Box from '@mui/material/Box';
import { alpha, keyframes, lighten, useTheme } from '@mui/material/styles';
import type { PartyStatus } from '../lib/analytics';
import { KIND_COLORS, type StatusKind } from '../lib/status';

const pulse = keyframes`
  0%   { box-shadow: 0 0 0 0 var(--ring); }
  70%  { box-shadow: 0 0 0 7px transparent; }
  100% { box-shadow: 0 0 0 0 transparent; }
`;

/** Live-indicator dot: pulses (calm for dormant/green), still when the user prefers reduced motion. */
export function KindDot({ kind, size = 9 }: { kind: StatusKind; size?: number }) {
  const c = KIND_COLORS[kind];
  const urgent = kind === 'red' || kind === 'amber' || kind === 'fresh';
  return (
    <Box
      component="span"
      aria-hidden
      sx={{
        width: size, height: size, borderRadius: '50%', flexShrink: 0, display: 'inline-block',
        bgcolor: c.fg, '--ring': `${c.fg}88`,
        animation: urgent ? `${pulse} 2.8s ease-out infinite` : 'none',
        '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
      }}
    />
  );
}

/** Status pill — colour comes from the data's meaning, and the text label is always shown. */
export default function StatusChip({ status, size = 'small' }: { status: PartyStatus; size?: 'small' | 'medium' }) {
  const c = KIND_COLORS[status.kind];
  const dark = useTheme().palette.mode === 'dark';
  return (
    <Box
      component="span"
      sx={{
        display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.1, py: size === 'small' ? 0.3 : 0.6,
        borderRadius: 99, bgcolor: dark ? alpha(c.fg, 0.22) : c.bg, color: dark ? lighten(c.fg, 0.45) : c.fg, border: `1px solid ${alpha(c.fg, dark ? 0.45 : 0.2)}`,
        fontSize: size === 'small' ? 11.5 : 13, fontWeight: 700, letterSpacing: 0.3, whiteSpace: 'nowrap', lineHeight: 1.4,
      }}
    >
      <KindDot kind={status.kind} />
      {status.label}
    </Box>
  );
}
