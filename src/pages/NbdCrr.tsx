import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import ScaleOutlined from '@mui/icons-material/ScaleOutlined';
import PhoneMissedOutlined from '@mui/icons-material/PhoneMissedOutlined';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import DataWarning from '../components/DataWarning';
import FilterBar from '../components/FilterBar';
import KpiTile from '../components/KpiTile';
import LogCallDialog from '../components/LogCallDialog';
import PageHeader from '../components/PageHeader';
import { useData } from '../data/DataContext';
import type { ScootRow } from '../lib/analytics';
import { fmtDate, fmtKg, fmtMT, mkLabel } from '../lib/format';

const kg = (v: number) => (v ? fmtKg(v) : '–');
const PAGE = 30;

/**
 * NBD of CRR: parties that bought before but have no sale in the last 3 months
 * nor in the selected month. Built from the live sale data, so a single bill
 * takes the party off this list, and changing the month rebuilds it.
 */
export default function NbdCrr() {
  const { model, filteredRows, refMonth } = useData();
  const t = useTheme();
  const phone = !useMediaQuery(t.breakpoints.up('md'));
  const navigate = useNavigate();
  const [callFor, setCallFor] = useState<ScootRow | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [shown, setShown] = useState(PAGE);

  // biggest lost business first
  const rows = useMemo(
    () => filteredRows.filter((r) => r.nbd).sort((a, b) => b.avgBeforeStop - a.avgBeforeStop || a.name.localeCompare(b.name)),
    [filteredRows],
  );
  const lostPerMonth = rows.reduce((a, r) => a + r.avgBeforeStop, 0);
  const notCalled = rows.filter((r) => r.callsThisMonth === 0).length;
  const idle = (r: ScootRow) => (r.lastBuyMonth === null ? 0 : refMonth - r.lastBuyMonth);
  const open = (code: string) => navigate(`/party/${encodeURIComponent(code)}`);

  const columns = useMemo<GridColDef<ScootRow>[]>(() => [
    {
      field: 'actions', headerName: '', width: 60, sortable: false, filterable: false, disableExport: true,
      renderCell: (p) => (
        <Tooltip title="Log call">
          <IconButton size="small" aria-label="Log call" color="primary" onClick={(e) => { e.stopPropagation(); setCallFor(p.row); }}>
            <AddIcCallOutlined fontSize="small" />
          </IconButton>
        </Tooltip>
      ),
    },
    {
      field: 'name', headerName: 'Party', width: 280,
      renderCell: (p) => (
        <Box sx={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', height: '100%', lineHeight: 1.3, minWidth: 0 }}>
          <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>{p.row.name}</Typography>
          <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
            {[p.row.code, p.row.owner, p.row.city].filter(Boolean).join(' · ')}
          </Typography>
        </Box>
      ),
    },
    { field: 'coordinator', headerName: 'Marketing Executive', width: 160 },
    {
      field: 'lastBuyMonth', headerName: 'Last order month', width: 140,
      valueFormatter: (v: number | null) => (v === null ? '–' : mkLabel(v)),
    },
    { field: 'lastOrderDate', headerName: 'Last order date', width: 130, type: 'date', valueFormatter: (v: Date | null) => fmtDate(v) },
    {
      field: 'idle', headerName: 'Months without order', type: 'number', width: 165,
      valueGetter: (_v, r) => idle(r),
    },
    { field: 'lastBuyQty', headerName: 'Last order month qty', type: 'number', width: 165, valueFormatter: kg },
    { field: 'avgBeforeStop', headerName: 'Avg / month before', type: 'number', width: 160, valueFormatter: kg },
    { field: 'lyFytdQty', headerName: 'LY FYTD qty', type: 'number', width: 130, valueFormatter: kg },
    { field: 'callsThisMonth', headerName: `${mkLabel(refMonth)} calls`, type: 'number', width: 110 },
    {
      field: 'lastCall', headerName: 'Last call', width: 210,
      valueGetter: (_v, r) => (r.lastCall ? `${fmtDate(r.lastCall.date)} · ${r.lastCall.outcome}` : ''),
    },
    { field: 'code', headerName: 'Code', width: 90 },
    { field: 'mobile', headerName: 'Mobile', width: 120 },
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [refMonth]);

  if (!model) return null;

  return (
    <Box>
      <PageHeader
        title="NBD of CRR"
        subtitle={<>No order in {mkLabel(refMonth - 3)} – {mkLabel(refMonth)} · one bill takes the party off this list</>}
      />
      <DataWarning />
      <Grid container spacing={2} sx={{ mb: 2 }}>
        <Grid size={{ xs: 12, sm: 4 }}>
          <KpiTile color="error" icon={<PersonOffOutlined />} label="Parties with no order" value={String(rows.length)}
            sub={`Last 3 months + ${mkLabel(refMonth)}`} />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <KpiTile color="warning" icon={<ScaleOutlined />} label="Business lost / month" value={fmtMT(lostPerMonth)}
            sub="Their average before they stopped" />
        </Grid>
        <Grid size={{ xs: 12, sm: 4 }}>
          <KpiTile color={notCalled ? 'warning' : 'success'} icon={<PhoneMissedOutlined />} label={`Not called in ${mkLabel(refMonth)}`}
            value={String(notCalled)} sub={`of ${rows.length} parties`} />
        </Grid>
      </Grid>
      <FilterBar />

      {phone ? (
        <Stack spacing={1.5}>
          {rows.slice(0, shown).map((r) => (
            <Card key={r.code} variant="outlined">
              <CardActionArea onClick={() => open(r.code)}>
                <CardContent sx={{ pb: 1 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 500 }} noWrap>{r.name}</Typography>
                  <Typography variant="body2" color="text.secondary" noWrap>
                    {[r.code, r.city, r.coordinator].filter(Boolean).join(' · ')}
                  </Typography>
                  <Typography variant="body2" color="error" sx={{ mt: 1, fontWeight: 500 }}>
                    No order for {idle(r)} months · last {r.lastBuyMonth !== null ? mkLabel(r.lastBuyMonth) : '–'}
                  </Typography>
                  <Stack direction="row" spacing={2} sx={{ mt: 1 }}>
                    {[
                      ['Last order date', fmtDate(r.lastOrderDate)],
                      ['Avg / month before', kg(r.avgBeforeStop)],
                      [`${mkLabel(refMonth)} calls`, String(r.callsThisMonth)],
                    ].map(([k, v]) => (
                      <Box key={k} sx={{ minWidth: 0 }}>
                        <Typography variant="caption" color="text.secondary">{k}</Typography>
                        <Typography variant="body2" noWrap>{v}</Typography>
                      </Box>
                    ))}
                  </Stack>
                </CardContent>
              </CardActionArea>
              <CardActions sx={{ pt: 0 }}>
                <Button size="small" startIcon={<AddIcCallOutlined />} onClick={() => setCallFor(r)}>Log call</Button>
              </CardActions>
            </Card>
          ))}
          {!rows.length && <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>Every party has ordered in the last 3 months.</Typography>}
          {shown < rows.length && (
            <Button variant="outlined" onClick={() => setShown((n) => n + PAGE)} sx={{ alignSelf: 'center' }}>
              Show more ({rows.length - shown} left)
            </Button>
          )}
        </Stack>
      ) : (
        <Card variant="outlined">
          <Box sx={{ height: 'calc(100vh - 330px)', minHeight: 460 }}>
            <DataGrid
              rows={rows}
              columns={columns}
              rowHeight={56}
              showToolbar
              disableRowSelectionOnClick
              onRowClick={(p) => open(String(p.id))}
              initialState={{ columns: { columnVisibilityModel: { code: false, mobile: false, lyFytdQty: false } } }}
              slotProps={{ toolbar: { csvOptions: { fileName: `nbd-of-crr-${mkLabel(refMonth)}`, utf8WithBom: true } } }}
              localeText={{ noRowsLabel: 'Every party has ordered in the last 3 months.' }}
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
