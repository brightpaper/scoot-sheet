import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { alpha, useTheme } from '@mui/material/styles';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import { DataGrid, type GridColDef, type GridColumnGroupingModel } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import LogCallDialog from '../components/LogCallDialog';
import PageHeader from '../components/PageHeader';
import PartyCard from '../components/PartyCard';
import KindCards from '../components/KindCards';
import StatusChip from '../components/StatusChip';
import { useData } from '../data/DataContext';
import { STATUS_GROUPS, type ScootRow, type StatusGroup } from '../lib/analytics';
import type { StatusKind } from '../lib/status';
import { fmtDate, fmtINR, fmtKg, mkLabel } from '../lib/format';

const kg = (v: number) => (v ? fmtKg(v) : '–');
const inr = (v: number) => (v ? fmtINR(v) : '–');
const PAGE = 30;

/** KG on top, ₹ underneath; a dash when nothing was billed. */
function QtyAmt({ qty, amt }: { qty: number; amt: number }) {
  if (!qty && !amt) return <Typography variant="body2" color="text.disabled">–</Typography>;
  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', justifyContent: 'center', height: '100%', lineHeight: 1.25 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>{kg(qty)}</Typography>
      <Typography variant="caption" color="text.secondary">{inr(amt)}</Typography>
    </Box>
  );
}

export default function ScootSheet() {
  const { model, filteredRows, refMonth } = useData();
  const t = useTheme();
  const phone = !useMediaQuery(t.breakpoints.up('md'));
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [callFor, setCallFor] = useState<ScootRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  // ?status=<group> comes from the Dashboard "Party status" chart; ?kind=<kind> from the cards
  const group = (params.get('status') || '') as StatusGroup | '';
  const KINDS: StatusKind[] = ['red', 'amber', 'fresh', 'dormant', 'green'];
  const kind = (KINDS as string[]).includes(params.get('kind') || '') ? (params.get('kind') as StatusKind) : '';

  const rows = useMemo(
    () => filteredRows.filter((r) => (!kind || r.status.kind === kind) && (!group || r.status.group === group)),
    [filteredRows, kind, group],
  );
  const counts = useMemo(() => {
    const c: Partial<Record<StatusKind, number>> = {};
    for (const r of filteredRows) c[r.status.kind] = (c[r.status.kind] ?? 0) + 1;
    return c;
  }, [filteredRows]);

  const setParam = (k: string, v: string) => {
    if (v) params.set(k, v);
    else params.delete(k);
    setParams(params, { replace: true });
    setShown(PAGE);
  };
  const setKind = (k: StatusKind | '') => { params.delete('status'); setParam('kind', k); };
  const groupLabel = STATUS_GROUPS.find((g) => g.key === group)?.label;

  const open = (code: string) => navigate(`/party/${encodeURIComponent(code)}${group ? `?status=${group}` : ''}`);

  const columns = useMemo<GridColDef<ScootRow>[]>(() => {
    const m = [refMonth - 3, refMonth - 2, refMonth - 1];
    return [
      {
        field: 'actions', headerName: '', width: 52, sortable: false, filterable: false, disableExport: true,
        renderCell: (p) => (
          <Tooltip title="Log call">
            <IconButton size="small" aria-label="Log call" color="primary" onClick={(e) => { e.stopPropagation(); setCallFor(p.row); }}>
              <AddIcCallOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
      },
      {
        field: 'name', headerName: 'Party', flex: 1, minWidth: 260,
        renderCell: (p) => (
          <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', lineHeight: 1.3, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>{p.row.name}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {[p.row.code, p.row.owner, p.row.city].filter(Boolean).join(' · ')}
            </Typography>
          </Box>
        ),
      },
      // one cell per month: KG on top, ₹ under it (sorts by KG); the Amt-only columns stay under "Columns" for export
      {
        field: 'lyQty', headerName: mkLabel(refMonth - 12), type: 'number', width: 130, cellClassName: 'ly',
        valueGetter: (_v, r) => r.lyMonth.qty, renderCell: (p) => <QtyAmt qty={p.row.lyMonth.qty} amt={p.row.lyMonth.amount} />,
      },
      ...m.map((k, i): GridColDef<ScootRow> => ({
        field: `m${i}Qty`, headerName: mkLabel(k), type: 'number', width: 125,
        valueGetter: (_v, r) => r.last3[i].qty, renderCell: (p) => <QtyAmt qty={p.row.last3[i].qty} amt={p.row.last3[i].amount} />,
      })),
      { field: 'lyAmt', headerName: `${mkLabel(refMonth - 12)} Amt`, type: 'number', width: 120, valueGetter: (_v, r) => r.lyMonth.amount, valueFormatter: inr },
      ...m.map((k, i): GridColDef<ScootRow> => ({
        field: `m${i}Amt`, headerName: `${mkLabel(k)} Amt`, type: 'number', width: 115, valueGetter: (_v, r) => r.last3[i].amount, valueFormatter: inr,
      })),
      { field: 'avg3Qty', headerName: 'Avg 3M Qty', type: 'number', width: 120, valueFormatter: kg },
      {
        field: 'status', headerName: 'Status', width: 210,
        valueGetter: (_v, r) => r.status.rank * 1e9 - r.gapKg,
        renderCell: (p) => <StatusChip status={p.row.status} />,
      },
      {
        field: 'gapKg', headerName: 'Monthly Gap', type: 'number', width: 130,
        renderCell: (p) => <Typography variant="body2" sx={{ fontWeight: 600, color: p.row.gapKg > 0 ? 'error.main' : 'text.secondary' }}>{kg(p.row.gapKg)}</Typography>,
      },
      { field: 'coordinator', headerName: 'Marketing Executive', width: 150 },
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
  }, [refMonth]);

  const groups = useMemo<GridColumnGroupingModel>(() => [
    { groupId: 'lyGroup', headerName: 'Last year', headerClassName: 'grp grp-ly', headerAlign: 'center', children: [{ field: 'lyQty' }] },
    {
      groupId: 'cyGroup', headerName: 'Last 3 months', headerClassName: 'grp', headerAlign: 'center',
      children: [0, 1, 2].map((i) => ({ field: `m${i}Qty` })),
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
      <KindCards counts={counts} total={filteredRows.length} value={kind} onChange={setKind} />
      {groupLabel && (
        <Chip color="primary" variant="outlined" label={`Showing: ${groupLabel}`} onDelete={() => setParam('status', '')} sx={{ mb: 1.5 }} />
      )}
      <FilterBar />

      {phone ? (
        <Stack spacing={1.5}>
          {rows.slice(0, shown).map((r) => (
            <PartyCard key={r.code} row={r} refMonth={refMonth} onOpen={() => open(r.code)} onCall={() => setCallFor(r)} />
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
          <Box sx={{ height: 'calc(100vh - 300px)', minHeight: 460 }}>
            <DataGrid
              rows={rows}
              columns={columns}
              columnGroupingModel={groups}
              rowHeight={56}
              columnHeaderHeight={44}
              columnGroupHeaderHeight={32}
              showToolbar
              disableRowSelectionOnClick
              onRowClick={(p) => open(String(p.id))}
              initialState={{
                columns: {
                  columnVisibilityModel: {
                    // keep the first view short; everything else is one click away under "Columns"
                    // same first view as the old Apps Script list: LY month, 3 months, status, gap
                    lyAmt: false, m0Amt: false, m1Amt: false, m2Amt: false,
                    coordinator: false, avg3Qty: false, dropPct: false, missed: false, lastCall: false,
                    missedList: false, lyItemsList: false, cyItemsList: false, callsThisMonth: false,
                    cyFytdQty: false, cyFytdAmt: false, code: false, mobile: false, gst: false, lastOrderDate: false,
                  },
                },
              }}
              slotProps={{ toolbar: { printOptions: { disableToolbarButton: false }, csvOptions: { fileName: `scoot-sheet-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
              sx={(t) => ({
                border: 0,
                '& .MuiDataGrid-row': { cursor: 'pointer' },
                '& .MuiDataGrid-cell': { display: 'flex', alignItems: 'center' },
                '& .MuiDataGrid-cell--textRight': { justifyContent: 'flex-end' },
                // calm headers: one soft band, small uppercase labels
                '& .MuiDataGrid-columnHeaders, & .MuiDataGrid-columnHeader, & .MuiDataGrid-filler': {
                  bgcolor: t.palette.mode === 'dark' ? alpha('#fff', 0.04) : t.palette.grey[50],
                },
                '& .MuiDataGrid-columnHeaderTitle': {
                  fontWeight: 600, fontSize: 12, letterSpacing: 0.4, textTransform: 'uppercase', color: t.palette.text.secondary,
                },
                '& .grp .MuiDataGrid-columnHeaderTitle': { color: t.palette.primary.main, fontWeight: 700 },
                '& .grp': { borderBottom: `2px solid ${t.palette.primary.main}` },
                '& .grp-ly': { borderBottomColor: t.palette.warning.main },
                '& .grp-ly .MuiDataGrid-columnHeaderTitle': { color: t.palette.warning.dark },
                '& .MuiDataGrid-columnHeader--emptyGroup': { borderBottom: 0 },
                '& .ly': { bgcolor: alpha(t.palette.warning.main, t.palette.mode === 'dark' ? 0.08 : 0.05) },
                '& .MuiDataGrid-cell:focus, & .MuiDataGrid-columnHeader:focus': { outline: 'none' },
              })}
            />
          </Box>
        </Card>
      )}
      <LogCallDialog party={callFor} open={!!callFor} onClose={() => setCallFor(null)} onSaved={setToast} />
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
