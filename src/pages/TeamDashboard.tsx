import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import Stack from '@mui/material/Stack';
import FoldCard, { readOnlyGridSx } from '../components/FoldCard';
import { MonthTrendChart, TopQtyChart } from '../components/TrendCharts';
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
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import KpiTile from '../components/KpiTile';
import PageHeader from '../components/PageHeader';
import { useData } from '../data/DataContext';
import type { ScootRow } from '../lib/analytics';
import { fmtDate, fmtINR, fmtINRShort, fmtKg, fmtMT, mkLabel, mkMonth, mkYear } from '../lib/format';
import { sheetDate } from '../lib/nbd';
import { fetchAllEnquiries, fetchLeads, type IndentRow } from '../lib/api';
import { dndOrders, type DndOrder, enquiryMonth, enquiryStats, enquiryTrend, newParties, partyConversion, type PartyConversion, retention, teamStats, type EnquiryBy, type EnquiryPerson, type LostParty, type PersonStat } from '../lib/team';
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

const dndCols = (when: string, refMonth: number): GridColDef<DndOrder>[] => [
  { field: 'name', headerName: 'Party', flex: 1.3, minWidth: 220 },
  { field: 'code', headerName: 'Code', width: 90 },
  { field: 'cyQty', headerName: 'Qty this FY', type: 'number', width: 120, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
  { field: 'cyAmt', headerName: 'Amount this FY', type: 'number', width: 135, valueFormatter: (v: number) => (v ? fmtINR(v) : '–') },
  { field: 'monthsCy', headerName: 'Months billed', type: 'number', width: 115, description: 'Months of this financial year with a bill', valueFormatter: (v: number) => dash(v) },
  {
    field: 'lastMonth', headerName: 'Last bill', width: 120, description: `Red: billed in ${mkLabel(refMonth - 1)} or ${mkLabel(refMonth)}, still being served`,
    valueFormatter: (v: number | null) => (v === null ? '–' : mkLabel(v)),
    renderCell: (p) => (p.value === null ? '–' : <Box component="span" sx={{ color: p.row.recent ? 'error.main' : undefined, fontWeight: p.row.recent ? 600 : undefined }}>{mkLabel(p.value)}</Box>),
  },
  { field: 'pickedQty', headerName: `Qty · ${when}`, type: 'number', width: 140, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
  { field: 'lyQty', headerName: 'Qty last FY', type: 'number', width: 120, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
  { field: 'salesCor', headerName: 'Sales Co-ordinator', width: 150 },
  { field: 'coordinator', headerName: 'Marketing Executive', width: 160 },
  { field: 'lastCall', headerName: 'Last call', flex: 1, minWidth: 200, renderCell: (p) => p.value || '–' },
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

// noSale: the last sale month, when the sale data reaches none of the months picked (no bill to show yet)
const enqCols = (by: EnquiryBy, noSale = ''): GridColDef<EnquiryPerson>[] => [
  {
    field: 'name', headerName: by === 'salesPerson' ? 'Marketing Executive' : 'Sales Co-ordinator', flex: 1.6, minWidth: 110,
    description: by === 'both' ? undefined : by === 'doer' ? 'Under the name: the Sales Persons on these enquiries, with how many each' : 'Under the name: the Doers who handled these enquiries, with how many each',
    renderCell: (p) => (
      <Box sx={{ py: 0.75, lineHeight: 1.3 }}>
        <div>{p.row.name}</div>
        {by !== 'both' && p.row.others && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', whiteSpace: 'normal' }}>{p.row.others}</Typography>}
      </Box>
    ),
  },
  ...(by === 'both' ? [{ field: 'exec', headerName: 'Marketing Executive', width: 150 } as GridColDef<EnquiryPerson>] : []),
  { field: 'total', headerName: 'Enquiries', type: 'number', flex: 0.8, minWidth: 82 },
  { field: 'yes', headerName: 'YES', type: 'number', flex: 0.5, minWidth: 50 },
  { field: 'no', headerName: 'NO', type: 'number', flex: 0.5, minWidth: 50 },
  { field: 'pending', headerName: 'Pending', type: 'number', flex: 0.7, minWidth: 76, valueFormatter: (v: number) => dash(v) },
  {
    field: 'yesPct', headerName: 'YES %', type: 'number', flex: 0.6, minWidth: 60, description: 'YES out of the enquiries that got a YES or NO',
    valueGetter: (_v, r) => (r.yes + r.no ? pct(r.yes, r.yes + r.no) : null), valueFormatter: (v: number | null) => (v === null ? '–' : `${v}%`),
  },
  { field: 'yesQty', headerName: 'YES qty', type: 'number', flex: 1, minWidth: 100, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
  {
    field: 'billedAmt', headerName: 'Billed amount', type: 'number', flex: 1.1, minWidth: 112,
    description: 'Sale data: what the parties of these YES enquiries were billed in the months picked (each party once)',
    valueFormatter: (v: number) => (v ? fmtINR(v) : '–'),
    renderCell: (p) => (p.row.billedAmt ? fmtINR(p.row.billedAmt)
      : noSale ? <Box component="span" sx={{ color: 'text.secondary', fontSize: 12 }}>Sale to {noSale}</Box> : '–'),
  },
];

type Source = 'all' | 'indent' | 'factory';
const SOURCE_NAME: Record<Source, string> = { all: 'Surat Indent + Factory', indent: 'Surat Indent', factory: 'Factory' };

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
function EnquirySection({ companyId, codes, inMonths, when, palette, trendMonths, source, by, version, billed, noSale }: {
  companyId: string; codes: Set<string>; inMonths: (mk: number) => boolean; billed: (code: string) => number; noSale: string; when: string; palette: string[]; trendMonths: number[]; source: Source; by: EnquiryBy;
  version: unknown; // changes when the page data is reloaded: read again (the refresh button clears the cache)
}) {
  const [list, setList] = useState<IndentRow[] | null>(null);
  const [err, setErr] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    setList(null);
    setErr('');
    setWarnings([]);
    fetchAllEnquiries(companyId).then((x) => { if (live) { setList(x.enquiries); setWarnings(x.warnings); } }, (e: Error) => live && setErr(e.message));
    return () => { live = false; };
  }, [companyId, version]);

  const [tab, setTab] = useState(0);
  const [showLists, setShowLists] = useState(false);
  const mine = useMemo(() => (list ?? []).filter((e) => codes.has(e.code) && (source === 'all' || (e.source ?? 'indent') === source)), [list, codes, source]);
  const s = useMemo(() => (list ? enquiryStats(mine, inMonths, by, billed) : null), [list, mine, inMonths, by, billed]);
  const trend = useMemo(() => enquiryTrend(mine, trendMonths), [mine, trendMonths]);
  const a = useMemo(() => {
    const today = new Date();
    const picked = mine.filter((e) => { const mk = enquiryMonth(e.date); return mk !== null && inMonths(mk); })
      .map((e) => ({ ...e, id: `${e.source ?? 'indent'}:${e.eq}`, when: sheetDate(e.date) }));
    const pending = picked.filter((e) => !e.status).map((e) => ({ ...e, waiting: e.when ? Math.max(0, Math.floor((today.getTime() - e.when.getTime()) / 86_400_000)) : 0 }))
      .sort((x, y) => y.waiting - x.waiting);
    const no = picked.filter((e) => e.status === 'NO');
    return { pending, no, parties: partyConversion(mine, inMonths) };
  }, [mine, inMonths]);
  const sourceName = SOURCE_NAME[source];
  const decided = s ? s.yes + s.no : 0;

  return (
    <>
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
            <KpiTile color="secondary" icon={<ScaleOutlined />} label="YES quantity" value={fmtMT(s.yesQty)} sub={`${fmtKg(s.yesQty)} on ${s.yes} orders · ${noSale ? `billed: sale data only up to ${noSale}` : `${fmtINRShort(s.billedAmt)} billed`}`} />
          </Grid>
          <Grid size={12}>
            <MonthTrendChart title="Enquiries by month" what="enquiries" trend={trend} note={sourceName} />
          </Grid>
          <Grid size={{ xs: 12, md: 7 }}>
            <Card sx={{ height: '100%' }}>
              <Box sx={{ height: Math.max(260, s.people.length * (by === 'both' ? 36 : 64) + 110) }}>
                <DataGrid rows={s.people} columns={enqCols(by, noSale)} getRowHeight={() => 'auto'} density="compact" disableRowSelectionOnClick hideFooter showToolbar
                  sx={{ ...readOnlyGridSx, '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' } }}
                  slotProps={{ toolbar: { csvOptions: { fileName: `enquiries-${by}-${when}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: `No enquiry filed in ${when}.` }} />
              </Box>
            </Card>
          </Grid>
          <Grid size={{ xs: 12, md: 5 }}>
            <TopQtyChart title="YES quantity by party (MT)" when={when} items={s.parties} palette={palette} empty={`No YES order in ${when}.`} />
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
  const { model, data, filteredRows, dndRows, refMonth, salesCors, companyId } = useData();
  // start reading both enquiry sheets and the NBD leads at once, so switching the view is instant
  useEffect(() => { fetchAllEnquiries(companyId).catch(() => {}); fetchLeads(companyId).catch(() => {}); }, [companyId, data]);
  const t = useTheme();
  const viz = t.palette.mode === 'dark' ? VIZ.dark : VIZ.light;
  // the view lives in the address (#/team?view=nbd) so a link opens it
  const [params, setParams] = useSearchParams();
  const view: View = VIEWS.some((v) => v.id === params.get('view')) ? (params.get('view') as View) : 'calls';
  const setView = (v: View) => setParams(v === 'calls' ? {} : { view: v }, { replace: true });
  const [crrTab, setCrrTab] = useState(0);
  const [source, setSource] = useState<Source>('all');
  // the Factory FMS belongs to SJAE: Bright Paper has only Surat Indent
  const hasFactory = companyId === 'sjae';
  const src: Source = hasFactory ? source : 'indent';
  const [by, setBy] = useState<EnquiryBy>('doer');
  // the lost / stopped lists start folded away
  const [showLists, setShowLists] = useState(false);
  // a tile opens its list and brings it into view, just under the frozen header; clicked again, it hides
  const listRef = useRef<HTMLDivElement>(null);
  const stickyRef = useRef<HTMLDivElement>(null);
  const chartsRef = useRef<HTMLDivElement>(null);
  const openList = (i: number) => {
    // a second click on the same tile folds it away again
    if (showLists && crrTab === i) { setShowLists(false); return; }
    setCrrTab(i); setShowLists(true);
    requestAnimationFrame(() => {
      const el = (i === 2 && chartsRef.current) || listRef.current;
      if (!el) return;
      const sticky = stickyRef.current;
      const covered = sticky && getComputedStyle(sticky).position === 'sticky' ? sticky.getBoundingClientRect().bottom : 64;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - covered - 8, behavior: 'smooth' });
    });
  };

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
  // sale data: a party's billed amount in the months picked (Billed amount on the enquiry table)
  const billedAmt = useMemo(() => (code: string) => {
    let a = 0;
    for (const [k, v] of model?.partyMonthly.get(code) ?? []) if (picked.has(k)) a += v.amount || 0;
    return a;
  }, [model, picked]);
  // Do Not Deal parties are left out of everything above; this is where their bills show
  const dnd = useMemo(() => (model ? dndOrders(dndRows, model.partyMonthly, model.lyFyStart, model.cyFyStart, refMonth, inMonths,
    (r) => (r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : '')) : null), [model, dndRows, refMonth, inMonths]);
  const billed = useMemo(() => (d ? d.nbdAll.filter((n) => picked.has(n.firstMonth)) : []), [d, picked]);

  if (!model || !d) return null;
  const codes = new Set(filteredRows.map((r) => r.code));
  const callers = d.people.filter((p) => p.calls > 0);

  return (
    <Box>
      {/* frozen on desktop: title, view / months, filters (and the CRR switches) stay while the rest scrolls */}
      <Box ref={stickyRef} sx={{
        position: { md: 'sticky' }, top: { md: 64 }, zIndex: 3, bgcolor: 'background.default',
        mx: { md: -3 }, px: { md: 3 }, mt: { md: -3 }, pt: { md: 3 }, mb: 2,
        borderBottom: { md: 1 }, borderColor: { md: 'divider' },
      }}>
        <PageHeader
          title="Team Dashboard"
          subtitle={view === 'calls'
            ? <>Calls and follow ups for <b>{mkLabel(refMonth)}</b> · {filteredRows.length} approved parties</>
            : view === 'crr'
              ? <>Existing parties: enquiries to orders ({hasFactory ? 'Surat Indent + Factory' : 'Surat Indent'}) and retention · <b>{when}</b></>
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
        {view === 'crr' && (
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', pb: 1.5 }}>
            <Box>
              <Typography variant="h6">CRR ({SOURCE_NAME[src]})</Typography>
              <Typography variant="caption" color="text.secondary">Order Status YES / NO of the enquiries filed in {when}</Typography>
            </Box>
            <Stack direction="row" spacing={1} useFlexGap sx={{ flexWrap: 'wrap' }}>
              {hasFactory && (
                <ToggleButtonGroup size="small" exclusive value={source} onChange={(_, v) => v && setSource(v)}>
                  <ToggleButton value="all">All</ToggleButton>
                  <ToggleButton value="indent">Surat Indent</ToggleButton>
                  <ToggleButton value="factory">Factory</ToggleButton>
                </ToggleButtonGroup>
              )}
              <ToggleButtonGroup size="small" exclusive value={by} onChange={(_, v) => v && setBy(v)}>
                <ToggleButton value="doer">By Doer</ToggleButton>
                <ToggleButton value="salesPerson">By Sales Person</ToggleButton>
                <ToggleButton value="both">Both</ToggleButton>
              </ToggleButtonGroup>
            </Stack>
          </Stack>
        )}
      </Box>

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
          <EnquirySection companyId={companyId} codes={codes} inMonths={inMonths} billed={billedAmt} noSale={months.every((m) => m > model.maxMonth) ? mkLabel(model.maxMonth) : ''} when={when} palette={viz.series} trendMonths={fy} source={src} by={by} version={data} />
          <Grid size={{ xs: 12, md: 4 }}>
            <KpiTile color="warning" icon={<LoyaltyOutlined />} label={`Customer retention · Apr–${mkLabel(refMonth)}`} value={d.crr.base ? `${pct(d.crr.retained, d.crr.base)}%` : '–'}
              sub={`${d.crr.retained} of ${d.crr.base} last-FY parties bought again · ${d.crr.lost.length} lost (${fmtMT(d.crr.lost.reduce((a, l) => a + l.lyQty, 0))} last FY)`} onClick={() => openList(0)} hint="Show or hide the lost parties" />
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <KpiTile color="error" icon={<PersonOffOutlined />} label="Stopped 3 months" value={String(d.stopped.length)}
              sub={`last order 4 months back · ${d.stopped.filter((r) => r.callsThisMonth > 0).length} called this month`} onClick={() => openList(1)} hint="Show or hide the parties" />
          </Grid>
          {dnd && (
            <Grid size={{ xs: 12, md: 4 }}>
              <KpiTile color="secondary" icon={<BlockOutlined />} label="Do Not Deal · still billed" value={String(dnd.cyParties)}
                sub={`of ${dnd.total} Do Not Deal parties, this FY · ${fmtMT(dnd.cyQty)} · ${dnd.recent} billed in ${mkLabel(refMonth - 1)}–${mkLabel(refMonth)}`}
                onClick={() => openList(2)} hint="Show or hide the Do Not Deal charts and list" />
            </Grid>
          )}
          {/* the Do Not Deal charts show only with the Do Not Deal list open (tile or tab) */}
          {dnd && dnd.cyParties > 0 && showLists && crrTab === 2 && (<>
            <Grid ref={chartsRef} size={{ xs: 12, md: 6 }}>
              <ChartCard title="Do Not Deal · bills by month (MT)" subtitle={`This FY · ${fmtMT(dnd.cyQty)} · ${fmtINR(dnd.cyAmt)}`} height={260}>
                <BarChart
                  xAxis={[{ scaleType: 'band', data: dnd.byMonth.map((m) => mkLabel(m.mk)), categoryGapRatio: 0.3, disableTicks: true }]}
                  yAxis={[{ position: 'none', min: 0, max: Math.max(1, ...dnd.byMonth.map((m) => m.qty)) * 1.2 }]}
                  series={[{
                    data: dnd.byMonth.map((m) => m.qty), label: 'Billed', color: viz.series[0],
                    valueFormatter: (v, { dataIndex }) => `${fmtKg(v ?? 0)} · ${dnd.byMonth[dataIndex].parties} parties`,
                    barLabel: (item) => (item.value ? (item.value / 1000).toFixed(item.value >= 10000 ? 0 : 1) : null), barLabelPlacement: 'outside',
                  }]}
                  hideLegend borderRadius={4} margin={{ left: 8, right: 8, top: 8, bottom: 0 }}
                  sx={{ '& text[class*="MuiBarLabel"]': { fontSize: 11, fill: (th) => th.palette.text.secondary } }}
                />
              </ChartCard>
            </Grid>
            <Grid size={{ xs: 12, md: 6 }}>
              <TopQtyChart title="Do Not Deal · by party (MT)" when="This FY" label="Billed" palette={viz.series} empty="No bill this FY."
                items={dnd.parties.filter((p) => p.cyQty > 0).map((p) => [p.name, p.cyQty])} />
            </Grid>
          </>)}
          <Grid size={12}>
            <Box ref={listRef} />
            <FoldCard open={showLists} onOpen={setShowLists} tab={crrTab} onTab={setCrrTab} height={480} tabs={[
              <Box component="span">Lost parties <Chip size="small" label={d.crr.lost.length} sx={{ ml: 0.5 }} /></Box>,
              <Box component="span">Stopped 3 months <Chip size="small" label={d.stopped.length} sx={{ ml: 0.5 }} /></Box>,
              <Box component="span">Do Not Deal · billed <Chip size="small" label={dnd?.parties.length ?? 0} sx={{ ml: 0.5 }} /></Box>,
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
              {crrTab === 2 && dnd && (
                <DataGrid rows={dnd.parties} columns={dndCols(when, refMonth)} density="compact" disableRowSelectionOnClick showToolbar sx={readOnlyGridSx}
                  slotProps={{ toolbar: { csvOptions: { fileName: `do-not-deal-billed-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
                  localeText={{ noRowsLabel: 'No Do Not Deal party got a bill last FY or this FY.' }} />
              )}
            </FoldCard>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Enquiries: Surat Indent{hasFactory ? ' and the Factory FMS (SJAE only)' : ''}, by enquiry date, for the months picked. Customer retention: of the parties that bought last financial year,
              how many bought again this year up to {mkLabel(refMonth)}. Stopped 3 months: last order 4 months back, nothing since (same as the NBD of CRR page).
              Do Not Deal parties are left out of retention and every other count; the Do Not Deal tile and list show the ones that still got bills (last FY or this FY).
            </Typography>
          </Grid>
        </>)}

        {view === 'nbd' && <NbdSection companyId={companyId} inMonths={inMonths} when={when} palette={viz.series} billed={billed} trendMonths={fy} version={data} />}
      </Grid>
    </Box>
  );
}
