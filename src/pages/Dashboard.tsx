import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import ArrowForward from '@mui/icons-material/ArrowForward';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import CurrencyRupee from '@mui/icons-material/CurrencyRupee';
import ScaleOutlined from '@mui/icons-material/ScaleOutlined';
import StorefrontOutlined from '@mui/icons-material/StorefrontOutlined';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import TrendingDown from '@mui/icons-material/TrendingDown';
import PhoneInTalkOutlined from '@mui/icons-material/PhoneInTalkOutlined';
import KpiTile from '../components/KpiTile';
import PageHeader from '../components/PageHeader';
import StatusChip from '../components/StatusChip';
import { useData } from '../data/DataContext';
import { STATUS_GROUPS, fyLabel, growthPct, monthlyTotals } from '../lib/analytics';
import { MONTHS_SHORT, fmtDate, fmtINRShort, fmtKg, fmtMT, mkLabel } from '../lib/format';
import { KIND_COLORS } from '../lib/status';
import { VIZ } from '../theme';

export function ChartCard({ title, subtitle, children, height = 300, action }: { title: string; subtitle?: string; children: React.ReactNode; height?: number; action?: React.ReactNode }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="subtitle1" sx={{ fontSize: 15.5 }}>{title}</Typography>
            {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
          </Box>
          {action}
        </Stack>
        <Box sx={{ height, mt: 1.5 }}>{children}</Box>
      </CardContent>
    </Card>
  );
}

const short = (s: string, n = 26) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

export default function Dashboard() {
  const { model, filteredRows, refMonth } = useData();
  const t = useTheme();
  const viz = t.palette.mode === 'dark' ? VIZ.dark : VIZ.light;
  const navigate = useNavigate();

  const d = useMemo(() => {
    if (!model) return null;
    const codes = filteredRows.map((r) => r.code);
    const cy = monthlyTotals(model, codes, model.cyFyStart);
    const ly = monthlyTotals(model, codes, model.lyFyStart);
    const sum = (k: keyof (typeof filteredRows)[number]) => filteredRows.reduce((a, r) => a + (r[k] as number), 0);
    const statusCounts = STATUS_GROUPS.map((s) => ({ ...s, count: filteredRows.filter((r) => r.status.group === s.key).length })).filter((s) => s.count > 0);
    const atRisk = filteredRows.filter((r) => r.status.kind === 'red');
    const activeLast3 = filteredRows.filter((r) => r.nilMonths < 3).length;
    const topGap = [...filteredRows].filter((r) => r.gapKg > 0).sort((a, b) => b.gapKg - a.gapKg).slice(0, 10);

    // Bill agent (the bill's "Sales Man Name") quantity, FYTD
    const bySm = new Map<string, number>();
    for (const code of codes) {
      const sm = model.billAgents.get(code);
      if (!sm) continue;
      for (const [agent, months] of Object.entries(sm)) {
        for (const [k, q] of Object.entries(months)) {
          if (+k < model.cyFyStart || +k > refMonth) continue;
          const key = agent || '(blank)';
          bySm.set(key, (bySm.get(key) ?? 0) + q);
        }
      }
    }
    const salesmen = [...bySm.entries()].sort((a, b) => b[1] - a[1]).slice(0, 10);
    const priority = atRisk.filter((r) => r.callsThisMonth === 0).sort((a, b) => b.gapKg - a.gapKg).slice(0, 8);

    return {
      cy, ly, statusCounts, atRisk, activeLast3, topGap, salesmen, priority,
      cyAmt: sum('cyFytdAmt'), lyAmt: sum('lyFytdAmt'), cyQty: sum('cyFytdQty'), lyQty: sum('lyFytdQty'),
      gap: sum('gapKg'), calls: sum('callsThisMonth'), calledParties: filteredRows.filter((r) => r.callsThisMonth > 0).length,
    };
  }, [model, filteredRows, refMonth]);

  if (!model || !d) return null;
  const elapsed = refMonth - model.cyFyStart + 1;
  const fytdNote = `Apr–${MONTHS_SHORT[(refMonth % 12)]} vs last year same period`;

  return (
    <Box>
      <PageHeader
        eyebrow={fyLabel(model.cyFyStart)}
        title="Dashboard"
        subtitle={<>Status for <b>{mkLabel(refMonth)}</b> · {mkLabel(refMonth - 12)} last year vs {mkLabel(refMonth - 3)} – {mkLabel(refMonth - 1)}</>}
      />
      <DataWarning />
      <FilterBar showSearch={false} />

      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 4, xl: 2 }}>
          <KpiTile color="primary" icon={<CurrencyRupee />} label="Sales FYTD" value={fmtINRShort(d.cyAmt)} delta={growthPct(d.cyAmt, d.lyAmt)} deltaLabel={`LY ${fmtINRShort(d.lyAmt)}`} />
        </Grid>
        <Grid size={{ xs: 6, md: 4, xl: 2 }}>
          <KpiTile color="secondary" icon={<ScaleOutlined />} label="Qty FYTD" value={fmtMT(d.cyQty)} delta={growthPct(d.cyQty, d.lyQty)} deltaLabel={`LY ${fmtMT(d.lyQty)}`} />
        </Grid>
        <Grid size={{ xs: 6, md: 4, xl: 2 }}>
          <KpiTile color="success" icon={<StorefrontOutlined />} label="Active parties" value={`${d.activeLast3} / ${filteredRows.length}`} sub="ordered in last 3 months" />
        </Grid>
        <Grid size={{ xs: 6, md: 4, xl: 2 }}>
          <KpiTile color="error" icon={<WarningAmberRounded />} label="No order / down" value={String(d.atRisk.length)} sub="need a call first · click to see" onClick={() => navigate('/scoot?kind=red')} hint="Open the no order / down parties in the Scoot Sheet" />
        </Grid>
        <Grid size={{ xs: 6, md: 4, xl: 2 }}>
          <KpiTile color="warning" icon={<TrendingDown />} label="Monthly gap" value={fmtMT(d.gap)} sub={`vs ${mkLabel(refMonth - 12)}`} />
        </Grid>
        <Grid size={{ xs: 6, md: 4, xl: 2 }}>
          <KpiTile color="info" icon={<PhoneInTalkOutlined />} label={`Calls · ${mkLabel(refMonth)}`} value={String(d.calls)} sub={`${d.calledParties} parties called`} />
        </Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <ChartCard title="Monthly sale quantity (MT)" subtitle={`${fyLabel(model.cyFyStart)} vs ${fyLabel(model.lyFyStart)} · ${fytdNote}`}>
            <BarChart
              xAxis={[{ scaleType: 'band', data: MONTHS_SHORT.slice(3).concat(MONTHS_SHORT.slice(0, 3)), categoryGapRatio: 0.3, barGapRatio: 0.15 }]}
              yAxis={[{ valueFormatter: (v: number) => `${Math.round(v / 1000)}` , width: 48 }]}
              series={[
                { label: fyLabel(model.lyFyStart), data: d.ly.qty, color: viz.series[1], valueFormatter: (v) => fmtMT(v ?? 0) },
                { label: fyLabel(model.cyFyStart), data: d.cy.qty.map((v, i) => (i < elapsed ? v : null)), color: viz.series[0], valueFormatter: (v) => (v === null ? '–' : fmtMT(v)) },
              ]}
              borderRadius={4}
              grid={{ horizontal: true }}
              margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, lg: 4 }}>
          <ChartCard title="Party status" subtitle="Click a bar to open those parties in the Scoot Sheet">
            <BarChart
              layout="horizontal"
              yAxis={[{
                scaleType: 'band', data: d.statusCounts.map((s) => s.label), width: 170,
                colorMap: { type: 'ordinal', values: d.statusCounts.map((s) => s.label), colors: d.statusCounts.map((s) => KIND_COLORS[s.kind].fg) },
              }]}
              xAxis={[{ tickMinStep: 1 }]}
              series={[{ data: d.statusCounts.map((s) => s.count), label: 'Parties', valueFormatter: (v) => `${v} parties` }]}
              hideLegend
              borderRadius={4}
              grid={{ vertical: true }}
              margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
              onItemClick={(_, item) => navigate(`/scoot?status=${d.statusCounts[item.dataIndex].key}`)}
              sx={{ cursor: 'pointer' }}
            />
          </ChartCard>
        </Grid>

        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard
            title="Biggest drop vs last year (KG per month)"
            subtitle={`Orange = what the party bought in ${mkLabel(refMonth - 12)}. Blue = what it buys now, per month (average of ${mkLabel(refMonth - 3)} – ${mkLabel(refMonth - 1)}). The space between them is the drop.`}
            height={380}
          >
            <BarChart
              layout="horizontal"
              yAxis={[{
                scaleType: 'band', data: d.topGap.map((_r, i) => i), width: 190,
                // axis shows the short name; the tooltip heading also says the drop in plain words
                valueFormatter: (i: number, ctx) => {
                  const r = d.topGap[i];
                  if (!r) return '';
                  return ctx.location === 'tooltip' ? `${r.name} · ${fmtKg(r.gapKg)} less per month` : short(r.name);
                },
              }]}
              xAxis={[{ valueFormatter: (v: number) => `${Math.round(v / 1000)}k` }]}
              series={[
                { data: d.topGap.map((r) => r.lyMonth.qty), label: `${mkLabel(refMonth - 12)} (last year)`, color: viz.series[1], valueFormatter: (v) => fmtKg(v ?? 0) },
                { data: d.topGap.map((r) => r.avg3Qty), label: 'Now (avg per month)', color: viz.series[0], valueFormatter: (v) => fmtKg(v ?? 0) },
              ]}
              slotProps={{ tooltip: { trigger: 'axis' } }}
              borderRadius={4}
              grid={{ vertical: true }}
              margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
              onItemClick={(_, item) => navigate(`/party/${encodeURIComponent(d.topGap[item.dataIndex].code)}`)}
              sx={{ cursor: 'pointer' }}
            />
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 6 }}>
          <ChartCard title="Bill agent · quantity FYTD (MT)" subtitle="From the bill's “Sales Man Name” column, top 10" height={340}>
            <BarChart
              layout="horizontal"
              yAxis={[{ scaleType: 'band', data: d.salesmen.map(([k]) => short(k, 22)), width: 160 }]}
              xAxis={[{ valueFormatter: (v: number) => `${Math.round(v / 1000)}` }]}
              series={[{ data: d.salesmen.map(([, v]) => v), label: 'Qty', color: viz.series[0], valueFormatter: (v) => fmtMT(v ?? 0) }]}
              hideLegend
              borderRadius={4}
              grid={{ vertical: true }}
              margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
            />
          </ChartCard>
        </Grid>

        <Grid size={12}>
          <Card>
            <CardContent>
              <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1 }}>
                <Box>
                  <Typography variant="subtitle1" sx={{ fontSize: 15.5 }}>Call these first</Typography>
                  <Typography variant="caption" color="text.secondary">No order / down parties with no call logged in {mkLabel(refMonth)}, biggest gap first</Typography>
                </Box>
                <Button size="small" endIcon={<ArrowForward />} onClick={() => navigate('/scoot')}>Scoot Sheet</Button>
              </Stack>
              <Box sx={{ overflowX: 'auto', mx: -2.5 }}>
                <Table size="small" sx={{ mt: 1.5, '& td, & th': { whiteSpace: 'nowrap' }, '& td:first-of-type, & th:first-of-type': { pl: 2.5 }, '& td': { py: 1.1 } }}>
                  <TableHead>
                    <TableRow>
                      <TableCell>Party</TableCell>
                      <TableCell>Status</TableCell>
                      <TableCell align="right">Gap</TableCell>
                      <TableCell>Missed items</TableCell>
                      <TableCell>Last call</TableCell>
                      <TableCell>Marketing Executive</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {d.priority.map((r) => (
                      <TableRow key={r.code} hover sx={{ cursor: 'pointer' }} onClick={() => navigate(`/party/${encodeURIComponent(r.code)}`)}>
                        <TableCell>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name}</Typography>
                          <Typography variant="caption" color="text.secondary">{r.code} · {r.city}</Typography>
                        </TableCell>
                        <TableCell><StatusChip status={r.status} /></TableCell>
                        <TableCell align="right" sx={{ fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{fmtKg(r.gapKg)}</TableCell>
                        <TableCell>{r.missedItems.length || '–'}</TableCell>
                        <TableCell>{r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : '–'}</TableCell>
                        <TableCell>{r.coordinator || '–'}</TableCell>
                      </TableRow>
                    ))}
                    {d.priority.length === 0 && (
                      <TableRow><TableCell colSpan={6}><Typography variant="body2" color="text.secondary">Every no order / down party has a call logged this month.</Typography></TableCell></TableRow>
                    )}
                  </TableBody>
                </Table>
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
