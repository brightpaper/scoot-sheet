import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import AlarmIcon from '@mui/icons-material/AlarmOn';
import PhoneIcon from '@mui/icons-material/Phone';
import { useData } from '../data/DataContext';
import type { CallRow, ScootRow } from '../lib/analytics';
import CallHistory from './CallHistory';

/** The pop-up comes this many minutes before the next-call time. */
export const REMIND_BEFORE_MIN = 10;
const SHOW_UNTIL_MIN_AFTER = 30; // still shown if the app is opened up to 30 min late
const SNOOZE_MIN = 5;
const CHECK_EVERY_MS = 15_000;

/* ---------- sound + notification permission ---------- */

let audioCtx: AudioContext | null = null;

/**
 * Call from a click (e.g. Save call): browsers allow sound and ask for notification
 * permission only after the user has clicked something.
 */
export function prepareReminders() {
  try {
    audioCtx ??= new AudioContext();
    if (audioCtx.state === 'suspended') void audioCtx.resume();
  } catch { /* no audio */ }
  if ('Notification' in window && Notification.permission === 'default') void Notification.requestPermission();
  void registerSw();
}

function registerSw() {
  if (!('serviceWorker' in navigator)) return Promise.resolve(null);
  return navigator.serviceWorker.register('/sw.js').catch(() => null);
}

/** Two short beeps. */
function beep() {
  if (!audioCtx) return;
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  const t0 = audioCtx.currentTime;
  for (const [start, freq] of [[0, 880], [0.25, 1175]] as const) {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'square';
    o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t0 + start);
    g.gain.exponentialRampToValueAtTime(0.25, t0 + start + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + start + 0.2);
    o.connect(g).connect(audioCtx.destination);
    o.start(t0 + start);
    o.stop(t0 + start + 0.22);
  }
}

async function systemNotify(title: string, body: string, tag: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  const opts: NotificationOptions = { body, tag, requireInteraction: true, icon: '/favicon.svg' };
  try {
    // Android Chrome only allows notifications through a service worker
    const reg = await registerSw();
    if (reg) { await reg.showNotification(title, opts); return; }
  } catch { /* fall through */ }
  try {
    const n = new Notification(title, opts);
    n.onclick = () => { window.focus(); n.close(); };
  } catch { /* not supported */ }
}

/* ---------- which reminders are due ---------- */

interface Due { key: string; row: ScootRow; call: CallRow; at: Date }

const keyOf = (company: string, code: string, at: Date) => `rem:${company}:${code}:${at.getTime()}`;

/** done = never again; a number = snoozed until that time */
function isHidden(key: string, now: number) {
  const v = localStorage.getItem(key);
  if (!v) return false;
  if (v === 'done') return true;
  return Number(v) > now;
}

/* ---------- component ---------- */

/**
 * Watches every party's newest call. If it has a next-call TIME, a big pop-up, beeps and a
 * phone/computer notification come REMIND_BEFORE_MIN minutes before it.
 * Works while the app is open (the tab may be in the background).
 */
export default function CallReminder() {
  const { model, data, companyId } = useData();
  const navigate = useNavigate();
  const t = useTheme();
  const phone = useMediaQuery(t.breakpoints.down('sm'));
  const [now, setNow] = useState(() => Date.now());
  const [, force] = useState(0);
  const notified = useRef(new Set<string>());

  // tick
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), CHECK_EVERY_MS);
    const vis = () => setNow(Date.now());
    document.addEventListener('visibilitychange', vis);
    // any click unlocks sound for later
    const unlock = () => { try { audioCtx ??= new AudioContext(); if (audioCtx.state === 'suspended') void audioCtx.resume(); } catch { /* */ } };
    window.addEventListener('pointerdown', unlock);
    return () => { clearInterval(id); document.removeEventListener('visibilitychange', vis); window.removeEventListener('pointerdown', unlock); };
  }, []);

  // candidates: each party's newest call, with a time, for this user
  const candidates = useMemo<Due[]>(() => {
    if (!model || !data) return [];
    const mine = (c: CallRow) => data.user.owner || data.user.scope.includes(c.coordinator);
    const out: Due[] = [];
    for (const row of model.rows) {
      const c = row.calls[0];
      if (!c || !c.next || !c.nextHasTime || !mine(c)) continue;
      out.push({ key: keyOf(companyId, row.code, c.next), row, call: c, at: c.next });
    }
    return out.sort((a, b) => a.at.getTime() - b.at.getTime());
  }, [model, data, companyId]);

  const due = candidates.filter((d) => {
    const ms = d.at.getTime();
    return now >= ms - REMIND_BEFORE_MIN * 60_000 && now <= ms + SHOW_UNTIL_MIN_AFTER * 60_000 && !isHidden(d.key, now);
  });
  const cur = due[0];

  // beep while the pop-up is open; send one system notification per reminder
  useEffect(() => {
    if (!cur) return;
    const mins = Math.round((cur.at.getTime() - Date.now()) / 60_000);
    const when = cur.at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
    if (!notified.current.has(cur.key)) {
      notified.current.add(cur.key);
      void systemNotify(
        `Call ${cur.row.name} at ${when}`,
        `${mins > 0 ? `In ${mins} min` : 'Now'} · ${cur.call.contact || cur.row.owner || ''} ${cur.call.contactNo || cur.row.mobile || ''}`.trim(),
        cur.key,
      );
      try { navigator.vibrate?.([600, 200, 600, 200, 600]); } catch { /* */ }
    }
    beep();
    const id = setInterval(beep, 1500);
    const stop = setTimeout(() => clearInterval(id), 2 * 60_000); // beeps for 2 minutes at most
    const oldTitle = document.title;
    const tid = setInterval(() => { document.title = document.title === oldTitle ? `📞 Call ${cur.row.name}` : oldTitle; }, 1000);
    return () => { clearInterval(id); clearTimeout(stop); clearInterval(tid); document.title = oldTitle; };
  }, [cur]);

  if (!cur) return null;

  const close = (value: string) => { localStorage.setItem(cur.key, value); force((x) => x + 1); setNow(Date.now()); };
  const mins = Math.round((cur.at.getTime() - now) / 60_000);
  const when = cur.at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  const num = (cur.call.contactNo || cur.row.mobile || '').replace(/\D/g, '').slice(-10);
  const who = cur.call.contact || cur.row.owner;

  return (
    <Dialog open fullScreen={phone} fullWidth maxWidth="sm" slotProps={{ paper: { sx: { borderTop: `8px solid ${t.palette.error.main}` } } }}>
      <DialogContent sx={{ textAlign: 'center', py: 4 }}>
        <Box
          sx={{
            width: 96, height: 96, mx: 'auto', mb: 2, borderRadius: '50%', display: 'grid', placeItems: 'center',
            bgcolor: 'error.main', color: 'error.contrastText',
            animation: 'remPulse 1s ease-in-out infinite',
            '@keyframes remPulse': { '0%,100%': { transform: 'scale(1)' }, '50%': { transform: 'scale(1.12)' } },
          }}
        >
          <AlarmIcon sx={{ fontSize: 56 }} />
        </Box>
        <Typography variant="h6" color="error" sx={{ fontWeight: 700 }}>
          {mins > 0 ? `Call in ${mins} minute${mins === 1 ? '' : 's'}` : mins === 0 ? 'Call now' : `Call was due ${-mins} min ago`}
        </Typography>
        <Typography variant="h3" sx={{ fontWeight: 700, my: 1, wordBreak: 'break-word', fontSize: { xs: 30, sm: 40 } }}>{cur.row.name}</Typography>
        <Typography variant="h5" color="text.secondary">at {when}</Typography>
        <Stack spacing={0.5} sx={{ mt: 3 }}>
          {who && <Typography variant="h6">{who}</Typography>}
          {num && <Typography variant="h5" sx={{ fontWeight: 600, letterSpacing: 1 }}>{num}</Typography>}
          <Typography color="text.secondary">{cur.row.code} · {cur.call.coordinator}</Typography>
        </Stack>
        <Box sx={{ mt: 2.5 }}>
          <CallHistory calls={cur.row.calls} max={3} />
        </Box>
        {due.length > 1 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>+{due.length - 1} more reminder{due.length > 2 ? 's' : ''} after this</Typography>}
      </DialogContent>
      <DialogActions sx={{ flexDirection: 'column', gap: 1, p: 3, '& > :not(style) ~ :not(style)': { ml: 0 } }}>
        {num && (
          <Button fullWidth size="large" variant="contained" color="success" startIcon={<PhoneIcon />} href={`tel:${num}`} onClick={() => close('done')}>
            Call {num}
          </Button>
        )}
        <Stack direction="row" spacing={1} sx={{ width: '100%' }}>
          <Button fullWidth size="large" variant="outlined" onClick={() => close(String(Date.now() + SNOOZE_MIN * 60_000))}>Snooze {SNOOZE_MIN} min</Button>
          <Button fullWidth size="large" variant="outlined" onClick={() => { close('done'); navigate(`/party/${encodeURIComponent(cur.row.code)}`); }}>Open party</Button>
        </Stack>
        <Button fullWidth size="large" onClick={() => close('done')}>Dismiss</Button>
      </DialogActions>
    </Dialog>
  );
}
