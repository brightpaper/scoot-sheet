import { useEffect, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { useData } from '../data/DataContext';
import type { ScootRow } from '../lib/analytics';
import { postCall, postEnquiry, type EnquiryPayload } from '../lib/api';
import PendingEnquiries, { EnquiryFields, enquiryComplete, useIndent } from './IndentEnquiries';
import CallHistory from './CallHistory';
import { REMIND_BEFORE_MIN, prepareReminders } from './CallReminder';
import { mobileList } from '../lib/followup';
import { callerOf } from '../lib/analytics';

/**
 * Call form — same fields and rules as the Apps Script dialog (submitCallLog):
 * outcome required, 10-digit contact number, optional next-call date.
 * The call goes under the party's Sales Co-ordinator (its Marketing Executive when it has none);
 * owners pick the name. The server enforces it.
 */
export default function LogCallDialog({ party, open, onClose, onSaved }: { party: ScootRow | null; open: boolean; onClose: () => void; onSaved?: (msg: string) => void }) {
  const { data, companyId, addLocalCall, salesCors } = useData();
  // "Called by" lists only the Sales Co-ordinators (they make every call); all names if none is known
  const callers = data ? (data.salesmen.filter((s) => salesCors.includes(s)).length ? data.salesmen.filter((s) => salesCors.includes(s)) : data.salesmen) : [];
  const [salesman, setSalesman] = useState('');
  const [outcome, setOutcome] = useState('');
  const [remark, setRemark] = useState('');
  const [contact, setContact] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [next, setNext] = useState('');
  const [nextTime, setNextTime] = useState('');
  // "Order milega": no next call; the date box asks when the order is expected instead
  const won = /^order\s*milega$/i.test(outcome.trim());
  // SJAE: "Order milega" goes to the Factory, through the Factory's own enquiry form (its EQ counter)
  const toFactory = companyId === 'sjae';
  const needEnq = won && !toFactory;
  const [copied, setCopied] = useState(false);
  useEffect(() => { if (won) setNextTime(''); }, [won]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const owner = !!data?.user.owner;

  // Surat Indent: "Order milega" files an enquiry there; pending ones get their YES / NO here
  const indent = useIndent(companyId, open && party ? party.code : null);
  const blankEnq: EnquiryPayload = { firm: '', required: '', salesPerson: '', mode: '', location: '', doer: '' };
  const [enq, setEnq] = useState<EnquiryPayload>(blankEnq);
  const [enqDone, setEnqDone] = useState(''); // EQ number already filed (call save failed after it)
  const opts = indent.options;
  useEffect(() => {
    if (!won || !opts || !party) return;
    const pick = (list: string[], v: string) => list.find((x) => x.toUpperCase() === v.trim().toUpperCase()) || '';
    setEnq((e) => ({
      firm: e.firm || opts.firm,
      required: e.required,
      salesPerson: opts.salesPerson || e.salesPerson || pick(opts.salesPeople, party.coordinator) || pick(opts.salesPeople, salesman),
      mode: e.mode || 'Through Call',
      location: e.location || pick(opts.locations, party.city || ''),
      doer: e.doer || pick(opts.doers, localStorage.getItem('indentDoer') || ''),
    }));
  }, [won, opts, party, salesman]);
  const pendingCount = (indent.enquiries ?? []).filter((e) => !e.status).length;

  useEffect(() => {
    if (open && party && data) {
      // owner: the party's Sales Co-ordinator, else the Sales Co-ordinator who called it last, else the last one picked here
      const known = (s?: string) => (s && callers.includes(s) ? s : '');
      setSalesman(owner
        ? known(party.salesCor) || known(party.calls.find((c) => known(c.coordinator))?.coordinator) || known(localStorage.getItem('salesman') || '')
        : callerOf(data.user, party) || data.user.name);
      setOutcome('');
      setRemark('');
      // Like Code.gs: the newest non-empty contact / number from this party's calls,
      // then the Code sheet's owner / mobile. Number must be a valid 10-digit mobile (+91 removed).
      const lastWith = (k: 'contact' | 'contactNo') => party.calls.find((c) => String(c[k] || '').trim())?.[k] || '';
      const digits10 = (s: string) => mobileList(s)[0] || '';
      setContact(lastWith('contact') || party.owner || '');
      setContactNo(digits10(lastWith('contactNo')) || digits10(party.mobile || ''));
      setNext('');
      setNextTime('');
      setErr(null);
      setEnq({ firm: '', required: '', salesPerson: '', mode: '', location: '', doer: '' });
      setEnqDone('');
      setCopied(false);
    }
  }, [open, party, data, owner]);

  if (!party || !data) return null;

  const digits = contactNo.replace(/\D/g, '');
  const phoneOk = !digits || digits.length >= 10;

  const submit = async () => {
    setBusy(true);
    setErr(null);
    // a time means a reminder: ask for notification + sound permission now, while the click counts
    if (next && nextTime) prepareReminders();
    try {
      // enquiry first, so the call remark can carry its EQ number; never filed twice on a retry
      let eq = enqDone;
      if (needEnq && !eq) {
        eq = (await postEnquiry(companyId, party.code, enq)).eq;
        setEnqDone(eq);
        localStorage.setItem('indentDoer', enq.doer);
      }
      const callRemark = eq ? [remark.trim(), `Enquiry ${eq}`].filter(Boolean).join(' · ') : remark;
      const nextVal = next ? (nextTime ? `${next}T${nextTime}` : next) : '';
      let r;
      try {
        r = await postCall({ company: companyId, code: party.code, outcome, remark: callRemark, contact, contactNo, next: nextVal, salesman: owner ? salesman : undefined });
      } catch (e) {
        throw new Error(eq ? `Enquiry ${eq} was sent to Surat Indent, but the call was not saved: ${(e as Error).message} Press Save again (the enquiry is not sent twice).` : (e as Error).message);
      }
      if (eq) r = { ...r, msg: `${r.msg} Enquiry ${eq} sent to Surat Indent.` };
      if (owner) localStorage.setItem('salesman', salesman);
      addLocalCall(r.call);
      onSaved?.(r.msg);
      onClose();
    } catch (e) {
      setErr((e as Error).message); // server message shown verbatim
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        Log call
        <Typography variant="body2" color="text.secondary">{party.name} · {party.code}</Typography>
        <Typography variant="body2" color="text.secondary">Marketing Executive: <b>{party.coordinator || '–'}</b></Typography>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <CallHistory calls={party.calls} max={3} />
          {pendingCount > 0 && <PendingEnquiries company={companyId} code={party.code} indent={indent} onSaved={onSaved} card={false} />}
          {owner ? (
            <TextField select label="Called by (Sales Co-ordinator)" value={salesman} onChange={(e) => setSalesman(e.target.value)} required
              error={!salesman} helperText={salesman ? undefined : 'Pick the Sales Co-ordinator who made this call: this party has none in the Company Master'}>
              {callers.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </TextField>
          ) : (
            <TextField label="Called by" value={salesman} disabled helperText={party.salesCor ? 'Calls for this party are logged under its Sales Co-ordinator.' : 'This party has no Sales Co-ordinator, so the call goes under its Marketing Executive.'} />
          )}
          <TextField select label="Outcome" value={outcome} onChange={(e) => setOutcome(e.target.value)} required>
            {data.outcomes.map((o) => (
              <MenuItem key={o} value={o}>
                <Box component="span" sx={{ width: 10, height: 10, borderRadius: '50%', mr: 1, display: 'inline-block', bgcolor: data.outcomeColors[o] || '#eee', border: '1px solid rgba(0,0,0,.2)' }} />
                {o}
              </MenuItem>
            ))}
          </TextField>
          <TextField label="Remark" value={remark} onChange={(e) => setRemark(e.target.value)} multiline minRows={2} />
          <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
            <TextField label="Contact Person" value={contact} onChange={(e) => setContact(e.target.value)} fullWidth />
            <TextField
              label="Contact Number" value={contactNo} onChange={(e) => setContactNo(e.target.value)} fullWidth
              error={!phoneOk} helperText={phoneOk ? '10 digits (+91 is removed)' : 'Must be 10 digits'} slotProps={{ htmlInput: { inputMode: 'tel' } }}
            />
          </Stack>
          {won && toFactory ? (
            <Stack spacing={2}>
              <Box sx={{ border: 1, borderColor: 'info.light', borderRadius: 2, overflow: 'hidden' }}>
                <Box sx={{ px: 2, py: 1, bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(2,136,209,.2)' : '#e1f5fe'), borderBottom: 1, borderColor: 'info.light' }}>
                  <Typography variant="subtitle2">Factory enquiry</Typography>
                  <Typography variant="caption" color="text.secondary">SJAE orders go to the Factory. Fill the enquiry in the Factory form: it gives the EQ number.</Typography>
                </Box>
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1} sx={{ p: 2, alignItems: { sm: 'center' } }}>
                  {indent.options?.factory?.formUrl ? (
                    <Button variant="contained" color="info" href={indent.options.factory.formUrl} target="_blank" rel="noopener">Open Factory enquiry form</Button>
                  ) : (
                    <Typography variant="body2" color="text.secondary">{indent.options ? 'The Factory form link is not set yet.' : 'Loading…'}</Typography>
                  )}
                  <Button variant="outlined" size="small" onClick={() => { navigator.clipboard?.writeText(party.name).then(() => setCopied(true), () => {}); }}>
                    {copied ? 'Party name copied' : 'Copy party name'}
                  </Button>
                </Stack>
              </Box>
              <TextField
                label="Order expected by" type="date" value={next} onChange={(e) => setNext(e.target.value)} fullWidth
                slotProps={{ inputLabel: { shrink: true } }}
                helperText="Optional · no next call needed. If the bill has not come by this date, call the party again."
              />
            </Stack>
          ) : won ? (
            <Stack spacing={2}>
            {opts ? <EnquiryFields value={enq} onChange={setEnq} options={opts} />
              : indent.error ? <Alert severity="error">Surat Indent could not be opened: {indent.error}</Alert>
              : <Typography variant="caption" color="text.secondary">Loading the Surat Indent form…</Typography>}
            {enqDone && <Alert severity="info">Enquiry {enqDone} is already in Surat Indent.</Alert>}
            <TextField
              label="Order expected by" type="date" value={next} onChange={(e) => setNext(e.target.value)} fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Optional · no next call needed. If the bill has not come by this date, call the party again."
            />
            </Stack>
          ) : (
            <Stack direction="row" spacing={2}>
              <TextField
                label="Next call on" type="date" value={next} onChange={(e) => setNext(e.target.value)} fullWidth
                slotProps={{ inputLabel: { shrink: true } }} helperText="Optional"
              />
              <TextField
                label="Time" type="time" value={nextTime} onChange={(e) => setNextTime(e.target.value)} fullWidth disabled={!next}
                slotProps={{ inputLabel: { shrink: true }, htmlInput: { step: 300 } }}
                helperText={next && nextTime ? `Reminder pops up ${REMIND_BEFORE_MIN} min before` : 'Optional · gives a reminder'}
              />
            </Stack>
          )}
          {err && <Alert severity="error">{err}</Alert>}
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        {!busy && (!outcome || !salesman || !phoneOk || (needEnq && !enqDone && !enquiryComplete(enq))) && (
          <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
            Fill {[!salesman && 'Called by', !outcome && 'Outcome', !phoneOk && 'a 10-digit number',
              needEnq && !enqDone && !enquiryComplete(enq) && 'the enquiry'].filter(Boolean).join(', ')} to save
          </Typography>
        )}
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={busy || !outcome || !salesman || !phoneOk || (needEnq && !enqDone && !enquiryComplete(enq))}>
          {busy ? 'Saving…' : 'Save call'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
