import { describe, expect, it } from 'vitest';
import { dndIn, withDoNotDeal, type DndRow, type Party } from './load.js';

const d = (code: string, firm: string, name = code): DndRow => ({ code, name, city: 'SURAT', owner: '', firm, mobile: '' });
const p = (code: string): Party => ({ code, name: code, owner: '', coordinator: 'SURESH', city: '', area: '', state: '', gst: '', mobile: '' });

describe('Do Not Deal', () => {
  it('goes to the company its Firm names', () => {
    expect(dndIn('bp', d('A', 'BRIGHT PAPER'))).toBe(true);
    expect(dndIn('sjae', d('A', 'BRIGHT PAPER'))).toBe(false);
    expect(dndIn('sjae', d('A', 'SJAE'))).toBe(true);
    expect(dndIn('bp', d('A', 'BRIGHT PAPER + SJAE'))).toBe(true);
    expect(dndIn('sjae', d('A', 'BRIGHT PAPER + SJAE'))).toBe(true);
    expect(dndIn('sjae', d('A', '', 'X (SJAE)'))).toBe(true);
  });
  it('flags master parties and adds the rest with the Code tab coordinator', () => {
    const out = withDoNotDeal('bp', [p('M1'), p('M2')], [d('M2', 'BRIGHT PAPER'), d('N1', 'BRIGHT PAPER'), d('S1', 'SJAE')], [p('N1')]);
    expect(out.map((x) => [x.code, !!x.doNotDeal])).toEqual([['M1', false], ['M2', true], ['N1', true]]);
    expect(out[2].coordinator).toBe('SURESH');
  });
});
