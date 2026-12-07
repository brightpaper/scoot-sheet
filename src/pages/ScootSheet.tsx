import { useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Chip from '@mui/material/Chip';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import LogCallDialog from '../components/LogCallDialog';
import StatusChip, { KindDot } from '../components/StatusChip';
import { useData } from '../data/DataContext';
import { STATUS_GROUPS, type ScootRow, type StatusGroup } from '../lib/analytics';
import { fmtDate, fmtINR, fmtKg, mkLabel } from '../lib/format';

const kg = (v: number) => (v ? fmtKg(v) : '–');
const inr = (v: number) => (v ? fmtINR(v) : '–');

export default function ScootSheet() {
  const { model, filteredRows, refMonth } = useData();
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const [callFor, setCallFor] = useState<ScootRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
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
  };

  const columns = useMemo<GridColDef<ScootRow>[]>(() => {
    const m = [refMonth - 3, refMonth - 2, refMonth - 1];
    return [
      {
        field: 'actions', headerName: '', width: 56, sortable: false, filterable: false, disableExport: true,
        renderCell: (p) => (
          <Tooltip title="Log call">
            <IconButton size="small" aria-label="Log call" color="primary" onClick={(e) => { e.stopPropagation(); setCallFor(p.row); }}>
              <AddIcCallOutlined fontSize="small" />
            </IconButton>
          </Tooltip>
        ),
      },
      {
        field: 'name', headerName: 'Party', width: 250,
        renderCell: (p) => (
          <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', lineHeight: 1.25, minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>{p.row.name}</Typography>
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
      { field: 'coordinator', headerName: 'Sales Co-ordinator', width: 140 },
      { field: 'lyQty', headerName: `${mkLabel(refMonth - 12)} Qty`, type: 'number', width: 115, valueGetter: (_v, r) => r.lyMonth.qty, valueFormatter: kg },
      { field: 'lyAmt', headerName: `${mkLabel(refMonth - 12)} Amt`, type: 'number', width: 120, valueGetter: (_v, r) => r.lyMonth.amount, valueFormatter: inr },
      ...m.flatMap((k, i): GridColDef<ScootRow>[] => [
        { field: `m${i}Qty`, headerName: `${mkLabel(k)} Qty`, type: 'number', width: 110, valueGetter: (_v, r) => r.last3[i].qty, valueFormatter: kg },
        { field: `m${i}Amt`, headerName: `${mkLabel(k)} Amt`, type: 'number', width: 120, valueGetter: (_v, r) => r.last3[i].amount, valueFormatter: inr },
      ]),
      { field: 'avg3Qty', headerName: 'Avg 3M Qty', type: 'number', width: 110, valueFormatter: kg },
      { field: 'gapKg', headerName: 'Monthly Gap', type: 'number', width: 120, valueFormatter: kg },
      { field: 'dropPct', headerName: 'Change %', type: 'number', width: 95, valueFormatter: (v: number) => (v ? `${v > 0 ? '+' : ''}${v}%` : '–') },
      {
        field: 'missed', headerName: 'Missed Items', width: 120,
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
      { field: 'callsThisMonth', headerName: `${mkLabel(refMonth)} Calls`, type: 'number', width: 100 },
      {
        field: 'lastCall', headerName: 'Last Call', width: 190,
        valueGetter: (_v, r) => (r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : ''),
      },
      { field: 'lastOrderDate', headerName: 'Last Order', width: 105, type: 'date', valueFormatter: (v: Date | null) => fmtDate(v) },
      { field: 'cyFytdQty', headerName: 'FYTD Qty', type: 'number', width: 115, valueFormatter: kg },
      { field: 'cyFytdAmt', headerName: 'FYTD Amt', type: 'number', width: 130, valueFormatter: inr },
      { field: 'code', headerName: 'Code', width: 90 },
      { field: 'mobile', headerName: 'Mobile', width: 115 },
      { field: 'gst', headerName: 'GST No', width: 160 },
    ];
  }, [refMonth]);

  if (!model) return null;

  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'baseline', justifyContent: 'space-between', flexWrap: 'wrap', mb: 1 }}>
        <Typography variant="h5">Scoot Sheet</Typography>
        <Typography variant="body2" color="text.secondary">
          {mkLabel(refMonth - 12)} (last year) vs {mkLabel(refMonth - 3)}–{mkLabel(refMonth - 1)} · {rows.length} parties
        </Typography>
      </Stack>
      <DataWarning />
      <FilterBar />
      <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', mb: 2 }}>
        <Chip label={`ALL · ${filteredRows.length}`} onClick={() => setGroup('')} variant={group ? 'outlined' : 'filled'} color={group ? 'default' : 'primary'} />
        {STATUS_GROUPS.filter((s) => counts[s.key] || group === s.key).map((s) => (
          <Chip
            key={s.key}
            icon={<Box sx={{ display: 'inline-flex', pl: 1 }}><KindDot kind={s.kind} /></Box>}
            label={`${s.label} · ${counts[s.key] ?? 0}`}
            onClick={() => setGroup(group === s.key ? '' : s.key)}
            variant={group === s.key ? 'filled' : 'outlined'}
            color={group === s.key ? 'primary' : 'default'}
          />
        ))}
      </Stack>
      <Card>
        <Box sx={{ height: 'calc(100vh - 290px)', minHeight: 420 }}>
          <DataGrid
            rows={rows}
            columns={columns}
            density="compact"
            rowHeight={52}
            showToolbar
            disableRowSelectionOnClick
            onRowClick={(p) => navigate(`/party/${encodeURIComponent(String(p.id))}${group ? `?status=${group}` : ''}`)}
            initialState={{
              columns: {
                columnVisibilityModel: {
                  lyAmt: false, m0Amt: false, m1Amt: false, m2Amt: false, missedList: false, lyItemsList: false,
                  cyItemsList: false, cyFytdAmt: false, code: false, mobile: false, gst: false, lastOrderDate: false,
                },
              },
            }}
            slotProps={{ toolbar: { printOptions: { disableToolbarButton: false }, csvOptions: { fileName: `scoot-sheet-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
            sx={{ border: 0, '& .MuiDataGrid-row': { cursor: 'pointer' } }}
          />
        </Box>
      </Card>
      <LogCallDialog party={callFor} open={!!callFor} onClose={() => setCallFor(null)} onSaved={setToast} />
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
