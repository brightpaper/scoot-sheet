import { describe, expect, it } from 'vitest';
import type { CallRow, MonthQA, ScootRow } from './analytics';
import { newParties, retention, teamStats } from './team';

const row = (code: string, x: Partial<ScootRow> = {}): ScootRow => ({
  code, name: code, coordinator: 'LOKESH', salesCor: 'SALESCO01', callsThisMonth: 0, calls: [], cyFytdQty: 0,
  status: { label: 'STEADY', kind: 'green', rank: 3, group: 'steady' }, ...x,
} as unknown as ScootRow);
const call = (code: string, who: string, outcome: string, day: number): CallRow => ({
  row: 0, date: new Date(2026, 11, day), monthKey: 2026 * 12 + 11, party: code, code, coordinator: who, remark: '', outcome,
  contact: '', contactNo: '', next: null, nextHasTime: false,
});

describe('teamStats', () => {
  const dec = 2026 * 12 + 11;
  it('counts calls by who logged them and follow ups by the Sales Co-ordinator', () => {
    const rows = [
      row('A', { callsThisMonth: 2 }),
      row('B', { status: { label: 'DOWN 50%', kind: 'red', rank: 0, group: 'downPct' } as ScootRow['status'],
        calls: [{ ...call('B', 'SALESCO01', 'Baad me call karna', 1), monthKey: dec - 1, next: new Date(2026, 11, 10) }] }),
      row('C', { salesCor: '' }),
    ];
    const calls = [call('A', 'SALESCO01', 'Order milega', 5), call('A', 'SALESCO01', 'Phone nahi utha', 6)];
    const s = teamStats(rows, calls, dec, ['SALESCO01'], new Date(2026, 11, 20));
    const sc = s.find((p) => p.name === 'SALESCO01')!;
    expect(sc).toMatchObject({ role: 'Sales Co-ordinator', assigned: 2, calls: 2, partiesCalled: 1, assignedCalled: 1, orderMilega: 1, noAnswer: 1, overdue: 1, urgentNotCalled: 1 });
    expect(s.find((p) => p.name === 'LOKESH')).toMatchObject({ role: 'Marketing Executive', assigned: 1, calls: 0 });
  });
});

describe('newParties (NBD)', () => {
  it('a party is new when its first bill is in this financial year', () => {
    const fy = 2026 * 12 + 3; // Apr-26
    const pm = new Map<string, Map<number, MonthQA>>([
      ['OLD', new Map([[fy - 5, { monthKey: fy - 5, qty: 100, amount: 0 }], [fy + 2, { monthKey: fy + 2, qty: 50, amount: 0 }]])],
      ['NEW', new Map([[fy + 6, { monthKey: fy + 6, qty: 700, amount: 0 }]])],
      ['LATER', new Map([[fy + 9, { monthKey: fy + 9, qty: 10, amount: 0 }]])],
    ]);
    const out = newParties([row('OLD'), row('NEW'), row('LATER')], pm, fy, fy + 8);
    expect(out.map((n) => [n.code, n.firstMonth, n.firstQty])).toEqual([['NEW', fy + 6, 700]]);
  });
});

describe('retention (CRR)', () => {
  it('last year buyers who bought again this year are retained, the rest are lost', () => {
    const fy = 2026 * 12 + 3, ly = fy - 12;
    const q = (k: number, qty: number): [number, MonthQA] => [k, { monthKey: k, qty, amount: 0 }];
    const pm = new Map<string, Map<number, MonthQA>>([
      ['KEPT', new Map([q(ly + 2, 100), q(fy + 1, 80)])],
      ['LOST', new Map([q(ly + 5, 900)])],
      ['NEW', new Map([q(fy + 2, 50)])],
      ['LATE', new Map([q(ly + 1, 10), q(fy + 9, 10)])], // buys again only after the picked month
    ]);
    const r = retention([row('KEPT'), row('LOST'), row('NEW'), row('LATE', { salesCor: 'DEV' })], pm, ly, fy, fy + 8);
    expect([r.base, r.retained]).toEqual([3, 1]);
    expect(r.lost.map((x) => x.code)).toEqual(['LOST', 'LATE']);
    expect(r.byPerson.get('SALESCO01')).toEqual({ base: 2, retained: 1 });
    expect(r.byPerson.get('DEV')).toEqual({ base: 1, retained: 0 });
  });
});
