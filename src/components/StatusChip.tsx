import Chip, { type ChipProps } from '@mui/material/Chip';
import type { PartyStatus } from '../lib/analytics';
import type { StatusKind } from '../lib/status';

/** MUI's own colours for each status family */
export const KIND_CHIP_COLOR: Record<StatusKind, ChipProps['color']> = {
  red: 'error',
  amber: 'warning',
  // NEW (switched off): fresh: 'info',
  dormant: 'default',
  green: 'success',
};

/** Standard MUI Chip; the status text is always shown, colour only supports it. */
export default function StatusChip({ status, size = 'small' }: { status: PartyStatus; size?: 'small' | 'medium' }) {
  return <Chip size={size} variant="outlined" color={KIND_CHIP_COLOR[status.kind]} label={status.label} />;
}
