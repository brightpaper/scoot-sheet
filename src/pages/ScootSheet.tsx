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
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import LogCallDialog from '../components/LogCallDialog';
import PageHeader from '../components/PageHeader';
import PartyCard from '../components/PartyCard';
import StatusCards from '../components/StatusCards';
import StatusChip from '../components/StatusChip';
import { useData } from '../data/DataContext';
import { type ScootRow, type StatusGroup } from '../lib/analytics';
import { fmtDate, fmtINR, fmtKg, mkLabel } from '../lib/format';

const kg = (v: number) => (v ? fmtKg(v) : '–');
const inr = (v: number) => (v ? fmtINR(v) : '–');
const PAGE = 30;

export default function ScootSheet() {
  const { model, filteredRows, refMonth } = useData();
  const t = useTheme();
  const phone = !useMediaQuery(t.breakpoints.up('md'));
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [callFor, setCallFor] = useState<ScootRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);
  const group = (params.get('status') || '') as StatusGroup | '';

  const rows = useMemo(() => (group ? filteredRows.filter((r) => r.status.group === group) : filteredRows), [filteredRows, group]);
  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of filteredRows) c[r.status.group] = (c[r.status.group] ?? 0) + 1;
    return c;
  }, [filteredRows]);

  const setGroup = (g: StatusGroup | '') => {
    if (g) params.set('status', g);
    else params.delete('status');
    setParams(params, { replace: true });
    setShown(PAGE);
  };
  const open = (code: string) => navigate(`/party/${encodeURIComponent(code)}${group ? `?status=${group}` : ''}`);

  const columns = useMemo<GridColDef<ScootRow>[]>(() => {
    const m = [refMonth - 3, refMonth - 2, refMonth - 1];
    return [
      {
        field: 'actions', headerName: '', width: 60, sortable: false, filterable: false, disableExport: true,
        renderCell: (p) => (
          <Tooltip title="Log call">
            <IconButton
              size="small" aria-label="Log call" color="primary"
              onClick={(e) => { e.stopPropagation(); setCallFor(p.row); }}
              sx={{ bgcolor: (th) => alpha(th.palette.primary.main, 0.08), '&:hover': { bgcolor: (th) => alpha(th.palette.primary.main, 0.16) } }}
            >
              <AddIcCallOutlined sx={{ fontSize: 18 }} />
            </IconButton>
          </Tooltip>
        ),
      },
      {
        field: 'name', headerName: 'Party', width: 260,
        renderCell: (p) => (
          <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', lineHeight: 1.3, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{p.row.name}</Typography>
            <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
              {[p.row.code, p.row.owner, p.row.city].filter(Boolean).join(' · ')}
            </Typography>
          </Box>
        ),
      },
      {
        field: 'status', headerName: 'Status', width: 230,
        valueGetter: (_v, r) => r.status.rank * 1e9 - r.gapKg,
        renderCell: (p) => <StatusChip status={p.row.status} />,
      },
      { field: 'coordinator', headerName: 'Sales Co-ordinator', width: 150 },
      { field: 'lyQty', headerName: `${mkLabel(refMonth - 12)} Qty`, type: 'number', width: 120, valueGetter: (_v, r) => r.lyMonth.qty, valueFormatter: kg },
      { field: 'lyAmt', headerName: `${mkLabel(refMonth - 12)} Amt`, type: 'number', width: 125, valueGetter: (_v, r) => r.lyMonth.amount, valueFormatter: inr },
      ...m.flatMap((k, i): GridColDef<ScootRow>[] => [
        { field: `m${i}Qty`, headerName: `${mkLabel(k)} Qty`, type: 'number', width: 115, valueGetter: (_v, r) => r.last3[i].qty, valueFormatter: kg },
        { field: `m${i}Amt`, headerName: `${mkLabel(k)} Amt`, type: 'number', width: 125, valueGetter: (_v, r) => r.last3[i].amount, valueFormatter: inr },
      ]),
      { field: 'avg3Qty', headerName: 'Avg 3M Qty', type: 'number', width: 120, valueFormatter: kg },
      {
        field: 'gapKg', headerName: 'Monthly Gap', type: 'number', width: 130,
        renderCell: (p) => (p.row.gapKg ? <Box component="span" sx={{ fontWeight: 750 }}>{fmtKg(p.row.gapKg)}</Box> : '–'),
      },
      {
        field: 'dropPct', headerName: 'Change', type: 'number', width: 100,
        renderCell: (p) => {
          const v = p.row.dropPct;
          if (!v) return '–';
          const neg = v < 0;
          return (
            <Box component="span" sx={{ fontWeight: 700, px: 0.9, py: 0.25, borderRadius: 99, fontSize: 12.5, color: neg ? '#b3261e' : '#0f6b43', bgcolor: neg ? alpha('#b3261e', 0.1) : alpha('#0f6b43', 0.1) }}>
              {v > 0 ? '+' : ''}{v}%
            </Box>
          );
        },
      },
      {
        field: 'missed', headerName: 'Missed Items', width: 125,
        valueGetter: (_v, r) => r.missedItems.length,
        renderCell: (p) => p.row.missedItems.length ? (
          <Tooltip title={<Box sx={{ whiteSpace: 'pre-line' }}>{p.row.missedItems.join('\n')}</Box>}>
            <Chip size="small" label={`${p.row.missedItems.length} item${p.row.missedItems.length > 1 ? 's' : ''}`} variant="outlined" color="error" />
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

  if (!model) return null;

  return (
    <Box>
      <PageHeader
        eyebrow="Follow-up list"
        title="Scoot Sheet"
        subtitle={<>{mkLabel(refMonth - 12)} last year vs {mkLabel(refMonth - 3)} – {mkLabel(refMonth - 1)} · <b>{rows.length}</b> parties</>}
      />
      <DataWarning />
      <StatusCards counts={counts} total={filteredRows.length} value={group} onChange={setGroup} />
      <FilterBar />

      {phone ? (
        <Stack spacing={1.25}>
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
        <Card sx={{ overflow: 'hidden' }}>
          <Box sx={{ height: 'calc(100vh - 360px)', minHeight: 460 }}>
            <DataGrid
              rows={rows}
              columns={columns}
              rowHeight={58}
              columnHeaderHeight={46}
              showToolbar
              disableRowSelectionOnClick
              onRowClick={(p) => open(String(p.id))}
              initialState={{
                columns: {
                  columnVisibilityModel: {
                    // keep the first view short; everything else is one click away under "Columns"
                    lyAmt: false, m0Qty: false, m1Qty: false, m2Qty: false, m0Amt: false, m1Amt: false, m2Amt: false,
                    missedList: false, lyItemsList: false, cyItemsList: false, callsThisMonth: false,
                    cyFytdQty: false, cyFytdAmt: false, code: false, mobile: false, gst: false, lastOrderDate: false,
                  },
                },
              }}
              slotProps={{ toolbar: { printOptions: { disableToolbarButton: false }, csvOptions: { fileName: `scoot-sheet-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
              sx={{ '& .MuiDataGrid-row': { cursor: 'pointer' } }}
            />
          </Box>
        </Card>
      )}
      <LogCallDialog party={callFor} open={!!callFor} onClose={() => setCallFor(null)} onSaved={setToast} />
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
