import { createContext, useContext } from 'react';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { ChartsTooltipContainer, useItemTooltip } from '@mui/x-charts/ChartsTooltip';
import { fmtINR, fmtKg, mkLabel } from '../lib/format';

/** division -> KG and ₹ bought, per month key */
export type ItemsByMonth = Map<number, { division: string; qty: number; amt: number }[]>;

export interface MonthItemsCtx {
  items: ItemsByMonth | null; // null while the bills are loading
  /** series id -> month key of its first bar (April of that FY) */
  start: Record<string, number>;
}

export const MonthItemsContext = createContext<MonthItemsCtx>({ items: null, start: {} });

/** Bar tooltip for the party's monthly chart: the month's total split by division (CRAFT / DUPLEX / FBB ...). */
export default function MonthItemsTooltip() {
  const tip = useItemTooltip<'bar'>();
  const { items, start } = useContext(MonthItemsContext);
  if (!tip) return null;
  const mk = (start[String(tip.identifier.seriesId)] ?? 0) + (tip.identifier.dataIndex ?? 0);
  const list = items?.get(mk) ?? [];
  const totalAmt = list.reduce((a, x) => a + x.amt, 0);

  return (
    <ChartsTooltipContainer trigger="item">
      <Paper elevation={4} sx={{ p: 1.5, minWidth: 220, maxWidth: 360 }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
          <Box sx={{ width: 10, height: 10, borderRadius: '2px', bgcolor: tip.color, flexShrink: 0 }} />
          <Typography variant="subtitle2" sx={{ flex: 1 }}>{mkLabel(mk)}</Typography>
          <Box sx={{ textAlign: 'right' }}>
            <Typography variant="subtitle2">{tip.formattedValue ?? '–'}</Typography>
            {!!tip.value && items !== null && <Typography variant="caption" color="text.secondary">{fmtINR(totalAmt)}</Typography>}
          </Box>
        </Stack>
        {!!tip.value && (
          <>
            <Divider sx={{ my: 1 }} />
            {items === null ? (
              <Typography variant="caption" color="text.secondary">Loading divisions…</Typography>
            ) : list.length ? (
              <Stack spacing={0.5}>
                {list.map((x) => (
                  <Stack key={x.division} direction="row" spacing={2} sx={{ justifyContent: 'space-between' }}>
                    <Typography variant="caption" sx={{ minWidth: 0, wordBreak: 'break-word' }}>{x.division}</Typography>
                    <Typography variant="caption" sx={{ whiteSpace: 'nowrap', fontWeight: 500 }}>
                      {fmtKg(x.qty)} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 400 }}>· {fmtINR(x.amt)}</Box>
                    </Typography>
                  </Stack>
                ))}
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

/** Groups bill lines by month and division, biggest first. */
export function itemsByMonth(bills: { d: Date | null; division: string; qty: number; amt: number }[]): ItemsByMonth {
  const m = new Map<number, Map<string, { qty: number; amt: number }>>();
  for (const b of bills) {
    if (!b.d) continue;
    const k = b.d.getFullYear() * 12 + b.d.getMonth();
    const g = b.division || 'OTHER';
    const row = m.get(k) ?? new Map<string, { qty: number; amt: number }>();
    const e = row.get(g) ?? { qty: 0, amt: 0 };
    e.qty += b.qty;
    e.amt += b.amt;
    row.set(g, e);
    m.set(k, row);
  }
  const out: ItemsByMonth = new Map();
  for (const [k, row] of m) {
    out.set(k, [...row].map(([division, v]) => ({ division, ...v })).filter((x) => x.qty > 0).sort((a, b) => b.qty - a.qty));
  }
  return out;
}
