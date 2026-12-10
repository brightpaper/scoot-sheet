import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import PageHeader from '../components/PageHeader';
import { useData } from '../data/DataContext';
import type { ScootRow } from '../lib/analytics';
import { mkLabel } from '../lib/format';

const columns: GridColDef<ScootRow>[] = [
  { field: 'name', headerName: 'Party', flex: 2, minWidth: 260 },
  { field: 'code', headerName: 'Code', width: 110 },
  { field: 'city', headerName: 'City', flex: 1, minWidth: 130 },
  { field: 'coordinator', headerName: 'Marketing Executive', flex: 1, minWidth: 170 },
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
