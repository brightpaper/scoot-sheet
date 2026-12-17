import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import Grid from '@mui/material/Grid';
import IconButton from '@mui/material/IconButton';
import Link from '@mui/material/Link';
import Snackbar from '@mui/material/Snackbar';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import ArrowBack from '@mui/icons-material/ArrowBack';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import PartyStatusSelect from '../components/PartyStatusSelect';
import ContentCopy from '@mui/icons-material/ContentCopy';
import NavigateBefore from '@mui/icons-material/NavigateBefore';
import NavigateNext from '@mui/icons-material/NavigateNext';
import WhatsApp from '@mui/icons-material/WhatsApp';
import { BarChart } from '@mui/x-charts/BarChart';
import MonthItemsTooltip, { MonthItemsContext, itemsByMonth } from '../components/MonthItemsTooltip';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import KpiTile from '../components/KpiTile';
import PartyTrendChart from '../components/PartyTrendChart';
import PendingEnquiries, { useIndent } from '../components/IndentEnquiries';
import LogCallDialog from '../components/LogCallDialog';
import StatusChip from '../components/StatusChip';
import { WA_COMPANIES } from '../config';
import { useData } from '../data/DataContext';
import { fyLabel, growthPct, monthlyTotals, parseISO } from '../lib/analytics';
import { fetchBills, type ApiBill } from '../lib/api';
import { cleanMobile, followUp, mobileList } from '../lib/followup';
import { MONTHS_SHORT, fmtDate, fmtDateTime, fmtINR, fmtINRShort, fmtKg, fmtMT, mkLabel, mkMonth } from '../lib/format';
import { VIZ } from '../theme';
import { ChartCard } from './Dashboard';

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary">{label}</Typography>
      <Typography variant="body2" sx={{ fontWeight: 500 }}>{value || '–'}</Typography>
    </Box>
  );
}

function ItemList({ title, items, highlight }: { title: string; items: string[]; highlight?: boolean }) {
  return (
    <Card sx={{ height: '100%' }}>
      <CardContent>
        <Typography variant="subtitle2">{title} <Typography component="span" variant="caption" color="text.secondary">({items.length})</Typography></Typography>
        <Stack direction="row" useFlexGap spacing={0.75} sx={{ flexWrap: 'wrap', mt: 1.5 }}>
          {items.map((i) => (
            <Chip key={i} label={i} size="small" variant="outlined" color={highlight ? 'error' : 'default'} sx={{ fontWeight: 500 }} />
          ))}
          {!items.length && <Typography variant="body2" color="text.secondary">None</Typography>}
        </Stack>
      </CardContent>
    </Card>
  );
}

type BillRow = ApiBill & { id: number; d: Date | null };
const billCols: GridColDef<BillRow>[] = [
  { field: 'd', headerName: 'Date', width: 105, type: 'date', valueFormatter: (v: Date | null) => fmtDate(v) },
  { field: 'bill', headerName: 'Bill', width: 95 },
  { field: 'item', headerName: 'Item', flex: 1, minWidth: 240 },
  { field: 'reel', headerName: 'Reel', type: 'number', width: 70, valueFormatter: (v: number) => (v ? v : '–') },
  { field: 'gsm', headerName: 'GSM', type: 'number', width: 70 },
  { field: 'qty', headerName: 'Qty (KG)', type: 'number', width: 100, valueFormatter: (v: number) => fmtKg(v) },
  { field: 'amt', headerName: 'Net Amt', type: 'number', width: 120, valueFormatter: (v: number) => fmtINR(v) },
  { field: 'salesman', headerName: 'Bill agent', width: 150 },
];

const PRIORITY_COLOR: Record<string, 'error' | 'warning' | 'info' | 'default' | 'success'> = {
  CRITICAL: 'error', HIGH: 'error', MEDIUM: 'warning', NEW: 'info', DORMANT: 'default', HEALTHY: 'success',
};

export default function PartyDetail() {
  const { code = '' } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { model, data, companyId, filteredRows: dealRows, dndRows, inactiveRows, refMonth } = useData();
  const row0 = model?.byParty.get(code);
  // prev / next stay inside the list the party is in
  const filteredRows = row0?.doNotDeal ? dndRows : row0?.nonActive ? inactiveRows : dealRows;
  const t = useTheme();
  const viz = t.palette.mode === 'dark' ? VIZ.dark : VIZ.light;
  const [logOpen, setLogOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [bills, setBills] = useState<BillRow[] | null>(null);
  const [billErr, setBillErr] = useState<string | null>(null);
  const row = model?.byParty.get(code);
  const indent = useIndent(companyId, code);

  // WhatsApp number, like Code.gs: the Code sheet mobile, else the newest number in this
  // party's call log, else whatever is typed here.
  const sheetNos = row ? mobileList(row.mobile) : [];
  const autoNo = row ? (sheetNos[0] || mobileList(row.calls.find((c) => mobileList(c.contactNo).length)?.contactNo || '')[0] || '') : '';
  const fromSheet = sheetNos.length > 0;
  const [waNo, setWaNo] = useState(autoNo);
  useEffect(() => setWaNo(autoNo), [autoNo]);

  useEffect(() => {
    let alive = true;
    setBills(null);
    setBillErr(null);
    fetchBills(companyId, code)
      .then((b) => alive && setBills(b.map((x, i) => ({ ...x, id: i, d: parseISO(x.date) }))))
      .catch((e: Error) => alive && setBillErr(e.message));
    return () => { alive = false; };
  }, [companyId, code]);

  // prev/next follow the Scoot Sheet order (same filters + status chip)
  const group = params.get('status') || '';
  // qualities bought each month, for the monthly chart tooltip
  const monthItems = useMemo(() => ({
    items: bills ? itemsByMonth(bills) : null,
    start: { ly: model?.lyFyStart ?? 0, cy: model?.cyFyStart ?? 0 },
  }), [bills, model?.lyFyStart, model?.cyFyStart]);
  const order = useMemo(() => (group ? filteredRows.filter((r) => r.status.group === group) : filteredRows), [filteredRows, group]);
  const pos = order.findIndex((r) => r.code === code);
  const qs = group ? `?status=${group}` : '';
  const go = (i: number) => navigate(`/party/${encodeURIComponent(order[i].code)}${qs}`);

  const fu = useMemo(() => {
    if (!row) return null;
    return followUp({
      partyName: row.name,
      partyCode: row.code,
      lyLabel: mkLabel(refMonth - 12),
      mLabels: [0, 1, 2].map((i) => MONTHS_SHORT[mkMonth(refMonth - 3 + i)]) as [string, string, string],
      lyQty: row.lyMonth.qty,
      lyAmt: row.lyMonth.amount,
      q: row.last3.map((m) => m.qty) as [number, number, number],
      a: row.last3.map((m) => m.amount) as [number, number, number],
      missedList: row.missedItems,
      companies: WA_COMPANIES[companyId] ?? ['BRIGHT PAPER'],
    });
  }, [row, refMonth, companyId]);

  const copy = async (text: string, what: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setToast(`${what} copied.`);
    } catch {
      setToast('Could not copy — select the text and copy it by hand.');
    }
  };

  if (!model || !data) return null;
  if (!row || !fu)
    return (
      <Alert severity="warning">
        Party “{code}” was not found. Go back to the <Link component={RouterLink} to="/scoot">Scoot Sheet</Link>.
      </Alert>
    );

  const cy = monthlyTotals(model, [code], model.cyFyStart);
  const ly = monthlyTotals(model, [code], model.lyFyStart);
  const elapsed = refMonth - model.cyFyStart + 1;
  const wa = cleanMobile(waNo);
  const shown = row.calls.slice(0, data.historyMax || 8);
  const older = row.calls.length - shown.length;

  return (
    <Box>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
        <Button component={RouterLink} to={`/scoot${qs}`} startIcon={<ArrowBack />} size="small">Scoot Sheet</Button>
        {pos >= 0 && (
          <Stack direction="row" sx={{ alignItems: 'center' }}>
            <IconButton aria-label="Previous party" disabled={pos <= 0} onClick={() => go(pos - 1)}><NavigateBefore /></IconButton>
            <Typography variant="caption" color="text.secondary">{pos + 1} / {order.length}</Typography>
            <IconButton aria-label="Next party" disabled={pos >= order.length - 1} onClick={() => go(pos + 1)}><NavigateNext /></IconButton>
          </Stack>
        )}
      </Stack>
      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mb: 2 }}>
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="h5">{row.name}</Typography>
          <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', mt: 0.5, flexWrap: 'wrap' }}>
            <Typography variant="body2" color="text.secondary">{row.code}</Typography>
            <StatusChip status={row.status} />
          </Stack>
        </Box>
        <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
          <PartyStatusSelect row={row} onDone={setToast} size="medium" />
          <Button variant="contained" startIcon={<AddIcCallOutlined />} onClick={() => setLogOpen(true)}>Log call</Button>
        </Stack>
      </Stack>

      <Grid container spacing={2}>
        <Grid size={{ xs: 12, md: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Grid container spacing={1.5}>
                <Grid size={6}><Info label="Owner" value={row.owner} /></Grid>
                <Grid size={6}><Info label="Mobile" value={
                  sheetNos.length ? (
                    <Stack spacing={0.25}>{sheetNos.map((n) => <Link key={n} href={`tel:${n}`}>{n}</Link>)}</Stack>
                  ) : row.mobile ? (
                    <Tooltip title={`Company Master has "${row.mobile}". Format its Mobile column as Plain text and type the number again, e.g. 9825021606 / 9376512345.`}>
                      <Typography variant="body2" color="error" sx={{ fontWeight: 500 }}>Wrong number in Company Master</Typography>
                    </Tooltip>
                  ) : null
                } /></Grid>
                <Grid size={6}><Info label="City" value={row.city} /></Grid>
                <Grid size={6}><Info label="Marketing Executive" value={row.coordinator} /></Grid>
                <Grid size={6}><Info label="Last order" value={fmtDate(row.lastOrderDate)} /></Grid>
                <Grid size={6}><Info label="Area" value={row.area} /></Grid>
                <Grid size={12}><Info label="GST No" value={row.gst} /></Grid>
              </Grid>
            </CardContent>
          </Card>
        </Grid>
        <Grid size={{ xs: 12, md: 8 }}>
          <Grid container spacing={2}>
            <Grid size={{ xs: 6, xl: 3 }}><KpiTile color="primary" label={`${mkLabel(refMonth - 12)} qty`} value={fmtKg(row.lyMonth.qty)} sub={fmtINRShort(row.lyMonth.amount)} /></Grid>
            <Grid size={{ xs: 6, xl: 3 }}><KpiTile color="info" label="Avg last 3 months" value={fmtKg(row.avg3Qty)} sub={`${row.nilMonths} nil month${row.nilMonths === 1 ? '' : 's'}`} /></Grid>
            <Grid size={{ xs: 6, xl: 3 }}><KpiTile color={row.gapKg > 0 ? 'error' : 'success'} label="Monthly gap" value={fmtKg(row.gapKg)} sub={row.dropPct ? `${row.dropPct > 0 ? '+' : ''}${row.dropPct}% vs LY` : undefined} /></Grid>
            <Grid size={{ xs: 6, xl: 3 }}><KpiTile color={row.cyFytdQty >= row.lyFytdQty ? 'success' : 'warning'} label="Qty FYTD" value={fmtMT(row.cyFytdQty)} delta={growthPct(row.cyFytdQty, row.lyFytdQty)} deltaLabel={`LY ${fmtMT(row.lyFytdQty)}`} /></Grid>
            <Grid size={12}>
              <ChartCard title="Monthly quantity (KG)" subtitle={`${fyLabel(model.cyFyStart)} vs ${fyLabel(model.lyFyStart)}`} height={220}>
                <MonthItemsContext.Provider value={monthItems}>
                <BarChart
                  xAxis={[{ scaleType: 'band', data: MONTHS_SHORT.slice(3).concat(MONTHS_SHORT.slice(0, 3)), categoryGapRatio: 0.3, barGapRatio: 0.15 }]}
                  yAxis={[{ valueFormatter: (v: number) => (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)), width: 44 }]}
                  series={[
                    { id: 'ly', label: fyLabel(model.lyFyStart), data: ly.qty, color: viz.series[1], valueFormatter: (v) => fmtKg(v ?? 0) },
                    { id: 'cy', label: fyLabel(model.cyFyStart), data: cy.qty.map((v, i) => (i < elapsed ? v : null)), color: viz.series[0], valueFormatter: (v) => (v === null ? '–' : fmtKg(v)) },
                  ]}
                  borderRadius={4}
                  grid={{ horizontal: true }}
                  margin={{ left: 0, right: 8, top: 8, bottom: 0 }}
                  slots={{ tooltip: MonthItemsTooltip }}
                />
                </MonthItemsContext.Provider>
              </ChartCard>
            </Grid>
          </Grid>
        </Grid>

        {/* Surat Indent: enquiries waiting for "order received?" YES / NO */}
        <Grid size={12}>
          <PendingEnquiries company={companyId} code={code} indent={indent} onSaved={setToast} />
        </Grid>

        {/* LY vs CY by month, KG or ₹, by division and GSM range (the Power BI line chart) */}
        <Grid size={12}>
          <PartyTrendChart bills={bills} lyFyStart={model.lyFyStart} cyFyStart={model.cyFyStart} refMonth={refMonth} />
        </Grid>

        {/* Follow-up: priority, reasons, questions (rowData_) */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="subtitle2">Why follow up</Typography>
                <Tooltip title="Copy internal note">
                  <Button size="small" startIcon={<ContentCopy fontSize="small" />} onClick={() => copy(fu.copyText, 'Note')}>Copy note</Button>
                </Tooltip>
              </Stack>
              <Stack direction="row" useFlexGap spacing={1} sx={{ alignItems: 'center', mt: 1, flexWrap: 'wrap' }}>
                <Chip size="small" label={fu.priority} color={PRIORITY_COLOR[fu.priority]} sx={{ fontWeight: 700 }} />
                <Typography variant="body2" color="text.secondary">{fu.priReason}</Typography>
              </Stack>
              <Box component="ul" sx={{ pl: 2.5, my: 1.5, '& li': { mb: 0.75 } }}>
                {fu.reasons.map((r) => <Typography component="li" variant="body2" key={r}>{r}</Typography>)}
              </Box>
              <Typography variant="subtitle2" sx={{ mt: 1 }}>Ask the party</Typography>
              <Box component="ul" sx={{ pl: 2.5, my: 1, '& li': { mb: 0.5 } }}>
                {fu.asks.map((a) => <Typography component="li" variant="body2" key={a}>{a}</Typography>)}
              </Box>
            </CardContent>
          </Card>
        </Grid>

        {/* WhatsApp message (Devanagari, no emoji) */}
        <Grid size={{ xs: 12, md: 6 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              {fu.waList.map((w) => (
                <Box key={w.name} sx={{ mb: 2 }}>
                  <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, flexWrap: 'wrap' }}>
                    <Typography variant="subtitle2">WhatsApp message{fu.waList.length > 1 ? ` · ${w.name}` : ''}</Typography>
                    <Stack direction="row" spacing={1}>
                      <Button size="small" startIcon={<ContentCopy fontSize="small" />} onClick={() => copy(w.msg, 'Message')}>Copy</Button>
                      {wa && (
                        <Button size="small" color="success" variant="contained" startIcon={<WhatsApp fontSize="small" />}
                          href={`https://wa.me/${wa}?text=${encodeURIComponent(w.msg)}`} target="_blank" rel="noopener">
                          Open
                        </Button>
                      )}
                    </Stack>
                  </Stack>
                  <Box sx={{ mt: 1, p: 1.5, borderRadius: 2, bgcolor: t.palette.mode === 'dark' ? '#1f2c33' : '#e7f8e9', whiteSpace: 'pre-wrap', fontSize: 14, lineHeight: 1.6, maxHeight: 360, overflow: 'auto' }}>
                    {w.msg}
                  </Box>
                </Box>
              ))}
              <TextField
                label="WhatsApp number" size="small" fullWidth value={waNo}
                onChange={(e) => setWaNo(e.target.value)}
                error={!!waNo && !wa}
                helperText={
                  !waNo ? 'No number found. Type a 10-digit number and the WhatsApp button turns on.'
                    : !wa ? 'Must be 10 digits'
                    : waNo === autoNo ? (fromSheet ? 'From the Code sheet' : 'From the last call log') : 'Just typed in'
                }
                slotProps={{ htmlInput: { inputMode: 'tel' } }}
              />
            </CardContent>
          </Card>
        </Grid>

        <Grid size={{ xs: 12, md: 4 }}><ItemList title="Missed items (bought last year, not this year)" items={row.missedItems} highlight /></Grid>
        <Grid size={{ xs: 12, md: 4 }}><ItemList title={`Last year items · ${fyLabel(model.lyFyStart)}`} items={row.lyItems} /></Grid>
        <Grid size={{ xs: 12, md: 4 }}><ItemList title={`Current year items · ${fyLabel(model.cyFyStart)}`} items={row.cyItems} /></Grid>

        <Grid size={{ xs: 12, lg: 8 }}>
          <Card>
            <CardContent sx={{ pb: 0 }}>
              <Typography variant="subtitle2">Bills {bills ? `(${bills.length} lines)` : ''}</Typography>
              {billErr && <Alert severity="error" sx={{ mt: 1 }}>{billErr}</Alert>}
            </CardContent>
            <Box sx={{ height: 420 }}>
              <DataGrid rows={bills ?? []} loading={!bills && !billErr} columns={billCols} density="compact" disableRowSelectionOnClick showToolbar sx={{ border: 0 }}
                slotProps={{ toolbar: { csvOptions: { fileName: `${row.code}-bills`, utf8WithBom: true } } }} />
            </Box>
          </Card>
        </Grid>

        {/* Call history timeline, newest first */}
        <Grid size={{ xs: 12, lg: 4 }}>
          <Card sx={{ height: '100%' }}>
            <CardContent>
              <Typography variant="subtitle2">Call history ({row.calls.length})</Typography>
              <Box sx={{ mt: 1.5, maxHeight: 400, overflow: 'auto' }}>
                {shown.map((c, i) => (
                  <Box key={`${c.row}-${i}`} sx={{ display: 'flex', gap: 1.5 }}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', pt: 0.5 }}>
                      <Box sx={{ width: 10, height: 10, borderRadius: '50%', flexShrink: 0, bgcolor: data.outcomeColors[c.outcome] || 'grey.400', border: '1px solid rgba(0,0,0,.25)' }} />
                      {i < shown.length - 1 && <Box sx={{ width: 2, flex: 1, bgcolor: 'divider', my: 0.5 }} />}
                    </Box>
                    <Box sx={{ pb: 2, minWidth: 0, flex: 1 }}>
                      <Stack direction="row" spacing={1} sx={{ justifyContent: 'space-between' }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{c.outcome || '—'}</Typography>
                        <Typography variant="caption" color="text.secondary">{fmtDate(c.date)}</Typography>
                      </Stack>
                      {c.remark && <Typography variant="body2">{c.remark}</Typography>}
                      <Typography variant="caption" color="text.secondary">
                        {[c.coordinator, c.contact, c.contactNo].filter(Boolean).join(' · ')}
                        {c.next ? ` · ${/^order\s*milega$/i.test(c.outcome.trim()) ? 'order expected by' : 'next call'} ${fmtDateTime(c.next, c.nextHasTime)}` : ''}
                      </Typography>
                    </Box>
                  </Box>
                ))}
                {older > 0 && <Typography variant="caption" color="text.secondary">+ {older} older call{older > 1 ? 's' : ''} in the CALL LOG sheet</Typography>}
                {!row.calls.length && <Typography variant="body2" color="text.secondary">No calls logged yet.</Typography>}
              </Box>
            </CardContent>
          </Card>
        </Grid>
      </Grid>
      <LogCallDialog party={row} open={logOpen} onClose={() => setLogOpen(false)} onSaved={(m) => { setToast(m); indent.reload(); }} />
      <Snackbar open={!!toast} autoHideDuration={5000} onClose={() => setToast(null)} message={toast} />
    </Box>
  );
}
