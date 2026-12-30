import { useEffect, useMemo, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import { BarChart } from '@mui/x-charts/BarChart';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import ScaleOutlined from '@mui/icons-material/ScaleOutlined';
import HourglassBottomOutlined from '@mui/icons-material/HourglassBottomOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import KpiTile from './KpiTile';
import FoldCard, { readOnlyGridSx } from './FoldCard';
import { MonthTrendChart, TopQtyChart } from './TrendCharts';
import { ChartCard } from '../pages/Dashboard';
import { fetchLeads, type Lead } from '../lib/api';
import { fmtDate, fmtKg, fmtMT, mkLabel } from '../lib/format';
import { nbdStats, sheetDate, type LeadRow, type NbdPerson } from '../lib/nbd';
import { enquiryTrend, type NewParty } from '../lib/team';

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const dash = (n: number) => (n ? String(n) : '–');
const short = (s: string, n = 22) => (s.length > n ? s.slice(0, n - 1) + '…' : s);

const personCols: GridColDef<NbdPerson>[] = [
  { field: 'name', headerName: 'Sales Person', flex: 1, minWidth: 100 },
  { field: 'leads', headerName: 'Leads', type: 'number', width: 70 },
  { field: 'yes', headerName: 'YES', type: 'number', width: 60 },
  { field: 'no', headerName: 'NO', type: 'number', width: 60 },
  { field: 'open', headerName: 'Open', type: 'number', width: 65, valueFormatter: (v: number) => dash(v) },
  {
    field: 'conv', headerName: 'YES %', type: 'number', width: 75, description: 'YES out of the leads that got a YES or NO',
    valueGetter: (_v, r) => (r.yes + r.no ? pct(r.yes, r.yes + r.no) : null), valueFormatter: (v: number | null) => (v === null ? '–' : `${v}%`),
  },
  { field: 'overdue', headerName: 'Overdue', type: 'number', width: 85, description: 'Open leads whose next step is past its Planned date', valueFormatter: (v: number) => dash(v) },
  { field: 'yesQty', headerName: 'YES qty', type: 'number', width: 100, valueFormatter: (v: number) => (v ? fmtMT(v) : '–') },
];

// enquiry date as a real date, so the column sorts by date (not as dd/MM text)
const dateCol: GridColDef<LeadRow> = {
  field: 'date', headerName: 'Enquiry', width: 105, type: 'date',
  valueGetter: (v: string) => sheetDate(v), valueFormatter: (v: Date | null) => (v ? fmtDate(v) : '–'),
};
const gridSx = readOnlyGridSx;
// names are typed by hand in the sheet (some in lower case): show them in capitals like the rest of the app
const caps = (v: string) => (v ? v.toUpperCase() : '–');
const ORDER_TEXT: Record<string, string> = { YES: 'YES', NO: 'NO' };

const followCols: GridColDef<LeadRow>[] = [
  { field: 'eq', headerName: 'EQ', width: 80 },
  { field: 'company', headerName: 'Client', flex: 1.2, minWidth: 200, valueFormatter: caps },
  { field: 'salesPerson', headerName: 'Sales Person', width: 115 },
  { field: 'nextStep', headerName: 'Next step', width: 140 },
  { field: 'nextPlanned', headerName: 'Due', width: 100, type: 'date', valueFormatter: (v: Date | null) => (v ? fmtDate(v) : '–') },
  {
    field: 'overdueDays', headerName: 'Late by', type: 'number', width: 90,
    renderCell: (p) => (p.value ? <Box component="span" sx={{ color: 'error.main' }}>{p.value} days</Box> : 'On time'),
  },
  { field: 'stepsDone', headerName: 'Steps done', type: 'number', width: 95, valueFormatter: (v: number) => `${v} / 5` },
  { field: 'source', headerName: 'Source', width: 100 },
  { field: 'requirement', headerName: 'Requirement', flex: 1, minWidth: 180 },
  dateCol,
];

const allCols: GridColDef<LeadRow>[] = [
  { field: 'eq', headerName: 'EQ', width: 80 },
  dateCol,
  { field: 'company', headerName: 'Client', flex: 1.2, minWidth: 200, valueFormatter: caps },
  { field: 'location', headerName: 'Location', width: 140, valueFormatter: caps },
  { field: 'salesPerson', headerName: 'Sales Person', width: 115 },
  { field: 'source', headerName: 'Source', width: 100 },
  {
    field: 'status', headerName: 'Order', width: 165, description: 'YES / NO from Order follow up; open leads show their next step',
    valueGetter: (v: string, r) => ORDER_TEXT[v] ?? `Open · ${r.nextStep}`,
    renderCell: (p) => (p.row.status
      ? <Chip size="small" color={p.row.status === 'YES' ? 'success' : 'error'} variant="outlined" label={p.row.status} />
      : <Box component="span" sx={{ color: 'text.secondary' }}>{p.value}</Box>),
  },
  { field: 'qty', headerName: 'QTY (KG)', type: 'number', width: 100, valueGetter: (v: string) => (v ? Number(String(v).replace(/,/g, '')) || null : null) },
  { field: 'supplier', headerName: 'Supplier', flex: 1, minWidth: 200 },
  { field: 'code', headerName: 'Party code', width: 100, description: 'Company Master party of the same name, once the client is added there', valueFormatter: (v: string) => v || '–' },
  { field: 'requirement', headerName: 'Requirement', flex: 1, minWidth: 180 },
];

const lostCols: GridColDef<LeadRow>[] = [
  { field: 'eq', headerName: 'EQ', width: 80 },
  { field: 'company', headerName: 'Client', flex: 1, minWidth: 200, valueFormatter: caps },
  { field: 'salesPerson', headerName: 'Sales Person', width: 115 },
  { field: 'orderRemark', headerName: 'Why NO', flex: 1.4, minWidth: 220, valueFormatter: (v: string) => v || '(no remark)' },
  { field: 'requirement', headerName: 'Requirement', flex: 1, minWidth: 180 },
  dateCol,
];

const billedCols: GridColDef<NewParty>[] = [
  { field: 'name', headerName: 'Party', flex: 1.3, minWidth: 220 },
  { field: 'code', headerName: 'Code', width: 90 },
  { field: 'firstMonth', headerName: 'First order', width: 110, valueFormatter: (v: number) => mkLabel(v) },
  { field: 'firstQty', headerName: 'Qty that month', type: 'number', width: 130, valueFormatter: (v: number) => fmtKg(v) },
  { field: 'fytdQty', headerName: 'Qty this FY', type: 'number', width: 120, valueFormatter: (v: number) => fmtKg(v) },
  { field: 'salesCor', headerName: 'Sales Co-ordinator', width: 150 },
  { field: 'coordinator', headerName: 'Marketing Executive', width: 160 },
];

/**
 * NBD (new business development): new-client leads of the SURAT New Client Enquiry To Order FMS
 * in the months picked - how many came, how far they got in the five steps, who converted them,
 * what is late, why they were lost - plus the parties billed for the first time (sale data).
 */
export default function NbdSection({ companyId, inMonths, when, palette, billed, trendMonths }: {
  companyId: string; inMonths: (mk: number) => boolean; when: string; palette: string[]; billed: NewParty[]; trendMonths: number[];
}) {
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [err, setErr] = useState('');
  const [tab, setTab] = useState(0);
  useEffect(() => {
    let live = true;
    setLeads(null);
    setErr('');
    fetchLeads(companyId).then((x) => live && setLeads(x), (e: Error) => live && setErr(e.message));
    return () => { live = false; };
  }, [companyId]);

  const [showLists, setShowLists] = useState(false);
  const openList = (i: number) => { setTab(i); setShowLists(true); };
  const s = useMemo(() => (leads ? nbdStats(leads, inMonths, new Date()) : null), [leads, inMonths]);
  const trend = useMemo(() => enquiryTrend((leads ?? []).map((l) => ({ ...l, party: l.company })), trendMonths), [leads, trendMonths]);
  // YES KG per client in the months picked (names typed by hand: grouped in capitals)
  const yesByClient = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of s?.rows ?? []) {
      if (r.status !== 'YES') continue;
      const q = Number(String(r.qty).replace(/,/g, ''));
      const n = (r.partyName || r.company).trim().toUpperCase() || '(no name)';
      m.set(n, (m.get(n) ?? 0) + (Number.isFinite(q) && q > 0 ? q : 0));
    }
    return [...m.entries()].filter(([, q]) => q > 0).sort((a, b) => b[1] - a[1]);
  }, [s]);

  if (err) return <Grid size={12}><Alert severity="error">New client leads could not be read: {err}</Alert></Grid>;
  if (!s) return <Grid size={12}><Typography variant="body2" color="text.secondary">Reading new client leads…</Typography></Grid>;
  const decided = s.yes + s.no;
  const funnelMax = Math.max(1, s.total);
  const srcTop = s.sources.slice(0, 8);
  const plcTop = s.places.slice(0, 8);

  return (
    <>
      <Grid size={{ xs: 6, md: 4, xl: 'grow' }}>
        <KpiTile color="primary" icon={<PersonAddAltOutlined />} label={`New client enquiries · ${when}`} value={String(s.total)} sub={`${s.open} open · ${decided} decided`} />
      </Grid>
      <Grid size={{ xs: 6, md: 4, xl: 'grow' }}>
        <KpiTile color="success" icon={<CheckCircleOutlined />} label="Converted · YES" value={decided ? `${pct(s.yes, decided)}%` : '–'} sub={`${s.yes} YES · ${s.no} NO`} />
      </Grid>
      <Grid size={{ xs: 6, md: 4, xl: 'grow' }}>
        <KpiTile color="secondary" icon={<ScaleOutlined />} label="YES quantity" value={fmtMT(s.yesQty)} sub={`${fmtKg(s.yesQty)} on ${s.yes} orders`} />
      </Grid>
      <Grid size={{ xs: 6, md: 4, xl: 'grow' }}>
        <KpiTile color="error" icon={<HourglassBottomOutlined />} label="Next step overdue" value={String(s.overdue)} sub={`of ${s.open} open leads`} onClick={() => openList(0)} hint="Show the follow ups" />
      </Grid>
      <Grid size={{ xs: 6, md: 4, xl: 'grow' }}>
        <KpiTile color="warning" icon={<BadgeOutlined />} label="YES · not in Company Master" value={String(s.notInMaster)} sub="party code still to be made" onClick={() => openList(1)} hint="Show all leads" />
      </Grid>

      <Grid size={12}>
        <MonthTrendChart title="New client leads by month" what="leads" trend={trend} pendingLabel="Open" />
      </Grid>
      <Grid size={{ xs: 12, md: 7 }}>
        <Card sx={{ height: '100%' }}>
          <Box sx={{ height: Math.max(200, s.people.length * 36 + 110) }}>
            <DataGrid rows={s.people} columns={personCols} density="compact" disableRowSelectionOnClick hideFooter showToolbar sx={gridSx}
              slotProps={{ toolbar: { csvOptions: { fileName: `nbd-by-person-${when}`, utf8WithBom: true } } }}
              localeText={{ noRowsLabel: `No new client lead in ${when}.` }} />
          </Box>
        </Card>
      </Grid>
      <Grid size={{ xs: 12, md: 5 }}>
        <TopQtyChart title="YES quantity by client (MT)" when={when} items={yesByClient} palette={palette} empty={`No YES order in ${when}.`} />
      </Grid>
      <Grid size={{ xs: 12, md: 6, lg: 4 }}>
        <ChartCard title="Lead funnel" subtitle={`${when} · how far the new clients got`} height={s.funnel.length * 36 + 40}>
          <BarChart
            layout="horizontal"
            yAxis={[{ scaleType: 'band', data: s.funnel.map(([k]) => k), width: 130, colorMap: { type: 'ordinal', values: s.funnel.map(([k]) => k), colors: palette } }]}
            xAxis={[{ tickMinStep: 1, min: 0, max: funnelMax * 1.5 }]}
            series={[{
              data: s.funnel.map(([, n]) => n), label: 'Leads', valueFormatter: (v) => `${v} leads`,
              barLabel: (item) => `${item.value} · ${pct(item.value ?? 0, funnelMax)}%`, barLabelPlacement: 'outside',
            }]}
            hideLegend borderRadius={4} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
            sx={{ '& text[class*="MuiBarLabel"]': { fontSize: 11, fill: (t) => t.palette.text.secondary } }}
          />
        </ChartCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6, lg: 4 }}>
        <ChartCard title="Where the leads came from" subtitle={`${when} · leads, and how many said YES`} height={Math.max(200, srcTop.length * 36 + 40)}>
          {srcTop.length ? (
            <BarChart
              layout="horizontal"
              yAxis={[{ scaleType: 'band', data: srcTop.map(([k]) => short(k)), width: 110, colorMap: { type: 'ordinal', values: srcTop.map(([k]) => short(k)), colors: palette } }]}
              xAxis={[{ tickMinStep: 1, min: 0, max: Math.max(1, srcTop[0][1].leads) * 1.55 }]}
              series={[{
                data: srcTop.map(([, v]) => v.leads), label: 'Leads', valueFormatter: (v) => `${v} leads`,
                barLabel: (item) => `${item.value} · ${srcTop[item.dataIndex]?.[1].yes ?? 0} YES`, barLabelPlacement: 'outside',
              }]}
              hideLegend borderRadius={4} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
              sx={{ '& text[class*="MuiBarLabel"]': { fontSize: 11, fill: (t) => t.palette.text.secondary } }}
            />
          ) : <Typography variant="body2" color="text.secondary">No lead in {when}.</Typography>}
        </ChartCard>
      </Grid>
      <Grid size={{ xs: 12, md: 6, lg: 4 }}>
        <ChartCard title="Leads by location" subtitle={`${when} · leads and YES, by city / area`} height={Math.max(200, plcTop.length * 36 + 40)}>
          {plcTop.length ? (
            <BarChart
              layout="horizontal"
              yAxis={[{ scaleType: 'band', data: plcTop.map(([k]) => short(k)), width: 110, colorMap: { type: 'ordinal', values: plcTop.map(([k]) => short(k)), colors: palette } }]}
              xAxis={[{ tickMinStep: 1, min: 0, max: Math.max(1, plcTop[0][1].leads) * 1.55 }]}
              series={[{
                data: plcTop.map(([, v]) => v.leads), label: 'Leads', valueFormatter: (v) => `${v} leads`,
                barLabel: (item) => `${item.value} · ${plcTop[item.dataIndex]?.[1].yes ?? 0} YES`, barLabelPlacement: 'outside',
              }]}
              hideLegend borderRadius={4} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
              sx={{ '& text[class*="MuiBarLabel"]': { fontSize: 11, fill: (t) => t.palette.text.secondary } }}
            />
          ) : <Typography variant="body2" color="text.secondary">No lead in {when}.</Typography>}
        </ChartCard>
      </Grid>


      <Grid size={12}>
        <FoldCard open={showLists} onOpen={setShowLists} tab={tab} onTab={setTab} tabs={[
          <Box component="span">Follow ups due <Chip size="small" label={s.followUps.length} sx={{ ml: 0.5 }} /></Box>,
          <Box component="span">All leads <Chip size="small" label={s.rows.length} sx={{ ml: 0.5 }} /></Box>,
          <Box component="span">Lost · why NO <Chip size="small" label={s.lost.length} sx={{ ml: 0.5 }} /></Box>,
          <Box component="span">First bill · sale data <Chip size="small" label={billed.length} sx={{ ml: 0.5 }} /></Box>,
        ]}>
            {tab === 0 && (
              <DataGrid rows={s.followUps} columns={followCols} density="compact" disableRowSelectionOnClick showToolbar sx={gridSx}
                slotProps={{ toolbar: { csvOptions: { fileName: `nbd-follow-ups-${when}`, utf8WithBom: true } } }}
                localeText={{ noRowsLabel: 'Every lead has a YES or NO.' }} />
            )}
            {tab === 1 && (
              <DataGrid rows={s.rows} columns={allCols} density="compact" disableRowSelectionOnClick showToolbar
                initialState={{ sorting: { sortModel: [{ field: 'date', sort: 'desc' }] } }}
                sx={gridSx} slotProps={{ toolbar: { csvOptions: { fileName: `nbd-leads-${when}`, utf8WithBom: true } } }}
                localeText={{ noRowsLabel: `No new client lead in ${when}.` }} />
            )}
            {tab === 2 && (
              <DataGrid rows={s.lost} columns={lostCols} density="compact" disableRowSelectionOnClick showToolbar sx={gridSx}
                slotProps={{ toolbar: { csvOptions: { fileName: `nbd-lost-${when}`, utf8WithBom: true } } }}
                localeText={{ noRowsLabel: `No lead lost in ${when}.` }} />
            )}
            {tab === 3 && (
              <DataGrid rows={billed} columns={billedCols} density="compact" disableRowSelectionOnClick showToolbar
                sx={gridSx}
                slotProps={{ toolbar: { csvOptions: { fileName: `nbd-first-bill-${when}`, utf8WithBom: true } } }}
                localeText={{ noRowsLabel: `No party billed for the first time in ${when}.` }} />
            )}
        </FoldCard>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          New client enquiries: SURAT New Client Enquiry To Order FMS, by enquiry date. Steps: Introduction mail, Client visit, Sample courier,
          Price list, Order follow up (YES / NO). A step is done when its Actual is filled; "Next step overdue" = its Planned date has passed.
          First bill: parties of Company Master whose first ever bill falls in the months picked (sale data).
        </Typography>
      </Grid>
    </>
  );
}
