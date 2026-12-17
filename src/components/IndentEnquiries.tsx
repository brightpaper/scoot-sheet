import { useCallback, useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Autocomplete from '@mui/material/Autocomplete';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { fetchIndent, postIndentStatus, type EnquiryPayload, type IndentEnquiry, type IndentOptions } from '../lib/api';

/** Surat Indent enquiries of one party; `reload` after a write. */
export function useIndent(company: string, code: string | null) {
  const [enquiries, setEnquiries] = useState<IndentEnquiry[] | null>(null);
  const [options, setOptions] = useState<IndentOptions | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    if (!code) return;
    setError(null);
    fetchIndent(company, code)
      .then((r) => { setEnquiries(r.enquiries); setOptions(r.options); })
      .catch((e: Error) => setError(e.message));
  }, [company, code]);
  useEffect(() => { setEnquiries(null); reload(); }, [reload]);
  return { enquiries, options, error, reload };
}

/**
 * The Surat Indent enquiry form (same fields as its web form). Party is the one being called;
 * Sales Person is fixed for a Marketing Executive and a choice for owners.
 */
export function EnquiryFields({ value, onChange, options }: {
  value: EnquiryPayload;
  onChange: (v: EnquiryPayload) => void;
  options: IndentOptions;
}) {
  const set = (k: keyof EnquiryPayload) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  const sel = (k: keyof EnquiryPayload, label: string, list: string[], disabled = false) => (
    <TextField select size="small" label={label} value={value[k]} onChange={set(k)} required fullWidth disabled={disabled} error={!value[k]}>
      {list.map((o) => <MenuItem key={o} value={o}>{o.replace(/^Through /, '')}</MenuItem>)}
    </TextField>
  );
  return (
    <Box sx={{ border: 1, borderColor: 'success.light', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ px: 2, py: 1, bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(46,125,50,.25)' : '#e8f5e9'), borderBottom: 1, borderColor: 'success.light' }}>
        <Typography variant="subtitle2">Surat Indent enquiry</Typography>
        <Typography variant="caption" color="text.secondary">Goes to the Enquiry Sheet when you save the call</Typography>
      </Box>
      <Box sx={{ p: 2, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        <Box sx={{ gridColumn: '1 / -1' }}>
          <TextField size="small" label="Required" value={value.required} onChange={set('required')} required fullWidth
            error={!value.required.trim()} placeholder="e.g. Natural craft rates, 120 GSM gold" slotProps={{ inputLabel: { shrink: true } }} />
        </Box>
        <Box sx={{ gridColumn: '1 / -1' }}>{sel('firm', 'Firm Name', options.firms)}</Box>
        {sel('salesPerson', 'Sales Person Name', options.salesPeople, !!options.salesPerson)}
        {sel('doer', 'Doer Name', options.doers)}
        {sel('mode', 'Mode of Communication', options.modes)}
        {sel('location', 'Location', options.locations)}
      </Box>
    </Box>
  );
}

/** BRIGHT PAPER -> BP, SHRI JAY AMBE ENTERPRISES -> SJAE, SHRI JAY AMBE GODOWN -> SJAE Godown */
export const firmShort = (f: string) =>
  !f ? '–' : /BRIGHT/i.test(f) ? 'BP' : /GODOWN/i.test(f) ? 'SJAE Godown' : /JAY AMBE/i.test(f) ? 'SJAE' : f;

export const enquiryComplete = (e: EnquiryPayload) => !!(e.firm && e.required.trim() && e.salesPerson && e.mode && e.location && e.doer);

/** One pending enquiry: "Order received?" YES (supplier + qty) / NO. */
function PendingRow({ e, options, company, code, onDone }: {
  e: IndentEnquiry; options: IndentOptions; company: string; code: string; onDone: (msg: string) => void;
}) {
  const [ans, setAns] = useState<'YES' | 'NO' | ''>('');
  const [supplier, setSupplier] = useState<string | null>(null);
  const [qty, setQty] = useState('');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const qtyOk = /^\d+(\.\d+)?$/.test(qty.replace(/,/g, '')) && Number(qty.replace(/,/g, '')) > 0;
  const ready = ans === 'NO' || (ans === 'YES' && !!supplier && qtyOk);

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await postIndentStatus(company, code, { eq: e.eq, status: ans as 'YES' | 'NO', supplier: supplier || '', qty, remark });
      onDone(r.msg);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ border: 1, borderColor: 'warning.light', borderRadius: 2, p: 1.5 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
        <Chip size="small" color="warning" label={e.eq} sx={{ fontWeight: 700 }} />
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, minWidth: 140 }}>{e.required || '–'}</Typography>
        <Typography variant="caption" color="text.secondary">{e.date.slice(0, 10)} · {firmShort(e.firm)} · {e.salesPerson}{e.mode ? ` · ${e.mode.replace(/^Through /, '')}` : ''}</Typography>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
        <Typography variant="body2" sx={{ mr: 0.5 }}>Order received?</Typography>
        <Button size="small" variant={ans === 'YES' ? 'contained' : 'outlined'} color="success" onClick={() => setAns(ans === 'YES' ? '' : 'YES')}>Yes</Button>
        <Button size="small" variant={ans === 'NO' ? 'contained' : 'outlined'} color="error" onClick={() => setAns(ans === 'NO' ? '' : 'NO')}>No</Button>
      </Stack>
      {ans && (
        <Stack spacing={1.25} sx={{ mt: 1.5 }}>
          {ans === 'YES' && (
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.25}>
              <Autocomplete size="small" options={options.suppliers} value={supplier} onChange={(_, v) => setSupplier(v)} sx={{ flex: 2 }}
                renderInput={(p) => <TextField {...p} label="Supplier Name" required error={!supplier} />} />
              <TextField size="small" label="QTY (KG)" value={qty} onChange={(x) => setQty(x.target.value)} required error={!qtyOk} sx={{ flex: 1 }}
                slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
            </Stack>
          )}
          <TextField size="small" label="Remark" value={remark} onChange={(x) => setRemark(x.target.value)} fullWidth
            placeholder={ans === 'NO' ? 'Why no order?' : 'Optional'} />
          {err && <Alert severity="error">{err}</Alert>}
          <Box>
            <Button variant="contained" size="small" disabled={!ready || busy} onClick={save}>
              {busy ? 'Saving…' : ans === 'YES' ? 'Save · order received' : 'Save · no order'}
            </Button>
          </Box>
        </Stack>
      )}
    </Box>
  );
}

/** Pending Surat Indent enquiries of a party, with the YES / NO step, plus the last few answered ones. */
export default function PendingEnquiries({ company, code, indent, onSaved, card = true }: {
  company: string;
  code: string;
  indent: ReturnType<typeof useIndent>;
  onSaved?: (msg: string) => void;
  card?: boolean;
}) {
  const { enquiries, options, error, reload } = indent;
  const pending = (enquiries ?? []).filter((e) => !e.status);
  const done = (enquiries ?? []).filter((e) => e.status).slice(0, 3);

  const body = (
    <Stack spacing={1.25}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
        <Typography variant="subtitle2">Pending enquiries · Surat Indent</Typography>
        {enquiries && <Chip size="small" color={pending.length ? 'warning' : 'default'} label={`${pending.length} pending`} />}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!enquiries && !error && <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><CircularProgress size={16} /><Typography variant="caption">Loading…</Typography></Stack>}
      {enquiries && !pending.length && <Typography variant="body2" color="text.secondary">No pending enquiry for this party.</Typography>}
      {options && pending.map((e) => (
        <PendingRow key={e.eq} e={e} options={options} company={company} code={code} onDone={(m) => { onSaved?.(m); reload(); }} />
      ))}
      {!!done.length && (
        <Box>
          <Typography variant="caption" color="text.secondary">Answered</Typography>
          {done.map((e) => (
            <Stack key={e.eq} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.25, flexWrap: 'wrap' }}>
              <Chip size="small" variant="outlined" label={e.eq} />
              <Chip size="small" color={e.status === 'YES' ? 'success' : 'error'} label={e.status} sx={{ height: 20 }} />
              <Typography variant="caption" color="text.secondary">
                {e.date.slice(0, 10)} · {firmShort(e.firm)} · {e.required}{e.supplier ? ` · ${e.supplier}` : ''}{e.qty ? ` · ${e.qty} KG` : ''}{e.po ? ` · PO ${e.po}` : ''}
              </Typography>
            </Stack>
          ))}
        </Box>
      )}
    </Stack>
  );
  return card ? <Card><CardContent>{body}</CardContent></Card> : body;
}
