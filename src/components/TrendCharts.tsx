import Typography from '@mui/material/Typography';
import { BarChart } from '@mui/x-charts/BarChart';
import { ChartCard } from '../pages/Dashboard';
import { fmtKg, fmtMT, mkLabel } from '../lib/format';
import type { TrendPoint } from '../lib/team';
import { VIZ } from '../theme';

/**
 * Stacked YES / NO / pending per month, the month's total on top of each bar (so no y axis),
 * the period's total in the subtitle. Used for CRR enquiries and NBD leads.
 */
export function MonthTrendChart({ title, what, trend, pendingLabel = 'Pending', note }: {
  title: string; what: string; trend: TrendPoint[]; pendingLabel?: string; note?: string;
}) {
  const total = trend.reduce((a, p) => a + p.yes + p.no + p.pending, 0);
  const keys = ['yes', 'no', 'pending'] as const;
  const name = { yes: 'YES', no: 'NO', pending: pendingLabel };
  const colour = { yes: VIZ.status.good, no: VIZ.status.critical, pending: VIZ.status.neutral };
  return (
    <ChartCard title={title} subtitle={`This FY · ${total.toLocaleString('en-IN')} ${what} · YES, NO and ${pendingLabel.toLowerCase()}${note ? ` · ${note}` : ''}`} height={260}>
      <BarChart
        xAxis={[{ scaleType: 'band', data: trend.map((p) => mkLabel(p.mk)), categoryGapRatio: 0.5, disableTicks: true }]}
        yAxis={[{ position: 'none', min: 0, max: Math.max(1, ...trend.map((p) => p.yes + p.no + p.pending)) * 1.15 }]}
        series={keys.map((k) => ({
          data: trend.map((p) => p[k]), stack: 'e', label: name[k], color: colour[k],
          valueFormatter: (v: number | null) => `${v ?? 0} ${name[k]}`,
          // the month total, drawn above the topmost segment that has a value
          barLabel: (item: { dataIndex: number }) => {
            const p = trend[item.dataIndex];
            const sum = p.yes + p.no + p.pending;
            const top = p.pending ? 'pending' : p.no ? 'no' : 'yes';
            return top === k && sum ? String(sum) : null;
          },
          barLabelPlacement: 'outside' as const,
        }))}
        borderRadius={4} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}
        slotProps={{ legend: { position: { vertical: 'top', horizontal: 'end' } } }}
        sx={{
          '& text[class*="MuiBarLabel"]': { fontSize: 12, fontWeight: 600, fill: (t) => t.palette.text.primary },
          // a thin surface gap between the stacked segments
          '& .MuiBarElement-root': { stroke: (t) => t.palette.background.paper, strokeWidth: 1.5 },
        }}
      />
    </ChartCard>
  );
}

/** Top names by KG, one colour each (the 8 palette slots, so at most 8 bars), MT at the end of each bar. */
export function TopQtyChart({ title, when, items, palette, empty, label = 'YES qty' }: {
  title: string; when: string; items: [string, number][]; palette: string[]; empty: string; label?: string;
}) {
  const top = items.slice(0, palette.length);
  const names = top.map(([k]) => (k.length > 24 ? k.slice(0, 23) + '…' : k));
  return (
    <ChartCard title={title} subtitle={`${when} · top ${top.length}`} height={Math.max(200, top.length * 34 + 40)}>
      {top.length ? (
        <BarChart
          layout="horizontal"
          yAxis={[{ scaleType: 'band', data: names, width: 170, colorMap: { type: 'ordinal', values: names, colors: palette } }]}
          // room after the longest bar for its label (labels are clipped to the plot area)
          xAxis={[{ valueFormatter: (v: number) => String(Math.round(v / 1000)), max: (top[0]?.[1] ?? 0) * 1.55 }]}
          series={[{
            data: top.map(([, q]) => q), label, valueFormatter: (v) => fmtKg(v ?? 0),
            barLabel: (item) => fmtMT(item.value ?? 0), barLabelPlacement: 'outside',
          }]}
          hideLegend borderRadius={4} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
          sx={{ '& text[class*="MuiBarLabel"]': { fontSize: 11, fill: (t) => t.palette.text.secondary } }}
        />
      ) : <Typography variant="body2" color="text.secondary">{empty}</Typography>}
    </ChartCard>
  );
}
