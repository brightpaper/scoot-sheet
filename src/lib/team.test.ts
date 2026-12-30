import { describe, expect, it } from 'vitest';
import type { CallRow, MonthQA, ScootRow } from './analytics';
import { dndOrders, enquiryStats, enquiryTrend, newParties, partyConversion, retention, teamStats } from './team';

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

describe('enquiryStats', () => {
  const e = (date: string, status: string, qty = '', doer = 'SALESCO01', party = 'PARTY A') =>
    ({ eq: 'EQ', date, status, qty, party, partyName: party === 'PARTY A' ? 'PARTY A PVT LTD' : '', salesPerson: 'Suresh', doer, code: 'A' });
  it('counts YES / NO / pending in the months asked, YES KG by person and party', () => {
    const dec = 2026 * 12 + 11;
    const list = [
      e('05/12/2026 10:00:00', 'YES', '20,000'), e('06/12/2026', 'yes', '5000', 'DEV', 'PARTY B'),
      e('07/12/2026', 'NO'), e('08/12/2026', ''), e('30/11/2026', 'YES', '9999'),
    ];
    const s = enquiryStats(list, (m) => m === dec, 'doer');
    expect(s).toMatchObject({ total: 4, yes: 2, no: 1, pending: 1, yesQty: 25000 });
    expect(s.people.find((p) => p.name === 'SALESCO01')).toMatchObject({ total: 3, yes: 1, no: 1, pending: 1, yesQty: 20000 });
    expect(s.people.find((p) => p.name === 'SALESCO01')?.others).toBe('Suresh 3');
    expect(s.parties).toEqual([['PARTY A PVT LTD', 20000], ['PARTY B', 5000]]);
    const both = enquiryStats(list, (m) => m === dec, 'both').people;
    expect(both.every((p) => p.exec === 'Suresh')).toBe(true);
    expect(both.map((p) => p.name).sort()).toEqual(s.people.map((p) => p.name).sort());
    expect(enquiryStats(list, (m) => m === dec || m === dec - 1, 'salesPerson').people).toEqual([expect.objectContaining({ name: 'Suresh', total: 5, yesQty: 34999 })]);
  });
  it('billed amount: sale data of the YES parties, each party once', () => {
    const dec = 2026 * 12 + 11;
    const list = [
      { ...e('05/12/2026', 'YES', '100'), code: 'A' }, { ...e('09/12/2026', 'YES', '100'), code: 'A' },
      { ...e('06/12/2026', 'YES', '100', 'DEV'), code: 'B' }, { ...e('07/12/2026', 'NO'), code: 'C' },
    ];
    const amt: Record<string, number> = { A: 1000, B: 500, C: 9999 };
    const s = enquiryStats(list, (m) => m === dec, 'doer', (c) => amt[c] ?? 0);
    expect(s.billedAmt).toBe(1500);
    expect(s.people.find((p) => p.name === 'SALESCO01')?.billedAmt).toBe(1000);
    expect(s.people.find((p) => p.name === 'DEV')?.billedAmt).toBe(500);
  });
});

describe('enquiry trend and party conversion', () => {
  const e = (date: string, status: string, party: string, qty = '') =>
    ({ eq: 'EQ', date, status, qty, party, salesPerson: 'Suresh', code: party });
  const nov = 2026 * 12 + 10;
  const list = [e('05/12/2026', 'YES', 'A', '1000'), e('06/12/2026', 'NO', 'A'), e('07/11/2026', '', 'B'), e('08/11/2026', 'YES', 'A', '500')];
  it('counts YES / NO / pending per month', () => {
    expect(enquiryTrend(list, [nov, nov + 1])).toEqual([{ mk: nov, yes: 1, no: 0, pending: 1 }, { mk: nov + 1, yes: 1, no: 1, pending: 0 }]);
  });
  it('sums each party, latest enquiry kept', () => {
    const [a, b] = partyConversion(list, () => true);
    expect(a).toMatchObject({ name: 'A', total: 3, yes: 2, no: 1, yesQty: 1500, lastMk: nov + 1, lastDate: '06/12/2026' });
    expect(b).toMatchObject({ name: 'B', total: 1, pending: 1 });
  });
});

describe('dndOrders', () => {
  it('lists Do Not Deal parties that still got bills, by KG this FY', () => {
    const fy = 2026 * 12 + 3; // Apr-26
    const q = (k: number, qty: number, amount = 0): [number, MonthQA] => [k, { monthKey: k, qty, amount }];
    const pm = new Map<string, Map<number, MonthQA>>([
      ['A', new Map([q(fy - 2, 100), q(fy + 1, 50, 5000), q(fy + 6, 30, 3000)])],
      ['B', new Map([q(fy - 6, 400)])],
      ['C', new Map([q(fy - 30, 10)])],
      ['D', new Map([q(fy + 2, 200, 9000), q(fy + 9, 99)])],
    ]);
    const s = dndOrders([row('A'), row('B'), row('C'), row('D', { salesCor: 'DEV' })], pm, fy - 12, fy, fy + 6, (k) => k === fy + 1);
    expect(s.parties.map((p) => [p.code, p.cyQty, p.lyQty, p.monthsCy, p.recent])).toEqual([
      ['D', 200, 0, 1, false], ['A', 80, 100, 2, true], ['B', 0, 400, 0, false],
    ]);
    expect(s).toMatchObject({ total: 4, cyParties: 2, lyParties: 2, recent: 1, cyQty: 280, cyAmt: 17000 });
    expect(s.parties.find((p) => p.code === 'A')!.pickedQty).toBe(50);
    expect(s.byMonth).toHaveLength(7);
    expect(s.byMonth[1]).toEqual({ mk: fy + 1, qty: 50, parties: 1 });
    expect(s.byPerson).toEqual([['DEV', 1, 200], ['SALESCO01', 1, 80]]);
  });
});
