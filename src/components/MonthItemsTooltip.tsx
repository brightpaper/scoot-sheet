import { createContext, useContext } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ChartsTooltipContainer, useItemTooltip } from '@mui/x-charts/ChartsTooltip';
import { fmtKg, mkLabel } from '../lib/format';

/** grade -> KG bought, per month key */
export type ItemsByMonth = Map<number, { grade: string; qty: number }[]>;

export interface MonthItemsCtx {
  items: ItemsByMonth | null; // null while the bills are loading
  /** series id -> month key of its first bar (April of that FY) */
  start: Record<string, number>;
}

export const MonthItemsContext = createContext<MonthItemsCtx>({ items: null, start: {} });

const MAX = 8;

/** Bar tooltip for the party's monthly chart: the month's total plus every quality bought in it. */
export default function MonthItemsTooltip() {
  const tip = useItemTooltip<'bar'>();
  const { items, start } = useContext(MonthItemsContext);
  if (!tip) return null;
  const mk = (start[String(tip.identifier.seriesId)] ?? 0) + (tip.identifier.dataIndex ?? 0);
  const list = items?.get(mk) ?? [];

  return (
    <ChartsTooltipContainer trigger="item">
      <Paper elevation={4} sx={{ p: 1.5, minWidth: 220, maxWidth: 360 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: tip.color, flexShrink: 0 }} />
          <Typography variant="subtitle2" sx={{ flex: 1 }}>{mkLabel(mk)}</Typography>
          <Typography variant="subtitle2">{tip.formattedValue ?? '–'}</Typography>
        </Stack>
        {!!tip.value && (
          <>
            <Divider sx={{ my: 1 }} />
            {items === null ? (
              <Typography variant="caption" color="text.secondary">Loading qualities…</Typography>
            ) : list.length ? (
              <Stack spacing={0.5}>
                {list.slice(0, MAX).map((x) => (
                  <Stack key={x.grade} direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
                    <Typography variant="caption" sx={{ minWidth: 0, wordBreak: 'break-word' }}>{x.grade}</Typography>
                    <Typography variant="caption" sx={{ whiteSpace: 'nowrap', fontWeight: 500 }}>{fmtKg(x.qty)}</Typography>
                  </Stack>
                ))}
                {list.length > MAX && (
                  <Typography variant="caption" color="text.secondary">+{list.length - MAX} more (see Bills below)</Typography>
                )}
              </Stack>
            ) : (
              <Typography variant="caption" color="text.secondary">No bill lines for this month</Typography>
            )}
          </>
        )}
      </Paper>
    </ChartsTooltipContainer>
  );
}

/** Groups bill lines by month and quality (grade, else item name), biggest first. */
export function itemsByMonth(bills: { d: Date | null; grade: string; item: string; qty: number }[]): ItemsByMonth {
  const m = new Map<number, Map<string, number>>();
  for (const b of bills) {
    if (!b.d) continue;
    const k = b.d.getFullYear() * 12 + b.d.getMonth();
    const g = b.grade || b.item || '(no item)';
    const row = m.get(k) ?? new Map<string, number>();
    row.set(g, (row.get(g) ?? 0) + b.qty);
    m.set(k, row);
  }
  const out: ItemsByMonth = new Map();
  for (const [k, row] of m) {
    out.set(k, [...row].map(([grade, qty]) => ({ grade, qty })).filter((x) => x.qty > 0).sort((a, b) => b.qty - a.qty));
  }
  return out;
}
