import { describe, expect, it } from 'vitest';
import { analyseParty, specOf, type InsightBill } from './insights';

const mk = (y: number, m: number) => y * 12 + m; // m: 0 = Jan
const b = (date: string, grade: string, qty: number, rate = 30, bill = date): InsightBill =>
  ({ date, bill, item: grade, grade, division: 'CRAFT', gsm: +(grade.match(/(\d+) GSM/)?.[1] ?? 0), reel: 40, qty, amt: qty * rate });

describe('business analysis', () => {
  it('reads the spec without the mill', () => {
    expect(specOf('CP 16 BF 120 GSM VARUDI GOLDEN YELLOW')).toBe('CP 16 BF 120 GSM');
    expect(specOf('DB DIYAN SUN PRIME 230 GSM')).toBe('DB 230 GSM');
  });

  it('a mill change is not a lost item; a lost spec is', () => {
    const bills = [
      b('2025-04-10', 'CP 16 BF 120 GSM VARUDI', 1000), b('2025-05-10', 'CP 18 BF 140 GSM SWARAJ', 500),
      b('2026-04-10', 'CP 16 BF 120 GSM KANAM', 900),
    ];
    const r = analyseParty({ bills, refMonth: mk(2026, 6), cyFyStart: mk(2026, 3), lyFyStart: mk(2025, 3), dataEnd: mk(2026, 5) });
    const text = r.sections.flatMap((s) => s.points).join('\n');
    expect(r.window).toBe('Apr–Jun');
    expect(text).toContain('Mill changed, spec still bought: CP 16 BF 120 GSM VARUDI → now CP 16 BF 120 GSM KANAM');
    expect(text).toContain('Stopped (1)');
    expect(r.actions.join('\n')).toContain('Win back CP 18 BF 140 GSM');
  });

  it('compares only complete months with data, and shows "new" when last year was zero', () => {
    const bills = [b('2026-04-05', 'CP 16 BF 100 GSM X', 100), b('2026-09-05', 'CP 16 BF 100 GSM X', 999)];
    const r = analyseParty({ bills, refMonth: mk(2026, 11), cyFyStart: mk(2026, 3), lyFyStart: mk(2025, 3), dataEnd: mk(2026, 7) });
    expect(r.window).toBe('Apr–Aug'); // Sep has no data in the sheet yet
    expect(r.headline).toContain('new KG');
  });
});
