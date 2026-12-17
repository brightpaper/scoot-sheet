import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import FilterBar from '../components/FilterBar';
import KpiTile from '../components/KpiTile';
import StatusChip from '../components/StatusChip';
import { useData } from '../data/DataContext';
import type { CallRow, ScootRow } from '../lib/analytics';
import { fmtDate, fmtDateTime, fmtKg, mkLabel, mkMonth, mkYear } from '../lib/format';
import { VIZ } from '../theme';
import { ChartCard } from './Dashboard';

const callCols: GridColDef<CallRow & { id: number }>[] = [
  { field: 'date', headerName: 'Date', width: 105, type: 'date', valueFormatter: (v: Date | null) => fmtDate(v) },
  { field: 'party', headerName: 'Party', width: 230 },
  { field: 'code', headerName: 'Code', width: 90 },
  { field: 'coordinator', headerName: 'Marketing Executive', width: 140 },
  { field: 'outcome', headerName: 'Outcome', width: 170 },
  { field: 'remark', headerName: 'Remark', flex: 1, minWidth: 180 },
  { field: 'contact', headerName: 'Contact Person', width: 140 },
  { field: 'contactNo', headerName: 'Contact No.', width: 120 },
  { field: 'next', headerName: 'Next Call / Order By', width: 160, type: 'dateTime', valueFormatter: (v: Date | null, r) => fmtDateTime(v, r.nextHasTime) },
];

export default function CallLog() {
  const { model, filteredRows, refMonth } = useData();
  const raw = model;
  const t = useTheme();
  const viz = t.palette.mode === 'dark' ? VIZ.dark : VIZ.light;
  const navigate = useNavigate();
  const [tab, setTab] = useState(0);

  const codes = useMemo(() => new Set(filteredRows.map((r) => r.code)), [filteredRows]);
  const names = useMemo(() => new Set(filteredRows.map((r) => r.name)), [filteredRows]);

  const monthCalls = useMemo(
    () => (raw?.calls ?? []).filter((c) => c.monthKey === refMonth && (codes.has(c.code) || names.has(c.party))).map((c, i) => ({ ...c, id: i })),
    [raw, refMonth, codes, names],
  );
  const allCalls = useMemo(
    () => (raw?.calls ?? []).filter((c) => codes.has(c.code) || names.has(c.party)).sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0)).map((c, i) => ({ ...c, id: i })),
    [raw, codes, names],
  );

  const outcomes = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of monthCalls) m.set(c.outcome || '(blank)', (m.get(c.outcome || '(blank)') ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [monthCalls]);

  const daysInMonth = new Date(mkYear(refMonth), mkMonth(refMonth) + 1, 0).getDate();
  const perDay = useMemo(() => {
    const a = new Array(daysInMonth).fill(0);
    for (const c of monthCalls) if (c.date) a[c.date.getDate() - 1]++;
    return a;
  }, [monthCalls, daysInMonth]);

  // COMP tab ka 1..31 grid: har party ki row, jis din call hua us din tick
  const trackerCols = useMemo<GridColDef<ScootRow>[]>(() => [
    { field: 'name', headerName: 'Party', width: 220 },
    { field: 'status', headerName: 'Status', width: 210, valueGetter: (_v, r) => r.status.rank * 1e9 - r.gapKg, renderCell: (p) => <StatusChip status={p.row.status} /> },
    { field: 'gapKg', headerName: 'Gap', type: 'number', width: 105, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
    { field: 'callsThisMonth', headerName: 'Calls', type: 'number', width: 70 },
    ...Array.from({ length: daysInMonth }, (_, i): GridColDef<ScootRow> => ({
      field: `d${i + 1}`, headerName: String(i + 1), width: 38, sortable: false, filterable: false, align: 'center', headerAlign: 'center',
      valueGetter: (_v, r) => (r.callDays.includes(i + 1) ? '●' : ''),
      renderCell: (p) => (p.value ? <Box component="span" sx={{ color: viz.series[0], fontSize: 14 }} aria-label="called">●</Box> : null),
    })),
  ], [daysInMonth, viz]);

  if (!model) return null;
  const notCalledAtRisk = filteredRows.filter((r) => r.status.kind === 'red' && r.callsThisMonth === 0).length;
  const orderGot = monthCalls.filter((c) => /^order\s*mil\s*gaya$/i.test(c.outcome.trim())).length;
  const orderExpected = monthCalls.filter((c) => /^order\s*milega$/i.test(c.outcome.trim())).length;

  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', mb: 1 }}>
        <Typography variant="h5">Call Log</Typography>
        <Typography variant="body2" color="text.secondary">{mkLabel(refMonth)}</Typography>
      </Stack>
      <FilterBar />
      <Grid container spacing={2}>
        <Grid size={{ xs: 6, md: 3 }}><KpiTile color="primary" label="Calls this month" value={String(monthCalls.length)} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><KpiTile color="info" label="Parties called" value={String(new Set(monthCalls.map((c) => c.code || c.party)).size)} /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><KpiTile color="success" label="Orders this month" value={`${orderGot} got · ${orderExpected} promised`} sub="“Order mil gaya” · “Order milega”" /></Grid>
        <Grid size={{ xs: 6, md: 3 }}><KpiTile color="error" label="No order / down, not called" value={String(notCalledAtRisk)} /></Grid>

        <Grid size={{ xs: 12, md: 5 }}>
          <ChartCard title="Outcomes" subtitle={`${mkLabel(refMonth)} · ${monthCalls.length} calls`} height={260}>
            {outcomes.length ? (
              <BarChart
                layout="horizontal"
                yAxis={[{ scaleType: 'band', data: outcomes.map(([k]) => k), width: 150 }]}
                xAxis={[{ tickMinStep: 1 }]}
                series={[{ data: outcomes.map(([, v]) => v), label: 'Calls', color: viz.series[0], valueFormatter: (v) => `${v} calls` }]}
                hideLegend borderRadius={4} grid={{ vertical: true }} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
              />
            ) : <Typography variant="body2" color="text.secondary">No calls logged this month.</Typography>}
          </ChartCard>
        </Grid>
        <Grid size={{ xs: 12, md: 7 }}>
          <ChartCard title="Calls per day" subtitle={mkLabel(refMonth)} height={260}>
            <BarChart
              xAxis={[{ scaleType: 'band', data: perDay.map((_, i) => String(i + 1)), categoryGapRatio: 0.35 }]}
              yAxis={[{ tickMinStep: 1, width: 32, min: 0, max: Math.max(4, ...perDay) }]}
              series={[{ data: perDay, label: 'Calls', color: viz.series[0], valueFormatter: (v) => `${v} calls` }]}
              hideLegend borderRadius={4} grid={{ horizontal: true }} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
            />
          </ChartCard>
        </Grid>

        <Grid size={12}>
          <Card>
            <CardContent sx={{ pb: 0 }}>
              <Tabs value={tab} onChange={(_, v) => setTab(v)}>
                <Tab label={`Day tracker · ${mkLabel(refMonth)}`} />
                <Tab label={`Calls · ${mkLabel(refMonth)} (${monthCalls.length})`} />
                <Tab label={`All calls (${allCalls.length})`} />
              </Tabs>
            </CardContent>
            <Box sx={{ height: 520 }}>
              {tab === 0 && (
                <DataGrid rows={filteredRows} columns={trackerCols} density="compact" disableRowSelectionOnClick showToolbar
                  onRowClick={(p) => navigate(`/party/${encodeURIComponent(String(p.id))}`)} sx={{ border: 0, '& .MuiDataGrid-row': { cursor: 'pointer' } }}
                  slotProps={{ toolbar: { csvOptions: { fileName: `call-tracker-${mkLabel(refMonth)}`, utf8WithBom: true } } }} />
              )}
              {tab === 1 && (
                <DataGrid rows={monthCalls} columns={callCols} density="compact" disableRowSelectionOnClick showToolbar sx={{ border: 0 }}
                  slotProps={{ toolbar: { csvOptions: { fileName: `calls-${mkLabel(refMonth)}`, utf8WithBom: true } } }} />
              )}
              {tab === 2 && (
                <DataGrid rows={allCalls} columns={callCols} density="compact" disableRowSelectionOnClick showToolbar sx={{ border: 0 }}
                  slotProps={{ toolbar: { csvOptions: { fileName: 'calls-all', utf8WithBom: true } } }} />
              )}
            </Box>
          </Card>
        </Grid>
      </Grid>
    </Box>
  );
}
