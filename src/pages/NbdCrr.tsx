import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import PageHeader from '../components/PageHeader';
import { useData } from '../data/DataContext';
import type { ScootRow } from '../lib/analytics';
import { fmtDate, fmtKg, mkLabel } from '../lib/format';

/** Date of the last bill when it falls in the last order month, else just that month. */
const lastWhen = (r: ScootRow) => {
  if (r.lastBuyMonth === null) return '–';
  const d = r.lastOrderDate;
  return d && d.getFullYear() * 12 + d.getMonth() === r.lastBuyMonth ? fmtDate(d) : mkLabel(r.lastBuyMonth);
};

const columns: GridColDef<ScootRow>[] = [
  { field: 'name', headerName: 'Party', flex: 1.4, minWidth: 240 },
  { field: 'code', headerName: 'Code', width: 90 },
  { field: 'city', headerName: 'City', width: 110 },
  { field: 'coordinator', headerName: 'Marketing Executive', width: 160 },
  {
    field: 'lastBuyMonth', headerName: 'Last order', width: 115,
    valueGetter: (_v, r) => (r.lastOrderDate && r.lastBuyMonth !== null ? r.lastOrderDate.getTime() : r.lastBuyMonth ?? 0),
    renderCell: (p) => lastWhen(p.row),
  },
  { field: 'lastBuyQty', headerName: 'Qty that month', type: 'number', width: 130, valueFormatter: (v: number) => (v ? fmtKg(v) : '–') },
  {
    field: 'lastBuyItems', headerName: 'What they ordered', flex: 2, minWidth: 280,
    valueGetter: (_v, r) => r.lastBuyItems.join(', '),
    renderCell: (p) => (
      <Tooltip title={<Box sx={{ whiteSpace: 'pre-line' }}>{p.row.lastBuyItems.join(String.fromCharCode(10))}</Box>}>
        <span>{p.row.lastBuyItems.join(', ') || '–'}</span>
      </Tooltip>
    ),
  },
];

/**
 * NBD of CRR: parties that bought before but have no order in the same 3 months
 * the average uses (Dec -> Sep, Oct, Nov). Only the list of parties.
 */
export default function NbdCrr() {
  const { model, filteredRows, refMonth } = useData();
  const t = useTheme();
  const phone = !useMediaQuery(t.breakpoints.up('md'));
  const navigate = useNavigate();
  const rows = useMemo(() => filteredRows.filter((r) => r.nbd).sort((a, b) => a.name.localeCompare(b.name)), [filteredRows]);
  const open = (code: string) => navigate(`/party/${encodeURIComponent(code)}`);

  if (!model) return null;

  return (
    <Box>
      <PageHeader
        title="NBD of CRR"
        subtitle={<>No order in {mkLabel(refMonth - 3)} – {mkLabel(refMonth - 1)} · {rows.length} parties</>}
      />
      <DataWarning />
      <FilterBar />

      {phone ? (
        <Stack spacing={1}>
          {rows.map((r) => (
            <Card key={r.code} variant="outlined">
              <CardActionArea onClick={() => open(r.code)}>
                <CardContent sx={{ py: 1.25, '&:last-child': { pb: 1.25 } }}>
                  <Typography variant="body1" sx={{ fontWeight: 500 }} noWrap>{r.name}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {[r.code, r.city, r.coordinator].filter(Boolean).join(' · ')}
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.75 }}>
                    Last order: <b>{lastWhen(r)}</b>{r.lastBuyQty ? ` · ${fmtKg(r.lastBuyQty)}` : ''}
                  </Typography>
                  {r.lastBuyItems.length > 0 && (
                    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
                      {r.lastBuyItems.join(', ')}
                    </Typography>
                  )}
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
          {!rows.length && <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>No parties.</Typography>}
        </Stack>
      ) : (
        <Card variant="outlined">
          <Box sx={{ height: 'calc(100vh - 260px)', minHeight: 460 }}>
            <DataGrid
              rows={rows}
              columns={columns}
              showToolbar
              disableRowSelectionOnClick
              onRowClick={(p) => open(String(p.id))}
              slotProps={{ toolbar: { csvOptions: { fileName: `nbd-of-crr-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
              localeText={{ noRowsLabel: 'No parties.' }}
              sx={{ '& .MuiDataGrid-row': { cursor: 'pointer' } }}
            />
          </Box>
        </Card>
      )}
    </Box>
  );
}
