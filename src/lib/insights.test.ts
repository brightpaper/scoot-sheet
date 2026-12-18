import { describe, expect, it } from 'vitest';
import { callGuide, specOf, type InsightBill } from './insights';

const mk = (y: number, m: number) => y * 12 + m; // m: 0 = Jan
const b = (date: string, grade: string, qty: number, rate = 30): InsightBill => ({ date, bill: date, item: grade, grade, qty, amt: qty * rate });
const base = { cyFyStart: mk(2026, 3), lyFyStart: mk(2025, 3), owner: 'ASHUTOSH JAIN', caller: 'SURESH', company: 'Bright Paper' };
const monthly = (y: number, from: number, to: number, grade: string, qty: number, rate = 30) =>
  Array.from({ length: to - from + 1 }, (_, i) => b(`${y}-${String(from + i + 1).padStart(2, '0')}-10`, grade, qty, rate));
const all = (g: ReturnType<typeof callGuide>) => [g.mood, ...g.why, g.open, ...g.talk, ...g.ask, g.close, ...g.avoid].join('\n');

describe('Why follow up: call guide', () => {
  it('reads the quality without the mill', () => {
    expect(specOf('CP 16 BF 120 GSM VARUDI GOLDEN YELLOW')).toBe('CP 16 BF 120 GSM');
    expect(specOf('FBB 350 GSM TNPL AURA')).toBe('FBB 350 GSM');
  });

  it('without a caller name the greeting still reads well, and SJAE is spelt out', () => {
    const bills = monthly(2026, 3, 9, 'FBB 350 GSM TNPL', 1000);
    const g = callGuide({ ...base, caller: '', company: 'SJAE', bills, refMonth: mk(2026, 11), dataEnd: mk(2026, 10) });
    expect(g.open).toMatch(/^"Namaste Ashutosh ji, Shri Jay Ambe se bol raha hoon\./);
  });

  it('a steady year with one empty month is a gentle check-in, greeting the owner by name', () => {
    const bills = [...monthly(2025, 3, 11, 'FBB 350 GSM TNPL', 1000), ...monthly(2026, 3, 9, 'FBB 350 GSM TNPL', 1000)];
    const g = callGuide({ ...base, bills, refMonth: mk(2026, 11), dataEnd: mk(2026, 10) });
    expect(g.mood).toBe('Halki si check-in call — Nov mein order nahi aaya');
    expect(g.open).toContain('"Namaste Ashutosh ji, main Suresh, Bright Paper se bol raha hoon.');
    expect(g.close).toContain('Dec ka maal (lagbhag 1 MT) ready');
  });

  it('never tells the party about our rate; a rate rise is an internal note only', () => {
    const bills = [...monthly(2025, 3, 5, 'CP 16 BF 120 GSM VARUDI', 2000, 30), ...monthly(2026, 3, 5, 'CP 16 BF 120 GSM VARUDI', 1000, 34)];
    const g = callGuide({ ...base, bills, refMonth: mk(2026, 6), dataEnd: mk(2026, 5) });
    expect(g.mood).toBe('Apna share wapas lo — party kam le rahi hai');
    const spoken = [g.open, g.close, ...g.ask, ...g.talk].join(' ');
    expect(spoken).not.toMatch(/rate/i);
    expect(g.avoid.join(' ')).toContain('Andar ki baat: CP 16 BF 120 GSM pe hamara rate pichhle saal se 13% zyada');
  });

  it('three empty months is a reconnect call', () => {
    const bills = monthly(2025, 3, 11, 'DB 200 GSM X', 800);
    const g = callGuide({ ...base, bills, refMonth: mk(2026, 11), dataEnd: mk(2026, 10) });
    expect(g.mood).toBe('Reconnect — party chup ho gayi hai');
    expect(all(g)).toContain('10/12/2025 ke baad koi order nahi aaya');
  });
});
