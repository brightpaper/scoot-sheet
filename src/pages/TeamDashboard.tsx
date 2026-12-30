import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import FoldCard, { readOnlyGridSx } from '../components/FoldCard';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Grid from '@mui/material/Grid';
import Typography from '@mui/material/Typography';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import MonthMultiSelect, { monthsLabel } from '../components/MonthMultiSelect';
import NbdSection from '../components/NbdSection';
import { useTheme } from '@mui/material/styles';
import { BarChart } from '@mui/x-charts/BarChart';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import PhoneInTalkOutlined from '@mui/icons-material/PhoneInTalkOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import ShoppingCartOutlined from '@mui/icons-material/ShoppingCartOutlined';
import LoyaltyOutlined from '@mui/icons-material/LoyaltyOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import HighlightOff from '@mui/icons-material/HighlightOff';
import ScaleOutlined from '@mui/icons-material/ScaleOutlined';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import KpiTile from '../components/KpiTile';
import PageHeader from '../components/PageHeader';
import { useData } from '../data/DataContext';
import type { ScootRow } from '../lib/analytics';
import { fmtDate, fmtKg, fmtMT, mkLabel, mkMonth, mkYear } from '../lib/format';
import { sheetDate } from '../lib/nbd';
import { fetchAllEnquiries, type IndentRow } from '../lib/api';
import { enquiryMonth, enquiryStats, enquiryTrend, newParties, partyConversion, type PartyConversion, retention, teamStats, type EnquiryBy, type EnquiryPerson, type LostParty, type PersonStat } from '../lib/team';
import { VIZ } from '../theme';
import { ChartCard } from './Dashboard';

const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);
const dash = (n: number) => (n ? String(n) : '–');

type PersonRow = PersonStat & { id: string; crrBase: number; crrKept: number };

const personCols: GridColDef<PersonRow>[] = [
  { field: 'name', headerName: 'Name', width: 140 },
  { field: 'role', headerName: 'Role', width: 160 },
  { field: 'assigned', headerName: 'Own parties', type: 'number', width: 105, description: 'Parties whose follow up is theirs: Sales Co-ordinator, else Marketing Executive' },
  { field: 'calls', headerName: 'Calls', type: 'number', width: 80 },
  { field: 'partiesCalled', headerName: 'Parties called', type: 'number', width: 115 },
  {
    field: 'coverage', headerName: 'Own parties called', type: 'number', width: 150,
    description: 'Of their own parties, how many got at least one call this month',
    valueGetter: (_v, r) => pct(r.assignedCalled, r.assigned),
    renderCell: (p) => (p.row.assigned ? `${p.row.assignedCalled} / ${p.row.assigned} · ${p.value}%` : '–'),
  },
  {
    field: 'crr', headerName: 'CRR', type: 'number', width: 140,
    description: 'Customer Retention Rate: of their parties that bought last financial year, how many bought again this year',
    valueGetter: (_v, r) => (r.crrBase ? pct(r.crrKept, r.crrBase) : null),
    renderCell: (p) => (p.row.crrBase ? `${p.value}% · ${p.row.crrKept} / ${p.row.crrBase}` : '–'),
  },
  { field: 'orderMilega', headerName: 'Order milega', type: 'number', width: 110, valueFormatter: (v: number) => dash(v) },
  { field: 'noAnswer', headerName: 'Phone nahi utha', type: 'number', width: 130, valueFormatter: (v: number) => dash(v) },
  { field: 'overdue', headerName: 'Follow ups overdue', type: 'number', width: 150, description: 'Own parties whose last call set a next call / order date that has passed', valueFormatter: (v: number) => dash(v) },
  { field: 'urgentNotCalled', headerName: 'Urgent, not called', type: 'number', width: 145, valueFormatter: (v: number) => dash(v) },
  { field: 'lastCall', headerName: 'Last call', width: 110, type: 'date', valueFormatter: (v: Date | null) => (v ? fmtDate(v) : '–') },
];

const lostCols: GridColDef<LostParty>[] = [
  { field: 'name', headerName: 'Party', flex: 1.3, minWidth: 220 },
  { field: 'code', headerName: 'Code', width: 90 },
  { field: 'lyQty', headerName: 'Qty last FY', type: 'number', width: 120, valueFormatter: (v: number) => fmtKg(v) },
  { field: 'lastMonth', headerName: 'Last order', width: 110, valueFormatter: (v: number | null) => (v === null ? '–' : mkLabel(v)) },
  { field: 'salesCor', headerName: 'Sales Co-ordinator', width: 150 },
  { field: 'coordinator', headerName: 'Marketing Executive', width: 160 },
  {
    field: 'lastCall', headerName: 'Last call', flex: 1, minWidth: 200,
    renderCell: (p) => p.value || <Box component="span" sx={{ color: 'error.main' }}>Not called</Box>,
  },
];


const crrCols: GridColDef<ScootRow>[] = [
  { field: 'name', headerName: 'Party', flex: 1.3, minWidth: 220 },
  { field: 'code', headerName: 'Code', width: 90 },
  { field: 'lastBuyMonth', headerName: 'Last order', width: 110, valueFormatter: (v: number | null) => (v === null ? '–' : mkLabel(v)) },
  { field: 'lastBuyQty', headerName: 'Qty that month', type: 'number', width: 130, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
  { field: 'salesCor', headerName: 'Sales Co-ordinator', width: 150 },
  { field: 'coordinator', headerName: 'Marketing Executive', width: 160 },
  {
    field: 'lastCall', headerName: 'Last call', flex: 1, minWidth: 200,
    valueGetter: (_v, r) => (r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : ''),
    renderCell: (p) => p.value || <Box component="span" sx={{ color: 'error.main' }}>Not called</Box>,
  },
];

const enqCols = (by: EnquiryBy): GridColDef<EnquiryPerson>[] => [
  {
    field: 'name', headerName: by === 'salesPerson' ? 'Marketing Executive' : 'Sales Co-ordinator', flex: 1, minWidth: 150,
    description: by === 'both' ? undefined : by === 'doer' ? 'Under the name: the Sales Persons on these enquiries, with how many each' : 'Under the name: the Doers who handled these enquiries, with how many each',
    renderCell: (p) => (
      <Box sx={{ py: 0.75, lineHeight: 1.3 }}>
        <div>{p.row.name}</div>
        {by !== 'both' && p.row.others && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', whiteSpace: 'normal' }}>{p.row.others}</Typography>}
      </Box>
    ),
  },
  ...(by === 'both' ? [{ field: 'exec', headerName: 'Marketing Executive', width: 150 } as GridColDef<EnquiryPerson>] : []),
  { field: 'total', headerName: 'Enquiries', type: 'number', width: 88 },
  { field: 'yes', headerName: 'YES', type: 'number', width: 60 },
  { field: 'no', headerName: 'NO', type: 'number', width: 60 },
  { field: 'pending', headerName: 'Pending', type: 'number', width: 80, valueFormatter: (v: number) => dash(v) },
  {
    field: 'yesPct', headerName: 'YES %', type: 'number', width: 75, description: 'YES out of the enquiries that got a YES or NO',
    valueGetter: (_v, r) => (r.yes + r.no ? pct(r.yes, r.yes + r.no) : null), valueFormatter: (v: number | null) => (v === null ? '–' : `${v}%`),
  },
  { field: 'yesQty', headerName: 'YES qty', type: 'number', width: 115, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
];

type EnqRow = IndentRow & { id: string; when: Date | null };
const srcName = (v?: string) => (v === 'factory' ? 'Factory' : 'Surat Indent');
const enqDateCol: GridColDef<EnqRow> = { field: 'when', headerName: 'Enquiry', width: 105, type: 'date', valueFormatter: (v: Date | null) => (v ? fmtDate(v) : '–') };

const pendingCols: GridColDef<EnqRow & { waiting: number }>[] = [
  { field: 'eq', headerName: 'EQ', width: 90 },
  enqDateCol as GridColDef<EnqRow & { waiting: number }>,
  {
    field: 'waiting', headerName: 'Waiting', type: 'number', width: 95, description: 'Days since the enquiry, still no YES / NO',
    renderCell: (p) => <Box component="span" sx={{ color: p.value > 3 ? 'error.main' : 'text.primary' }}>{p.value} days</Box>,
  },
  { field: 'partyName', headerName: 'Party', flex: 1.2, minWidth: 210, valueGetter: (v: string, r) => v || r.party },
  { field: 'source', headerName: 'Sheet', width: 110, valueGetter: (v?: string) => srcName(v) },
  { field: 'doer', headerName: 'Doer', width: 110 },
  { field: 'salesPerson', headerName: 'Sales Person', width: 115 },
  { field: 'required', headerName: 'Requirement', flex: 1, minWidth: 180 },
  { field: 'qty', headerName: 'QTY asked', type: 'number', width: 100, valueGetter: (v: string) => (v ? Number(String(v).replace(/,/g, '')) || null : null) },
];

const noCols: GridColDef<EnqRow>[] = [
  { field: 'eq', headerName: 'EQ', width: 90 },
  enqDateCol,
  { field: 'partyName', headerName: 'Party', flex: 1, minWidth: 210, valueGetter: (v: string, r) => v || r.party },
  { field: 'remark', headerName: 'Why NO (remark)', flex: 1.4, minWidth: 240, valueFormatter: (v: string) => v || '(no remark)' },
  { field: 'source', headerName: 'Sheet', width: 110, valueGetter: (v?: string) => srcName(v) },
  { field: 'doer', headerName: 'Doer', width: 110 },
  { field: 'salesPerson', headerName: 'Sales Person', width: 115 },
  { field: 'required', headerName: 'Requirement', flex: 1, minWidth: 180 },
];

const partyConvCols: GridColDef<PartyConversion>[] = [
  { field: 'name', headerName: 'Party', flex: 1.3, minWidth: 220 },
  { field: 'total', headerName: 'Enquiries', type: 'number', width: 95 },
  { field: 'yes', headerName: 'YES', type: 'number', width: 70 },
  { field: 'no', headerName: 'NO', type: 'number', width: 70 },
  { field: 'pending', headerName: 'Pending', type: 'number', width: 85, valueFormatter: (v: number) => dash(v) },
  {
    field: 'yesPct', headerName: 'YES %', type: 'number', width: 85, description: 'YES out of the enquiries that got a YES or NO',
    valueGetter: (_v, r) => (r.yes + r.no ? pct(r.yes, r.yes + r.no) : null),
    renderCell: (p) => (p.value === null ? '–' : <Box component="span" sx={{ color: p.value < 50 ? 'error.main' : 'text.primary' }}>{p.value}%</Box>),
  },
  { field: 'yesQty', headerName: 'YES qty', type: 'number', width: 115, valueFormatter: (v: number) => (v ? fmtMT(v) : '–') },
  { field: 'lastMk', headerName: 'Last enquiry', width: 110, valueFormatter: (v: number) => (v >= 0 ? mkLabel(v) : '–') },
];

/**
 * Surat Indent and Factory enquiries of this company's parties: how many got YES / NO, the YES quantity,
 * per Doer (Sales Co-ordinator) or Sales Person (Marketing Executive), and YES KG per mill.
 */
function EnquirySection({ companyId, codes, inMonths, when, palette, trendMonths }: { companyId: string; codes: Set<string>; inMonths: (mk: number) => boolean; when: string; palette: string[]; trendMonths: number[] }) {
  const [list, setList] = useState<IndentRow[] | null>(null);
  const [err, setErr] = useState('');
  const [by, setBy] = useState<EnquiryBy>('doer');
  const [source, setSource] = useState<'all' | 'indent' | 'factory'>('all');
  const [warnings, setWarnings] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    setList(null);
    setErr('');
    setWarnings([]);
    fetchAllEnquiries(companyId).then((x) => { if (live) { setList(x.enquiries); setWarnings(x.warnings); } }, (e: Error) => live && setErr(e.message));
    return () => { live = false; };
  }, [companyId]);

  const [tab, setTab] = useState(0);
  const [showLists, setShowLists] = useState(false);
  const mine = useMemo(() => (list ?? []).filter((e) => codes.has(e.code) && (source === 'all' || (e.source ?? 'indent') === source)), [list, codes, source]);
  const s = useMemo(() => (list ? enquiryStats(mine, inMonths, by) : null), [list, mine, inMonths, by]);
  const trend = useMemo(() => enquiryTrend(mine, trendMonths), [mine, trendMonths]);
  const trendTotal = trend.reduce((a, p) => a + p.yes + p.no + p.pending, 0);
  const a = useMemo(() => {
    const today = new Date();
    const picked = mine.filter((e) => { const mk = enquiryMonth(e.date); return mk !== null && inMonths(mk); })
      .map((e) => ({ ...e, id: `${e.source ?? 'indent'}:${e.eq}`, when: sheetDate(e.date) }));
    const pending = picked.filter((e) => !e.status).map((e) => ({ ...e, waiting: e.when ? Math.max(0, Math.floor((today.getTime() - e.when.getTime()) / 86_400_000)) : 0 }))
      .sort((x, y) => y.waiting - x.waiting);
    const no = picked.filter((e) => e.status === 'NO');
    return { pending, no, parties: partyConversion(mine, inMonths) };
  }, [mine, inMonths]);
  const sourceName = source === 'indent' ? 'Surat Indent' : source === 'factory' ? 'Factory' : 'Surat Indent + Factory';
  // one colour per party: the 8 categorical slots in order, so the chart shows the top 8 (no colour repeats)
  const top = s ? s.parties.slice(0, palette.length) : [];
  const topNames = top.map(([k]) => (k.length > 24 ? k.slice(0, 23) + '…' : k));
  const decided = s ? s.yes + s.no : 0;

  return (
    <>
      <Grid size={12}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mt: 1 }}>
          <Box>
            <Typography variant="h6">CRR ({sourceName})</Typography>
            <Typography variant="caption" color="text.secondary">Order Status YES / NO of the enquiries filed in {when}</Typography>
          </Box>
          <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
            <ToggleButtonGroup size="small" exclusive value={source} onChange={(_, v) => v && setSource(v)}>
              <ToggleButton value="all">All</ToggleButton>
              <ToggleButton value="indent">Surat Indent</ToggleButton>
              <ToggleButton value="factory">Factory</ToggleButton>
            </ToggleButtonGroup>
            <ToggleButtonGroup size="small" exclusive value={by} onChange={(_, v) => v && setBy(v)}>
              <ToggleButton value="doer">By Doer</ToggleButton>
              <ToggleButton value="salesPerson">By Sales Person</ToggleButton>
              <ToggleButton value="both">Both</ToggleButton>
            </ToggleButtonGroup>
          </Stack>
        </Stack>
      </Grid>
      {warnings.map((w) => <Grid key={w} size={12}><Alert severity="warning">{w}</Alert></Grid>)}
      {err ? <Grid size={12}><Alert severity="error">Enquiries could not be read: {err}</Alert></Grid>
        : !s ? <Grid size={12}><Typography variant="body2" color="text.secondary">Reading enquiries…</Typography></Grid> : (
        <>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="primary" icon={<AssignmentOutlined />} label={`Enquiries · ${when}`} value={String(s.total)} sub={`${decided} answered · ${s.pending} pending`} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="success" icon={<CheckCircleOutlined />} label="YES · order received" value={decided ? `${pct(s.yes, decided)}%` : '–'} sub={`${s.yes} of ${decided} answered`} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="error" icon={<HighlightOff />} label="NO · order lost" value={decided ? `${pct(s.no, decided)}%` : '–'} sub={`${s.no} of ${decided} answered`} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="secondary" icon={<ScaleOutlined />} label="YES quantity" value={fmtMT(s.yesQty)} sub={`${fmtKg(s.yesQty)} on ${s.yes} orders`} />
          </Grid>
          <Grid size={12}>
            <ChartCard title="Enquiries by month" subtitle={`This FY · ${trendTotal.toLocaleString('en-IN')} enquiries · YES, NO and still pending · ${sourceName}`} height={260}>
              <BarChart
                xAxis={[{ scaleType: 'band', data: trend.map((p) => mkLabel(p.mk)), categoryGapRatio: 0.5, disableTicks: true }]}
                // no y axis: each month's total sits on top of its bar
                yAxis={[{ position: 'none', min: 0, max: Math.max(1, ...trend.map((p) => p.yes + p.no + p.pending)) * 1.15 }]}
                series={(['yes', 'no', 'pending'] as const).map((k) => ({
                  data: trend.map((p) => p[k]), stack: 'e',
                  label: k === 'yes' ? 'YES' : k === 'no' ? 'NO' : 'Pending',
                  color: k === 'yes' ? VIZ.status.good : k === 'no' ? VIZ.status.critical : VIZ.status.neutral,
                  valueFormatter: (v: number | null) => `${v ?? 0} ${k === 'pending' ? 'pending' : k.toUpperCase()}`,
                  // the month total, drawn above the topmost segment that has a value
                  barLabel: (item: { dataIndex: number }) => {
                    const p = trend[item.dataIndex];
                    const top = p.pending ? 'pending' : p.no ? 'no' : 'yes';
                    return top === k && p.yes + p.no + p.pending ? String(p.yes + p.no + p.pending) : null;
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
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card sx={{ height: '100%' }}>
              <Box sx={{ height: Math.max(260, s.people.length * (by === 'both' ? 36 : 64) + 110) }}>
                <DataGrid rows={s.people} columns={enqCols(by)} getRowHeight={() => 'auto'} density="compact" disableRowSelectionOnClick hideFooter showToolbar
                  sx={{ ...readOnlyGridSx, '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' } }}
                  slotProps={{ toolbar: { csvOptions: { fileName: `enquiries-${by}-${when}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: `No enquiry filed in ${when}.` }} />
              </Box>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <ChartCard title="YES quantity by party (MT)" subtitle={`${when} · top ${top.length}`} height={Math.max(200, top.length * 34 + 40)}>
              {top.length ? (
                <BarChart
                  layout="horizontal"
                  yAxis={[{ scaleType: 'band', data: topNames, width: 170, colorMap: { type: 'ordinal', values: topNames, colors: palette } }]}
                  // room after the longest bar for its KG label (labels are clipped to the plot area)
                  xAxis={[{ valueFormatter: (v: number) => String(Math.round(v / 1000)), max: (top[0]?.[1] ?? 0) * 1.55 }]}
                  series={[{
                    data: top.map(([, q]) => q), label: 'YES qty', valueFormatter: (v) => fmtKg(v ?? 0),
                    barLabel: (item) => fmtMT(item.value ?? 0), barLabelPlacement: 'outside', // MT at the end of each bar
                  }]}
                  hideLegend borderRadius={4} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
                  sx={{ '& text[class*="MuiBarLabel"]': { fontSize: 11, fill: (t) => t.palette.text.secondary } }}
                />
              ) : <Typography variant="body2" color="text.secondary">No YES order in {when}.</Typography>}
            </ChartCard>
          </Grid>


          <Grid size={12}>
            <FoldCard open={showLists} onOpen={setShowLists} tab={tab} onTab={setTab} tabs={[
              <Box component="span">Pending enquiries <Chip size="small" label={a.pending.length} sx={{ ml: 0.5 }} /></Box>,
              <Box component="span">Why NO <Chip size="small" label={a.no.length} sx={{ ml: 0.5 }} /></Box>,
              <Box component="span">Party conversion <Chip size="small" label={a.parties.length} sx={{ ml: 0.5 }} /></Box>,
            ]}>
              {tab === 0 && (
                <DataGrid rows={a.pending} columns={pendingCols} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `crr-pending-${when}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: `Every enquiry of ${when} has a YES or NO.` }} />
              )}
              {tab === 1 && (
                <DataGrid rows={a.no} columns={noCols} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `crr-why-no-${when}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: `No enquiry said NO in ${when}.` }} />
              )}
              {tab === 2 && (
                <DataGrid rows={a.parties} columns={partyConvCols} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `crr-party-conversion-${when}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: `No enquiry in ${when}.` }} />
              )}
            </FoldCard>
          </Grid>
        </>
      )}
    </>
  );
}

/**
 * Team Dashboard: who called how much this month, follow ups, new parties (NBD) and the
 * parties that stopped 3 months ago (CRR). Follows the month picker and the filters.
 */
type View = 'calls' | 'crr' | 'nbd';
const VIEWS: { id: View; label: string }[] = [
  { id: 'calls', label: 'Calls & follow ups' },
  { id: 'crr', label: 'CRR · existing parties' },
  { id: 'nbd', label: 'NBD · new clients' },
];

export default function TeamDashboard() {
  const { model, filteredRows, refMonth, salesCors, companyId } = useData();
  const t = useTheme();
  const viz = t.palette.mode === 'dark' ? VIZ.dark : VIZ.light;
  // the view lives in the address (#/team?view=nbd) so a link opens it
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.some((v) => v.id === params.get('view')) ? (params.get('view') as View) : 'calls';
  const setView = (v: View) => setParams(v === 'calls' ? {} : { view: v }, { replace: true });
  const [crrTab, setCrrTab] = useState(0);
  // the lost / stopped lists start folded away
  const [showLists, setShowLists] = useState(false);
  const openList = (i: number) => { setCrrTab(i); setShowLists(true); };

  // months picked for CRR / NBD: one or more; back to the top month whenever that changes
  const [months, setMonths] = useState<number[]>([refMonth]);
  useEffect(() => setMonths([refMonth]), [refMonth]);
  const cyFyStart = model?.cyFyStart ?? refMonth;
  const fy = useMemo(() => Array.from({ length: refMonth - cyFyStart + 1 }, (_, i) => cyFyStart + i), [cyFyStart, refMonth]);
  // options: last FY April .. the later of the top month and today, newest first
  const options = useMemo(() => {
    const now = new Date();
    const last = Math.max(refMonth, now.getFullYear() * 12 + now.getMonth());
    const first = (model?.lyFyStart ?? cyFyStart - 12);
    return Array.from({ length: last - first + 1 }, (_, i) => last - i);
  }, [model, cyFyStart, refMonth]);
  const picked = useMemo(() => new Set(months), [months]);
  const inMonths = useMemo(() => (mk: number) => picked.has(mk), [picked]);
  const when = monthsLabel(months, fy);

  const d = useMemo(() => {
    if (!model) return null;
    const crr = retention(filteredRows, model.partyMonthly, model.lyFyStart, model.cyFyStart, refMonth,
      (r) => (r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : ''));
    const people: PersonRow[] = teamStats(filteredRows, model.calls, refMonth, salesCors, new Date())
      .map((p) => ({ ...p, id: p.name, crrBase: crr.byPerson.get(p.name)?.base ?? 0, crrKept: crr.byPerson.get(p.name)?.retained ?? 0 }));
    const calls = people.reduce((a, p) => a + p.calls, 0);
    const calledParties = filteredRows.filter((r) => r.callsThisMonth > 0).length;
    const overdue = people.reduce((a, p) => a + p.overdue, 0);
    const orders = people.reduce((a, p) => a + p.orderMilega, 0);
    // first ever bill this FY (sale data starts last April, so earlier first bills cannot be told apart)
    const nbdAll = newParties(filteredRows, model.partyMonthly, model.cyFyStart, Math.max(...options));
    const stopped = filteredRows.filter((r) => r.nbd);
    const days = new Date(mkYear(refMonth), mkMonth(refMonth) + 1, 0).getDate();
    const perDay = new Array(days).fill(0);
    const codes = new Set(filteredRows.map((r) => r.code));
    for (const c of model.calls) if (c.monthKey === refMonth && c.date && codes.has(c.code)) perDay[c.date.getDate() - 1]++;
    return { people, calls, calledParties, overdue, orders, nbdAll, crr, stopped, perDay };
  }, [model, filteredRows, refMonth, salesCors, options]);
  const billed = useMemo(() => (d ? d.nbdAll.filter((n) => picked.has(n.firstMonth)) : []), [d, picked]);

  if (!model || !d) return null;
  const codes = new Set(filteredRows.map((r) => r.code));
  const callers = d.people.filter((p) => p.calls > 0);

  return (
    <Box>
      <PageHeader
        title="Team Dashboard"
        subtitle={view === 'calls'
          ? <>Calls and follow ups for <b>{mkLabel(refMonth)}</b> · {filteredRows.length} approved parties</>
          : view === 'crr'
            ? <>Existing parties: enquiries to orders (Surat Indent + Factory) and retention · <b>{when}</b></>
            : <>New clients: leads to orders and first bills · <b>{when}</b></>}
        actions={<>
          <TextField select size="small" label="View" value={view} onChange={(e) => setView(e.target.value as View)} sx={{ minWidth: 200 }}>
            {VIEWS.map((v) => <MenuItem key={v.id} value={v.id}>{v.label}</MenuItem>)}
          </TextField>
          {view !== 'calls' && <MonthMultiSelect months={options} value={months} onChange={setMonths} fy={fy} />}
        </>}
      />
      <DataWarning />
      {view !== 'nbd' && <FilterBar showSearch={false} />}

      <Grid container spacing={2}>
        {view === 'calls' && (<>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="primary" icon={<PhoneInTalkOutlined />} label={`Calls · ${mkLabel(refMonth)}`} value={String(d.calls)} sub={`${callers.length} people called`} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="info" icon={<GroupsOutlined />} label="Parties called" value={`${d.calledParties} / ${filteredRows.length}`} sub={`${pct(d.calledParties, filteredRows.length)}% of approved parties`} />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="success" icon={<ShoppingCartOutlined />} label="Order milega" value={String(d.orders)} sub="sent to Surat Indent" />
          </Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <KpiTile color="error" icon={<EventBusyOutlined />} label="Follow ups overdue" value={String(d.overdue)} sub="next call / order date has passed" />
          </Grid>

          <Grid size={{ xs: 12, md: 5 }}>
            <ChartCard title="Calls by person" subtitle={`${mkLabel(refMonth)} · who logged the call`} height={Math.max(220, callers.length * 34 + 40)}>
              {callers.length ? (
                <BarChart
                  layout="horizontal"
                  yAxis={[{ scaleType: 'band', data: callers.map((p) => p.name), width: 110 }]}
                  xAxis={[{ tickMinStep: 1 }]}
                  series={[{ data: callers.map((p) => p.calls), label: 'Calls', color: viz.series[0], valueFormatter: (v) => `${v} calls` }]}
                  hideLegend borderRadius={4} grid={{ vertical: true }} margin={{ left: 0, right: 16, top: 8, bottom: 0 }}
                />
              ) : <Typography variant="body2" color="text.secondary">No calls logged this month.</Typography>}
            </ChartCard>
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <ChartCard title="Calls per day" subtitle={mkLabel(refMonth)} height={Math.max(220, callers.length * 34 + 40)}>
              <BarChart
                xAxis={[{ scaleType: 'band', data: d.perDay.map((_, i) => String(i + 1)), categoryGapRatio: 0.35 }]}
                yAxis={[{ tickMinStep: 1, width: 32, min: 0, max: Math.max(4, ...d.perDay) }]}
                series={[{ data: d.perDay, label: 'Calls', color: viz.series[0], valueFormatter: (v) => `${v} calls` }]}
                hideLegend borderRadius={4} grid={{ horizontal: true }} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
              />
            </ChartCard>
          </Grid>
          <Grid size={12}>
            <Card>
              <Box sx={{ height: 480 }}>
                <DataGrid rows={d.people} columns={personCols} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `team-${mkLabel(refMonth)}`, utf8WithBom: true } } }} />
              </Box>
            </Card>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              A party's follow up belongs to its Sales Co-ordinator, else its Marketing Executive. CRR column: of their parties that bought last financial year, how many bought again this year.
            </Typography>
          </Grid>
        </>)}

        {view === 'crr' && (<>
          <EnquirySection companyId={companyId} codes={codes} inMonths={inMonths} when={when} palette={viz.series} trendMonths={fy} />
          <Grid size={{ xs: 12, md: 6 }}>
            <KpiTile color="warning" icon={<LoyaltyOutlined />} label={`Customer retention · Apr–${mkLabel(refMonth)}`} value={d.crr.base ? `${pct(d.crr.retained, d.crr.base)}%` : '–'}
              sub={`${d.crr.retained} of ${d.crr.base} last-FY parties bought again · ${d.crr.lost.length} lost (${fmtMT(d.crr.lost.reduce((a, l) => a + l.lyQty, 0))} last FY)`} onClick={() => openList(0)} hint="Show the lost parties" />
          </Grid>
          <Grid size={{ xs: 12, md: 6 }}>
            <KpiTile color="error" icon={<PersonOffOutlined />} label="Stopped 3 months" value={String(d.stopped.length)}
              sub={`last order 4 months back · ${d.stopped.filter((r) => r.callsThisMonth > 0).length} called this month`} onClick={() => openList(1)} hint="Show the parties" />
          </Grid>
          <Grid size={12}>
            <FoldCard open={showLists} onOpen={setShowLists} tab={crrTab} onTab={setCrrTab} height={480} tabs={[
              <Box component="span">Lost parties <Chip size="small" label={d.crr.lost.length} sx={{ ml: 0.5 }} /></Box>,
              <Box component="span">Stopped 3 months <Chip size="small" label={d.stopped.length} sx={{ ml: 0.5 }} /></Box>,
            ]}>
              {crrTab === 0 && (
                <DataGrid rows={d.crr.lost} columns={lostCols} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `crr-lost-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: 'Every party of last year has bought again.' }} />
              )}
              {crrTab === 1 && (
                <DataGrid rows={d.stopped} columns={crrCols} getRowId={(r) => r.code} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `stopped-3-months-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: 'No party stopped exactly 3 months ago.' }} />
              )}
            </FoldCard>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Enquiries: Surat Indent and the Factory FMS, by enquiry date, for the months picked. Customer retention: of the parties that bought last financial year,
              how many bought again this year up to {mkLabel(refMonth)}. Stopped 3 months: last order 4 months back, nothing since (same as the NBD of CRR page).
            </Typography>
          </Grid>
        </>)}

        {view === 'nbd' && <NbdSection companyId={companyId} inMonths={inMonths} when={when} color={viz.series[0]} billed={billed} />}
      </Grid>
    </Box>
  );
}
