import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import InputAdornment from '@mui/material/InputAdornment';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import Search from '@mui/icons-material/Search';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import PageHeader from '../components/PageHeader';
import { firmShort } from '../components/IndentEnquiries';
import { useData } from '../data/DataContext';
import { fetchAllEnquiries, type IndentRow } from '../lib/api';

type Show = 'pending' | 'YES' | 'NO' | 'all';

const StatusChip = ({ s }: { s: string }) =>
  s ? <Chip size="small" color={s === 'YES' ? 'success' : 'error'} label={s === 'YES' ? 'Order received' : 'No order'} />
    : <Chip size="small" color="warning" label="Pending" />;

const columns: GridColDef<IndentRow>[] = [
  { field: 'eq', headerName: 'Enquiry No.', width: 110, sortComparator: (a: string, b: string) => Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, '')) },
  { field: 'date', headerName: 'Date', width: 105, valueGetter: (v: string) => v.slice(0, 10), sortable: false },
  { field: 'party', headerName: 'Party', flex: 1.3, minWidth: 220 },
  { field: 'firm', headerName: 'Firm', width: 110, valueGetter: (v: string) => firmShort(v) },
  { field: 'required', headerName: 'Requirement', flex: 1, minWidth: 170 },
  { field: 'salesPerson', headerName: 'Sales Person', width: 120 },
  { field: 'status', headerName: 'Order', width: 140, renderCell: (p) => <StatusChip s={p.row.status} /> },
  { field: 'supplier', headerName: 'Supplier', flex: 1, minWidth: 180 },
  { field: 'qty', headerName: 'QTY (KG)', width: 100, type: 'number', valueGetter: (v: string) => (v ? Number(v) || v : null) },
  { field: 'po', headerName: 'PO No', width: 90 },
];

/** Every Surat Indent enquiry of the user's parties: what was filled, and whether the order came. */
export default function Enquiries() {
  const { companyId, data } = useData();
  const t = useTheme();
  const phone = !useMediaQuery(t.breakpoints.up('md'));
  const navigate = useNavigate();
  const [rows, setRows] = useState<IndentRow[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [show, setShow] = useState<Show>('pending');
  const [q, setQ] = useState('');

  useEffect(() => {
    setRows(null);
    setErr(null);
    // this page is the Surat Indent to-do list; factory enquiries are only counted on the Team Dashboard
    fetchAllEnquiries(companyId).then((r) => setRows(r.enquiries.filter((e) => e.source !== 'factory'))).catch((e: Error) => setErr(e.message));
  }, [companyId, data]); // data changes on reload: read again

  const counts = useMemo(() => {
    const c = { pending: 0, YES: 0, NO: 0, all: rows?.length ?? 0 };
    for (const r of rows ?? []) { if (!r.status) c.pending++; else if (r.status === 'YES') c.YES++; else c.NO++; }
    return c;
  }, [rows]);

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase();
    return (rows ?? []).filter((r) =>
      (show === 'all' || (show === 'pending' ? !r.status : r.status === show)) &&
      (!s || [r.eq, r.party, r.required, r.salesPerson, r.supplier].some((x) => x.toLowerCase().includes(s))));
  }, [rows, show, q]);

  const open = (r: IndentRow) => r.code && navigate(`/party/${encodeURIComponent(r.code)}`);

  return (
    <Box>
      <PageHeader title="Enquiries" subtitle={<>Surat Indent · the enquiry form filled on each call, and whether the order came</>} />
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ mb: 2, alignItems: { sm: 'center' } }}>
        <ToggleButtonGroup size="small" exclusive value={show} onChange={(_, v: Show | null) => v && setShow(v)}>
          <ToggleButton value="pending">Pending · {counts.pending}</ToggleButton>
          <ToggleButton value="YES">Received · {counts.YES}</ToggleButton>
          <ToggleButton value="NO">No order · {counts.NO}</ToggleButton>
          <ToggleButton value="all">All · {counts.all}</ToggleButton>
        </ToggleButtonGroup>
        <TextField size="small" placeholder="Search EQ / party / requirement…" value={q} onChange={(e) => setQ(e.target.value)} sx={{ minWidth: 260 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }} />
      </Stack>
      {err && <Alert severity="error" sx={{ mb: 2 }}>{err}</Alert>}

      {phone ? (
        <Stack spacing={1.25}>
          {shown.slice(0, 100).map((r) => (
            <Card key={r.eq} variant="outlined">
              <CardActionArea onClick={() => open(r)} disabled={!r.code}>
                <CardContent sx={{ py: 1.5 }}>
                  <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: 0.5 }}>
                    <Typography variant="subtitle2">{r.eq}</Typography>
                    <StatusChip s={r.status} />
                    <Typography variant="caption" color="text.secondary" sx={{ ml: 'auto' }}>{r.date.slice(0, 10)}</Typography>
                  </Stack>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.party}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {firmShort(r.firm)} · {r.required} · {r.salesPerson}{r.supplier ? ` · ${r.supplier}` : ''}{r.qty ? ` · ${r.qty} KG` : ''}{r.po ? ` · PO ${r.po}` : ''}
                  </Typography>
                </CardContent>
              </CardActionArea>
            </Card>
          ))}
          {rows && !shown.length && <Typography color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>No enquiries here.</Typography>}
        </Stack>
      ) : (
        <Card variant="outlined">
          <Box sx={{ height: 'calc(100vh - 250px)', minHeight: 420 }}>
            <DataGrid rows={shown} getRowId={(r) => r.eq} columns={columns} loading={!rows && !err} density="compact"
              disableRowSelectionOnClick onRowClick={(p) => open(p.row)} showToolbar
              initialState={{ sorting: { sortModel: [{ field: 'eq', sort: 'desc' }] } }}
              slotProps={{ toolbar: { csvOptions: { fileName: 'surat-indent-enquiries', utf8WithBom: true } } }}
              sx={{ border: 0, '& .MuiDataGrid-row': { cursor: 'pointer' } }} />
          </Box>
        </Card>
      )}
    </Box>
  );
}
