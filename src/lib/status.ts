/**
 * STATUS — exact mirror of statusOf_() in Code.gs (and of the COMP!Q formula built by setupStatus()).
 * Three implementations must agree: setupStatus(), statusOf_() and this file.
 * Change one -> change all three, and keep status.test.ts green.
 * Status is calculated on QTY (KG), never on rupees.
 */

export type StatusKind = 'red' | 'amber' | 'dormant' | 'green';
// NEW (switched off): to bring it back use this type instead and remove the // on every "NEW (switched off)" line
// export type StatusKind = 'red' | 'amber' | 'fresh' | 'dormant' | 'green';

export const STATUS_CFG = {
  DROP_ALERT_PCT: 40, // CFG.DROP_ALERT_PCT
  WARN_PCT: 15, // CFG.STATUS.WARN_PCT
  LOW_PCT: 20, // CFG.STATUS.LOW_PCT
};

/** formatIndian_() from Code.gs: Indian 2,2,3 grouping of a rounded number */
export function formatIndian(num: number): string {
  const rounded = Math.round(Number(num) || 0);
  const sign = rounded < 0 ? '-' : '';
  const s = String(Math.abs(rounded));
  if (s.length <= 3) return sign + s;
  const last3 = s.slice(-3);
  const rest = s.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',');
  return sign + rest + ',' + last3;
}

export interface StatusResult {
  label: string;
  kind: StatusKind;
  gap: number;
  cur3: number;
  avg: number;
}

export function statusOf(lyQty: number, q: [number, number, number]): StatusResult {
  const RED = STATUS_CFG.DROP_ALERT_PCT || 40;
  const WARN = STATUS_CFG.WARN_PCT || 15;
  const LOWF = (STATUS_CFG.LOW_PCT || 20) / 100;

  const cur = q[0] + q[1] + q[2];
  const avg = cur / 3;
  const zeros = q.filter((x) => x === 0).length;
  const best = Math.max(q[0], q[1], q[2]);

  // NEW (switched off):
  // const gapAfter = (q[1] === 0 && q[0] > 0) || (q[2] === 0 && (q[0] > 0 || q[1] > 0));
  // const isNew = lyQty === 0 && cur > 0 && !gapAfter;

  const low = q.filter((x) => x > 0 && best > 0 && x < best * LOWF).length;

  const drop = lyQty > 0 ? Math.round(((avg - lyQty) / lyQty) * 100) : avg > 0 ? 100 : 0;

  const gap = Math.max(0, Math.round(lyQty - avg));

  let label: string;
  let kind: StatusKind;

  if (cur === 0 && lyQty === 0) { label = 'DORMANT · NO BUSINESS'; kind = 'dormant'; }
  else if (cur === 0) { label = 'NO ORDER · 3 MONTHS'; kind = 'red'; }
  // NEW (switched off):
  // else if (isNew) { label = 'NEW · RECENTLY STARTED'; kind = 'fresh'; }
  else if (zeros >= 2) { label = 'DOWN · ' + zeros + ' MONTHS NIL'; kind = 'red'; }
  else if (drop <= -RED) { label = 'DOWN ' + Math.abs(drop) + '%'; kind = 'red'; }
  else if (zeros === 1) { label = 'WATCH · 1 MONTH NIL'; kind = 'amber'; }
  else if (drop <= -WARN) { label = 'WATCH · DOWN ' + Math.abs(drop) + '%'; kind = 'amber'; }
  else if (low >= 1) { label = 'UNEVEN · ' + low + ' MONTH LOW'; kind = 'amber'; }
  else if (drop >= 15) { label = 'UP ' + formatIndian(avg - lyQty) + ' KG'; kind = 'green'; }
  else { label = 'STEADY'; kind = 'green'; }

  return { label, kind, gap, cur3: cur, avg };
}

/** KIND_RANK from Code.gs — list sort order: red -> amber -> dormant -> green.
 * No NEW status any more (removed on purpose; differs from Code.gs): a party new last year simply gets its sale status. */
export const KIND_RANK: Record<StatusKind, number> = { red: 0, amber: 1, dormant: 2, green: 3 };
// NEW (switched off): export const KIND_RANK: Record<StatusKind, number> = { red: 0, amber: 1, fresh: 2, dormant: 3, green: 4 };

/**
 * kindOf() — colour from status TEXT. Order trap: check WATCH/UNEVEN before DOWN,
 * otherwise "WATCH · DOWN 23%" turns red.
 */
export function kindOf(text: string): StatusKind {
  const t = String(text || '').toUpperCase();
  if (t.indexOf('WATCH') >= 0 || t.indexOf('UNEVEN') >= 0) return 'amber';
  if (t.indexOf('NO ORDER') >= 0 || t.indexOf('DOWN') >= 0) return 'red';
  // NEW (switched off): if (t.indexOf('NEW') >= 0) return 'fresh';
  if (t.indexOf('DORMANT') >= 0) return 'dormant';
  return 'green';
}

/** Colours from Code.gs — semantic, never recolour to suit a palette */
export const KIND_COLORS: Record<StatusKind, { fg: string; bg: string; label: string }> = {
  red: { fg: '#b3261e', bg: '#fdecea', label: 'Red' },
  amber: { fg: '#b26a00', bg: '#fdeacf', label: 'Amber' },
  // NEW (switched off): fresh: { fg: '#0b57d0', bg: '#e6effd', label: 'New' },
  dormant: { fg: '#4a5768', bg: '#eef2f7', label: 'Dormant' },
  green: { fg: '#0f6b43', bg: '#e3f5ea', label: 'Green' },
};
