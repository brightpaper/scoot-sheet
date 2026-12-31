import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { alpha, useTheme } from '@mui/material/styles';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import { DataGrid, type GridColDef, type GridColumnGroupingModel } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import LogCallDialog from '../components/LogCallDialog';
import PageHeader from '../components/PageHeader';
import PartyCard from '../components/PartyCard';
import KindCards from '../components/KindCards';
import PartyStatusSelect from '../components/PartyStatusSelect';
import { useData } from '../data/DataContext';
import { STATUS_GROUPS, callerOf, type ScootRow, type StatusGroup } from '../lib/analytics';
import type { StatusKind } from '../lib/status';
import type { PartyStatus } from '../lib/analytics';
import type { Theme } from '@mui/material/styles';
import { fmtDate, fmtINR, fmtKg, mkLabel } from '../lib/format';

// the old sheet shows 0 KG / ₹0 rather than a dash
const kg = (v: number) => fmtKg(v || 0);
const inr = (v: number) => fmtINR(v || 0);
const PAGE = 30;

const kindColor = (t: Theme, k: StatusKind) => ({
  red: t.palette.error.main, amber: t.palette.warning.main,
  dormant: t.palette.grey[500], green: t.palette.success.main,
}[k]);

/** Old-sheet status pill: tinted fill, coloured dot, uppercase label. */
function StatusPill({ status }: { status: PartyStatus }) {
  const t = useTheme();
  const c = kindColor(t, status.kind);
  return (
    <Box sx={{
      display: 'inline-flex', alignItems: 'center', gap: 0.75, px: 1.25, py: 0.4, borderRadius: 99,
      bgcolor: alpha(c, t.palette.mode === 'dark' ? 0.22 : 0.14),
      fontSize: 11, fontWeight: 700, letterSpacing: 0.4, textTransform: 'uppercase', whiteSpace: 'nowrap',
    }}>
      <Box sx={{ width: 7, height: 7, borderRadius: '50%', bgcolor: c }} />
      <Box component="span" sx={{ color: t.palette.mode === 'dark' ? c : `color-mix(in srgb, ${c} 70%, black)` }}>{status.label}</Box>
    </Box>
  );
}

export default function ScootSheet() {
  const { model, data, filteredRows: dealRows, dndRows, inactiveRows, refMonth, companyId } = useData();
  const owner = !!data?.user.owner;
  // the Sales Co-ordinator logs calls; a Marketing Executive whose party has one only looks
  const canCall = (r: ScootRow) => owner || (!!data && !!callerOf(data.user, r));
  const t = useTheme();
  const phone = !useMediaQuery(t.breakpoints.up('md'));
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [callFor, setCallFor] = useState<ScootRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  // ?status=<group> comes from the Dashboard "Party status" chart; ?kind=<kind> from the cards
  const group = (params.get('status') || '') as StatusGroup | '';
  const KINDS: StatusKind[] = ['red', 'amber', 'dormant', 'green'];
  // NEW (switched off): const KINDS: StatusKind[] = ['red', 'amber', 'fresh', 'dormant', 'green'];
  const kind = (KINDS as string[]).includes(params.get('kind') || '') ? (params.get('kind') as StatusKind) : '';
  // ?list=dnd: the Company Master "Do Not Deal" parties instead of the ones we deal with
  // ?list=inactive: the approved parties the CRM marked Non Active
  const dnd = params.get('list') === 'dnd';
  const inactive = params.get('list') === 'inactive';
  const filteredRows = dnd ? dndRows : inactive ? inactiveRows : dealRows;

  const rows = useMemo(
    () => filteredRows.filter((r) => (!kind || r.status.kind === kind) && (!group || r.status.group === group)),
    [filteredRows, kind, group],
  );
  const counts = useMemo(() => {
    const c: Partial<Record<StatusKind, number>> = {};
    // the cards always count the parties we deal with, also while Do not deal is open
    for (const r of dealRows) c[r.status.kind] = (c[r.status.kind] ?? 0) + 1;
    return c;
  }, [dealRows]);

  const setParam = (k: string, v: string) => {
    if (v) params.set(k, v);
    else params.delete(k);
    setParams(params, { replace: true });
    setShown(PAGE);
  };
  const setKind = (k: StatusKind | '') => { params.delete('status'); params.delete('list'); setParam('kind', k); };
  const setSection = (v: 'active' | 'inactive') => setParam('list', v === 'inactive' ? 'inactive' : '');
  const toggleDnd = () => { params.delete('status'); params.delete('kind'); setParam('list', dnd ? '' : 'dnd'); };
  const groupLabel = STATUS_GROUPS.find((g) => g.key === group)?.label;

  const open = (code: string) => navigate(`/party/${encodeURIComponent(code)}${group ? `?status=${group}` : ''}`);

  const columns = useMemo<GridColDef<ScootRow>[]>(() => {
    const m = [refMonth - 3, refMonth - 2, refMonth - 1];
    return [
      {
        field: 'name', headerName: 'Party Name', flex: 1, minWidth: 220,
        renderCell: (p) => (
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0, py: 0.5 }}>
            <Box sx={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, bgcolor: kindColor(t, p.row.status.kind) }} />
            <Typography variant="body2" sx={{ fontWeight: 700, color: 'primary.main', textTransform: 'uppercase', whiteSpace: 'normal', lineHeight: 1.25 }}>
              {p.row.name}
            </Typography>
          </Box>
        ),
      },
      { field: 'lyQty', headerName: `${mkLabel(refMonth - 12)} Qty`, type: 'number', width: 105, cellClassName: 'ly', valueGetter: (_v, r) => r.lyMonth.qty, valueFormatter: kg },
      { field: 'lyAmt', headerName: `${mkLabel(refMonth - 12)} Amt`, type: 'number', width: 115, cellClassName: 'ly', valueGetter: (_v, r) => r.lyMonth.amount, valueFormatter: inr },
      ...m.flatMap((k, i): GridColDef<ScootRow>[] => [
        { field: `m${i}Qty`, headerName: `${mkLabel(k).slice(0, 3)} Qty`, type: 'number', width: 96, valueGetter: (_v, r) => r.last3[i].qty, valueFormatter: kg },
        { field: `m${i}Amt`, headerName: `${mkLabel(k).slice(0, 3)} Amt`, type: 'number', width: 108, valueGetter: (_v, r) => r.last3[i].amount, valueFormatter: inr },
      ]),
      { field: 'avg3Qty', headerName: 'Avg 3M Qty', type: 'number', width: 120, valueFormatter: kg },
      {
        field: 'status', headerName: 'Status', width: 215, headerAlign: 'center', align: 'center',
        valueGetter: (_v, r) => r.status.rank * 1e9 - r.gapKg,
        // Do not deal list: owners change the sheet Status right here
        renderCell: (p) => ((dnd || inactive) && owner ? <PartyStatusSelect row={p.row} onDone={setToast} /> : <StatusPill status={p.row.status} />),
      },
      {
        field: 'gapKg', headerName: 'Monthly Gap', type: 'number', width: 115,
        renderCell: (p) => p.row.gapKg > 0 ? <Typography variant="body2" sx={{ fontWeight: 700, color: 'error.main' }}>{fmtKg(p.row.gapKg)}</Typography> : '',
      },
      // no Call column in the Do not deal list: those parties are not called
      ...(dnd ? [] : [{
        field: 'actions', headerName: 'Call', width: 60, align: 'center', headerAlign: 'center', sortable: false, filterable: false, disableExport: true,
        renderCell: (p) => canCall(p.row) && (
          <Tooltip title="Log call">
            <IconButton size="small" aria-label="Log call" color="primary" onClick={(e) => { e.stopPropagation(); setCallFor(p.row); }}>
              <AddIcCallOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
      } satisfies GridColDef<ScootRow>]),
      { field: 'coordinator', headerName: 'Marketing Executive', width: 150 },
      { field: 'salesCor', headerName: 'Sales Co-ordinator', width: 150 },
      {
        // % change vs the same month last year; meaningless when last year was zero, so blank there
        field: 'dropPct', headerName: 'Change vs LY', type: 'number', width: 120,
        valueGetter: (_v, r) => (r.lyMonth.qty > 0 ? r.dropPct : null),
        renderCell: (p) => {
          const v = p.value as number | null;
          if (v === null || v === undefined) return '–';
          return (
            <Typography variant="body2" component="span" color={v < 0 ? 'error' : v > 0 ? 'success.main' : 'text.primary'}>
              {v > 0 ? '+' : ''}{v}%
            </Typography>
          );
        },
      },
      {
        field: 'missed', headerName: 'Missed Items', width: 125,
        valueGetter: (_v, r) => r.missedItems.length,
        renderCell: (p) => p.row.missedItems.length ? (
          <Tooltip title={<Box sx={{ whiteSpace: 'pre-line' }}>{p.row.missedItems.join('\n')}</Box>}>
            <Chip size="small" label={`${p.row.missedItems.length} item${p.row.missedItems.length > 1 ? 's' : ''}`} variant="outlined" />
          </Tooltip>
        ) : '–',
      },
      { field: 'missedList', headerName: 'Missed Item Names', width: 260, valueGetter: (_v, r) => r.missedItems.join(', ') },
      { field: 'lyItemsList', headerName: 'Last Year Items', width: 260, valueGetter: (_v, r) => r.lyItems.join(', ') },
      { field: 'cyItemsList', headerName: 'Current Year Items', width: 260, valueGetter: (_v, r) => r.cyItems.join(', ') },
      { field: 'callsThisMonth', headerName: `${mkLabel(refMonth)} Calls`, type: 'number', width: 110 },
      {
        field: 'lastCall', headerName: 'Last Call', width: 200,
        valueGetter: (_v, r) => (r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : ''),
      },
      { field: 'lastOrderDate', headerName: 'Last Order', width: 110, type: 'date', valueFormatter: (v: Date | null) => fmtDate(v) },
      { field: 'cyFytdQty', headerName: 'FYTD Qty', type: 'number', width: 120, valueFormatter: kg },
      { field: 'cyFytdAmt', headerName: 'FYTD Amt', type: 'number', width: 135, valueFormatter: inr },
      { field: 'code', headerName: 'Code', width: 90 },
      { field: 'mobile', headerName: 'Mobile', width: 120 },
      { field: 'gst', headerName: 'GST No', width: 165 },
    ];
  }, [refMonth, t, dnd, inactive, owner]);

  const groups = useMemo<GridColumnGroupingModel>(() => [
    { groupId: 'lyGroup', headerName: 'Last Year Current Month', headerClassName: 'grp', headerAlign: 'center', children: [{ field: 'lyQty' }, { field: 'lyAmt' }] },
    {
      groupId: 'cyGroup', headerName: 'Current Year Last 3 Month Sale', headerClassName: 'grp', headerAlign: 'center',
      children: [0, 1, 2].flatMap((i) => [{ field: `m${i}Qty` }, { field: `m${i}Amt` }]),
    },
  ], []);

  if (!model) return null;

  return (
    <Box>
      <PageHeader
        title="Scoot Sheet"
        subtitle={<>{mkLabel(refMonth - 12)} last year vs {mkLabel(refMonth - 3)} – {mkLabel(refMonth - 1)} · {rows.length} parties</>}
      />
      <DataWarning />
      <KindCards
        counts={counts} total={dealRows.length + inactiveRows.length} value={kind} onChange={setKind}
        dnd={{ count: dndRows.length, on: dnd, onToggle: toggleDnd }}
      />
      {dnd && (
        <Alert severity="warning" icon={<BlockOutlined />} sx={{ mb: 1.5 }} action={<Button color="inherit" size="small" onClick={toggleDnd}>Show approved parties</Button>}>
          <b>Do not deal</b> — {companyId === 'sjae' ? 'SJAE' : 'Bright Paper'} parties from the &quot;Do Not Deal&quot; tab, plus any whose Status is &quot;Do Not Deal&quot; in the Company Master. They are left out of every other list and total. To bring one back, change its Status to Active or Dormant here (or in the sheet).
        </Alert>
      )}
      {groupLabel && (
        <Chip color="primary" variant="outlined" label={`Showing: ${groupLabel}`} onDelete={() => setParam('status', '')} sx={{ mb: 1.5 }} />
      )}
      {!dnd && (
        <ToggleButtonGroup
          exclusive size="small" color="primary" value={inactive ? 'inactive' : 'active'}
          onChange={(_e, v) => v && setSection(v)} sx={{ mb: 1.5 }}
        >
          <ToggleButton value="active" sx={{ px: 2, fontWeight: 700 }}>Active · {dealRows.length}</ToggleButton>
          <ToggleButton value="inactive" sx={{ px: 2, fontWeight: 700 }}>Non active · {inactiveRows.length}</ToggleButton>
        </ToggleButtonGroup>
      )}
      <FilterBar />

      {phone ? (
        <Stack spacing={1.5}>
          {rows.slice(0, shown).map((r) => (
            <PartyCard key={r.code} row={r} refMonth={refMonth} onOpen={() => open(r.code)} onCall={!dnd && canCall(r) ? () => setCallFor(r) : undefined} />
          ))}
          {!rows.length && <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>No parties match.</Typography>}
          {shown < rows.length && (
            <Button variant="outlined" onClick={() => setShown((n) => n + PAGE)} sx={{ alignSelf: 'center' }}>
              Show more ({rows.length - shown} left)
            </Button>
          )}
        </Stack>
      ) : (
        <Card variant="outlined" sx={{ borderRadius: 2, overflow: 'hidden' }}>
          <Box sx={{ height: 'calc(100vh - 290px)', minHeight: 460 }}>
            <DataGrid
              rows={rows}
              columns={columns}
              columnGroupingModel={groups}
              getRowHeight={() => 'auto'}
              columnHeaderHeight={40}
              columnGroupHeaderHeight={36}
              getRowClassName={(p) => (p.indexRelativeToCurrentPage % 2 ? 'odd' : '')}
              disableRowSelectionOnClick
              onRowClick={(p) => open(String(p.id))}
              initialState={{
                columns: {
                  columnVisibilityModel: {
                    // keep the first view short; everything else is one click away under "Columns"
                    // same first view as the old Apps Script list: LY month, 3 months, status, gap
                    coordinator: false, salesCor: false, avg3Qty: false, dropPct: false, missed: false, lastCall: false,
                    missedList: false, lyItemsList: false, cyItemsList: false, callsThisMonth: false,
                    cyFytdQty: false, cyFytdAmt: false, code: false, mobile: false, gst: false, lastOrderDate: false,
                  },
                },
              }}
              slotProps={{ toolbar: { printOptions: { disableToolbarButton: false }, csvOptions: { fileName: `scoot-sheet-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
              sx={(t) => {
                const dark = t.palette.mode === 'dark';
                return {
                  '& .MuiDataGrid-row': { cursor: 'pointer' },
                  '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center', minHeight: 42, py: 0.5, px: 1 },
                  '& .MuiDataGrid-cell--textRight': { justifyContent: 'flex-end', fontWeight: 600, fontSize: 13 },
                  '& .MuiDataGrid-columnHeader': { px: 1 },
                  '& .MuiDataGrid-cell--textCenter': { justifyContent: 'center' },
                  // the old sheet: blue group band, golden column headers, cream last-year cells, striped rows
                  '& .grp': { bgcolor: '#3c78d8', color: '#fff' },
                  '& .grp .MuiDataGrid-columnHeaderTitle': { fontWeight: 700 },
                  '& .MuiDataGrid-columnHeader:not(.MuiDataGrid-columnHeader--filledGroup):not(.MuiDataGrid-columnHeader--emptyGroup):not(.grp)': {
                    bgcolor: dark ? '#7a5c00' : '#bf9000', color: dark ? '#fff' : '#1f1a00',
                  },
                  '& .MuiDataGrid-columnHeaderTitle': { fontWeight: 700 },
                  '& .ly': { bgcolor: dark ? alpha('#bf9000', 0.12) : '#fdf8ec' },
                  '& .odd': { bgcolor: dark ? alpha('#fff', 0.03) : '#f6f8fc' },
                  '& .MuiDataGrid-cell:focus, & .MuiDataGrid-columnHeader:focus': { outline: 'none' },
                };
              }}
            />
          </Box>
        </Card>
      )}
      <LogCallDialog party={callFor} open={!!callFor} onClose={() => setCallFor(null)} onSaved={setToast} />
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
