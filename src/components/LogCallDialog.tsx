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
import { postCall } from '../lib/api';
import CallHistory from './CallHistory';
import { REMIND_BEFORE_MIN, prepareReminders } from './CallReminder';
import { mobileList } from '../lib/followup';

/**
 * Call form — same fields and rules as the Apps Script dialog (submitCallLog):
 * outcome required, 10-digit contact number, optional next-call date.
 * A marketing executive always logs under their own name; the server enforces it.
 */
export default function LogCallDialog({ party, open, onClose, onSaved }: { party: ScootRow | null; open: boolean; onClose: () => void; onSaved?: (msg: string) => void }) {
  const { data, companyId, addLocalCall } = useData();
  const [salesman, setSalesman] = useState('');
  const [outcome, setOutcome] = useState('');
  const [remark, setRemark] = useState('');
  const [contact, setContact] = useState('');
  const [contactNo, setContactNo] = useState('');
  const [next, setNext] = useState('');
  const [nextTime, setNextTime] = useState('');
  // "Order milega": no next call; the date box asks when the order is expected instead
  const won = /^order\s*milega$/i.test(outcome.trim());
  // "Order mil gaya": the order is already in hand, so no date at all
  const got = /^order\s*mil\s*gaya$/i.test(outcome.trim());
  useEffect(() => { if (won) setNextTime(''); }, [won]);
  useEffect(() => { if (got) { setNext(''); setNextTime(''); } }, [got]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const owner = !!data?.user.owner;

  useEffect(() => {
    if (open && party && data) {
      // owner: the party's Marketing Executive, else whoever called this party last, else the last one picked here
      const known = (s?: string) => (s && data.salesmen.includes(s) ? s : '');
      setSalesman(owner
        ? known(party.coordinator) || known(party.calls.find((c) => known(c.coordinator))?.coordinator) || known(localStorage.getItem('salesman') || '')
        : data.user.name);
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
      const nextVal = next ? (nextTime ? `${next}T${nextTime}` : next) : '';
      const r = await postCall({ company: companyId, code: party.code, outcome, remark, contact, contactNo, next: nextVal, salesman: owner ? salesman : undefined });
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
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <CallHistory calls={party.calls} max={3} />
          {owner ? (
            <TextField select label="Marketing Executive" value={salesman} onChange={(e) => setSalesman(e.target.value)} required
              error={!salesman} helperText={salesman ? undefined : 'Pick who made this call — this party has no Marketing Executive in the Company Master'}>
              {data.salesmen.map((c) => (
                <MenuItem key={c} value={c}>{c}</MenuItem>
              ))}
            </TextField>
          ) : (
            <TextField label="Marketing Executive" value={data.user.name} disabled helperText="Calls are always logged under your own name." />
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
          {got ? (
            <Alert severity="success">Order received. No next call is needed; write the quality / quantity in the remark if you like.</Alert>
          ) : won ? (
            <TextField
              label="Order expected by" type="date" value={next} onChange={(e) => setNext(e.target.value)} fullWidth
              slotProps={{ inputLabel: { shrink: true } }}
              helperText="Optional · no next call needed. If the bill has not come by this date, call the party again."
            />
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
        {!busy && (!outcome || !salesman || !phoneOk) && (
          <Typography variant="caption" color="text.secondary" sx={{ mr: 'auto' }}>
            Fill {[!salesman && 'Marketing Executive', !outcome && 'Outcome', !phoneOk && 'a 10-digit number'].filter(Boolean).join(', ')} to save
          </Typography>
        )}
        <Button onClick={onClose} disabled={busy}>Cancel</Button>
        <Button variant="contained" onClick={submit} disabled={busy || !outcome || !salesman || !phoneOk}>
          {busy ? 'Saving…' : 'Save call'}
        </Button>
      </DialogActions>
    </Dialog>
  );
}
