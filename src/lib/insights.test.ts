import { describe, expect, it } from 'vitest';
import { followUpExtra, specOf, type InsightBill } from './insights';

const mk = (y: number, m: number) => y * 12 + m; // m: 0 = Jan
const b = (date: string, grade: string, qty: number, rate = 30): InsightBill => ({ date, bill: date, item: grade, grade, qty, amt: qty * rate });
const base = { cyFyStart: mk(2026, 3), lyFyStart: mk(2025, 3) };

describe('Why follow up: extra points from the bills', () => {
  it('reads the spec without the mill', () => {
    expect(specOf('CP 16 BF 120 GSM VARUDI GOLDEN YELLOW')).toBe('CP 16 BF 120 GSM');
    expect(specOf('DB DIYAN SUN PRIME 230 GSM')).toBe('DB 230 GSM');
  });

  it('a mill change is not a stopped spec; a lost spec is', () => {
    const bills = [
      b('2025-04-10', 'CP 16 BF 120 GSM VARUDI', 1000), b('2025-05-10', 'CP 18 BF 140 GSM SWARAJ', 500),
      b('2026-04-10', 'CP 16 BF 120 GSM KANAM', 900),
    ];
    const r = followUpExtra({ ...base, bills, refMonth: mk(2026, 6), dataEnd: mk(2026, 5) });
    const text = r.reasons.join('\n');
    expect(text).toContain('Apr–Jun this year: 900 KG');
    expect(text).toContain('Spec stopped this year: CP 18 BF 140 GSM (500 KG last year)');
    expect(text).toContain('Same spec, different mill: CP 16 BF 120 GSM VARUDI → CP 16 BF 120 GSM KANAM');
    expect(text).not.toContain('CP 16 BF 120 GSM (');
  });

  it('compares only complete months with data, flags a rate rise and a late order', () => {
    const bills = [
      b('2025-04-05', 'CP 16 BF 100 GSM X', 1000, 30), b('2025-04-20', 'CP 16 BF 100 GSM X', 1000, 30),
      b('2026-04-05', 'CP 16 BF 100 GSM X', 500, 33), b('2026-04-10', 'CP 16 BF 100 GSM X', 500, 33),
      b('2026-04-15', 'CP 16 BF 100 GSM X', 100, 33),
    ];
    const r = followUpExtra({ ...base, bills, refMonth: mk(2026, 11), dataEnd: mk(2026, 7) });
    const text = r.reasons.join('\n');
    expect(text).toContain('Apr–Aug this year'); // Sep has no data in the sheet yet
    expect(text).toContain('Rate up, KG down on CP 16 BF 100 GSM X: ₹ 33.00/KG vs ₹ 30.00/KG');
    expect(text).toMatch(/usually order every 5 days/);
  });
});
