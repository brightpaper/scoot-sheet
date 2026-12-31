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
import { fetchIndent, postFactoryStatus, postIndentStatus, type EnquiryPayload, type FactoryEnquiryPayload, type IndentEnquiry, type IndentOptions } from '../lib/api';

/** Surat Indent enquiries of one party (SJAE: plus its Factory enquiries); `reload` after a write. */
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

/**
 * The Factory enquiry form (same fields as its web form), for SJAE "Order milega". The party is the
 * one being called, so it is not asked.
 */
export function FactoryEnquiryFields({ party, value, onChange, lists }: {
  party: string;
  value: FactoryEnquiryPayload;
  onChange: (v: FactoryEnquiryPayload) => void;
  lists: NonNullable<IndentOptions['factory']>;
}) {
  const set = (k: keyof FactoryEnquiryPayload) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  const sel = (k: keyof FactoryEnquiryPayload, label: string, list: { value: string; label: string }[]) => (
    <TextField select size="small" label={label} value={value[k]} onChange={set(k)} required fullWidth error={!value[k]}>
      {list.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
    </TextField>
  );
  const plain = (l: string[]) => l.map((x) => ({ value: x, label: x }));
  return (
    <Box sx={{ border: 1, borderColor: 'info.light', borderRadius: 2, overflow: 'hidden' }}>
      <Box sx={{ px: 2, py: 1, bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(2,136,209,.2)' : '#e1f5fe'), borderBottom: 1, borderColor: 'info.light' }}>
        <Typography variant="subtitle2">Factory enquiry · {party}</Typography>
        <Typography variant="caption" color="text.secondary">Goes to the Factory sheet when you save the call; the Factory gives the EQ number</Typography>
      </Box>
      <Box sx={{ p: 2, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
        {sel('type', 'Type', lists.types)}
        {sel('quality', 'Quality', plain(lists.qualities))}
        <TextField size="small" label="SIZE / GSM" value={value.sizeGsm} onChange={set('sizeGsm')} fullWidth placeholder="e.g. 83.8*85.1*230"
          slotProps={{ inputLabel: { shrink: true } }} />
        <TextField size="small" label="Qty (kg)" value={value.qty} onChange={set('qty')} required fullWidth error={!factoryQtyOk(value.qty)}
          slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
        {sel('mode', 'Mode of Communication', plain(lists.modes))}
        {sel('salesPerson', 'Sales Person Name', plain(lists.salesPeople))}
        {sel('location', 'Location', plain(lists.locations))}
      </Box>
    </Box>
  );
}

const factoryQtyOk = (q: string) => /^\d+(\.\d+)?$/.test(q.replace(/,/g, '').trim()) && Number(q.replace(/,/g, '')) > 0;
export const factoryEnquiryComplete = (e: FactoryEnquiryPayload) =>
  !!(e.type && e.quality && e.mode && e.salesPerson && e.location && factoryQtyOk(e.qty));

/** BRIGHT PAPER -> BP, SHRI JAY AMBE ENTERPRISES -> SJAE, SHRI JAY AMBE GODOWN -> SJAE Godown */
export const firmShort = (f: string) =>
  !f ? '–' : /BRIGHT/i.test(f) ? 'BP' : /GODOWN/i.test(f) ? 'SJAE Godown' : /JAY AMBE/i.test(f) ? 'SJAE' : f;

export const enquiryComplete = (e: EnquiryPayload) => !!(e.firm && e.required.trim() && e.salesPerson && e.mode && e.location && e.doer);

/**
 * One pending Factory enquiry (SJAE): the Factory step form's "Order Received or Not":
 * YES with Quality, Size, GSM (and Order QTY), or NO with the reason from its list.
 */
function FactoryPendingRow({ e, lists, company, code, onDone }: {
  e: IndentEnquiry; lists: NonNullable<IndentOptions['factory']>; company: string; code: string; onDone: (msg: string) => void;
}) {
  const [ans, setAns] = useState<'YES' | 'NO' | ''>('');
  const [quality, setQuality] = useState('');
  const [size, setSize] = useState('');
  const [gsm, setGsm] = useState('');
  const [qty, setQty] = useState(e.qty);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const num = (v: string) => /^\d+(\.\d+)?$/.test(v.replace(/,/g, '').trim()) && Number(v.replace(/,/g, '')) > 0;
  const gsmOk = num(gsm);
  const qtyOk = !qty.trim() || num(qty);
  const ready = ans === 'NO' ? !!reason : ans === 'YES' && !!quality && !!size.trim() && gsmOk && qtyOk;
  // the enquiry's own quality and size as a start, like the Factory form shows them
  const [, q0 = '', s0 = ''] = e.required.split(' · ');
  const open = (a: 'YES' | 'NO' | '') => {
    setAns(a);
    if (a === 'YES') {
      if (!quality && lists.qualities.includes(q0)) setQuality(q0);
      if (!size && s0) setSize(s0);
      if (!gsm) { const g = /\*\s*(\d+)\s*$/.exec(s0); if (g) setGsm(g[1]); }
    }
  };

  const save = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await postFactoryStatus(company, code, { eq: e.eq, status: ans as 'YES' | 'NO', quality, size, gsm, qty, reason });
      onDone(r.msg);
    } catch (x) {
      setErr((x as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ border: 1, borderColor: 'info.light', borderRadius: 2, p: 1.5 }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 0.5 }}>
        <Chip size="small" color="info" label={`Factory ${e.eq}`} sx={{ fontWeight: 700 }} />
        <Typography variant="body2" sx={{ fontWeight: 600, flex: 1, minWidth: 140 }}>{e.required || '–'}</Typography>
        <Typography variant="caption" color="text.secondary">{e.date.slice(0, 10)} · {e.qty ? `${e.qty} KG · ` : ''}{e.salesPerson}{e.mode ? ` · ${e.mode}` : ''}</Typography>
      </Stack>
      <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mt: 1 }}>
        <Typography variant="body2" sx={{ mr: 0.5 }}>Order received?</Typography>
        <Button size="small" variant={ans === 'YES' ? 'contained' : 'outlined'} color="success" onClick={() => open(ans === 'YES' ? '' : 'YES')}>Yes</Button>
        <Button size="small" variant={ans === 'NO' ? 'contained' : 'outlined'} color="error" onClick={() => open(ans === 'NO' ? '' : 'NO')}>No</Button>
      </Stack>
      {ans && (
        <Stack spacing={1.25} sx={{ mt: 1.5 }}>
          {ans === 'YES' ? (
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 1.25 }}>
              <TextField select size="small" label="Quality" value={quality} onChange={(x) => setQuality(x.target.value)} required error={!quality}>
                {lists.qualities.map((q) => <MenuItem key={q} value={q}>{q}</MenuItem>)}
              </TextField>
              <TextField size="small" label="Size" value={size} onChange={(x) => setSize(x.target.value)} required error={!size.trim()} />
              <TextField size="small" label="GSM" value={gsm} onChange={(x) => setGsm(x.target.value)} required error={!gsmOk}
                slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
              <TextField size="small" label="Order QTY (KG)" value={qty} onChange={(x) => setQty(x.target.value)} error={!qtyOk}
                helperText="Optional" slotProps={{ htmlInput: { inputMode: 'decimal' } }} />
            </Box>
          ) : (
            <TextField select size="small" label="Why no order?" value={reason} onChange={(x) => setReason(x.target.value)} required error={!reason} fullWidth>
              {lists.noReasons.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}
            </TextField>
          )}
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
        <Typography variant="subtitle2">Pending enquiries · {options?.factory ? 'Surat Indent + Factory' : 'Surat Indent'}</Typography>
        {enquiries && <Chip size="small" color={pending.length ? 'warning' : 'default'} label={`${pending.length} pending`} />}
      </Stack>
      {error && <Alert severity="error">{error}</Alert>}
      {!enquiries && !error && <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}><CircularProgress size={16} /><Typography variant="caption">Loading…</Typography></Stack>}
      {enquiries && !pending.length && <Typography variant="body2" color="text.secondary">No pending enquiry for this party.</Typography>}
      {options && pending.map((e) => (e.source === 'factory'
        ? options.factory && <FactoryPendingRow key={`f:${e.eq}`} e={e} lists={options.factory} company={company} code={code} onDone={(m) => { onSaved?.(m); reload(); }} />
        : <PendingRow key={e.eq} e={e} options={options} company={company} code={code} onDone={(m) => { onSaved?.(m); reload(); }} />
      ))}
      {!!done.length && (
        <Box>
          <Typography variant="caption" color="text.secondary">Answered</Typography>
          {done.map((e) => (
            <Stack key={`${e.source}:${e.eq}`} direction="row" spacing={1} sx={{ alignItems: 'center', py: 0.25, flexWrap: 'wrap' }}>
              <Chip size="small" variant="outlined" label={e.source === 'factory' ? `Factory ${e.eq}` : e.eq} />
              <Chip size="small" color={e.status === 'YES' ? 'success' : 'error'} label={e.status} sx={{ height: 20 }} />
              <Typography variant="caption" color="text.secondary">
                {e.date.slice(0, 10)} · {e.source === 'factory' ? 'Factory' : firmShort(e.firm)} · {e.required}{e.source !== 'factory' && e.supplier ? ` · ${e.supplier}` : ''}{e.qty ? ` · ${e.qty} KG` : ''}{e.po ? ` · ${e.source === 'factory' ? 'Agreement' : 'PO'} ${e.po}` : ''}
              </Typography>
            </Stack>
          ))}
        </Box>
      )}
    </Stack>
  );
  return card ? <Card><CardContent>{body}</CardContent></Card> : body;
}
