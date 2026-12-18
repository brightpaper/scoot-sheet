import { describe, expect, it } from 'vitest';
import { specOf, whyFollowUp, type InsightBill } from './insights';

const mk = (y: number, m: number) => y * 12 + m; // m: 0 = Jan
const b = (date: string, grade: string, qty: number, rate = 30): InsightBill => ({ date, bill: date, item: grade, grade, qty, amt: qty * rate });
const base = { cyFyStart: mk(2026, 3), lyFyStart: mk(2025, 3) };
const monthly = (y: number, from: number, to: number, grade: string, qty: number, rate = 30) =>
  Array.from({ length: to - from + 1 }, (_, i) => b(`${y}-${String(from + i + 1).padStart(2, '0')}-10`, grade, qty, rate));

describe('Why follow up in plain words', () => {
  it('reads the quality without the mill', () => {
    expect(specOf('CP 16 BF 120 GSM VARUDI GOLDEN YELLOW')).toBe('CP 16 BF 120 GSM');
    expect(specOf('FBB 350 GSM TNPL AURA')).toBe('FBB 350 GSM');
  });

  it('a steady year with one missing month is a gap, not a loss', () => {
    const bills = [...monthly(2025, 3, 11, 'FBB 350 GSM TNPL', 1000), ...monthly(2026, 3, 9, 'FBB 350 GSM TNPL', 1000)];
    const w = whyFollowUp({ ...base, bills, refMonth: mk(2026, 11), dataEnd: mk(2026, 10) });
    expect(w.situation[0]).toMatch(/^Overall /);
    expect(w.situation.join(' ')).toContain('No order in Nov');
    expect(w.reason.join(' ')).toContain('short gap after a normal run');
    expect(w.onCall.join(' ')).toContain('Lock the Dec order — last Dec they took 1 MT');
    expect(w.offer[0]).toContain('FBB 350 GSM');
  });

  it('names a rate rise and a stopped quality', () => {
    const bills = [
      ...monthly(2025, 3, 5, 'CP 16 BF 120 GSM VARUDI', 2000, 30), ...monthly(2025, 3, 5, 'CP 18 BF 140 GSM X', 1000),
      ...monthly(2026, 3, 5, 'CP 16 BF 120 GSM VARUDI', 1000, 34),
    ];
    const w = whyFollowUp({ ...base, bills, refMonth: mk(2026, 6), dataEnd: mk(2026, 5) });
    expect(w.situation[0]).toContain('Overall down 67%');
    expect(w.reason.join(' ')).toContain('Our rate on CP 16 BF 120 GSM went up 13%');
    expect(w.reason.join(' ')).toContain('They stopped taking CP 18 BF 140 GSM');
    expect(w.offer.join(' ')).toContain('A trial lot of CP 18 BF 140 GSM');
  });
});
