import { describe, expect, it } from 'vitest';
import { dndIn, listStatus, withDoNotDeal, type DndRow, type MasterRow, type Party } from './load.js';

const d = (code: string, firm: string, status = '', name = code): DndRow => ({ code, name, city: 'SURAT', owner: '', firm, mobile: '', status });
const p = (code: string): Party => ({ code, name: code, owner: '', coordinator: 'SURESH', city: '', area: '', state: '', gst: '', mobile: '' });
const m = (code: string, status: string): MasterRow => ({ code, name: code, owner: '', area: '', exec: '', salesCor: '', mobile: '', status });
const flags = (out: Party[]) => out.map((x) => [x.code, x.doNotDeal ? 'dnd' : x.markedDormant ? 'dormant' : 'active']);

describe('Do Not Deal', () => {
  it('goes to the company its Firm names', () => {
    expect(dndIn('bp', d('A', 'BRIGHT PAPER'))).toBe(true);
    expect(dndIn('sjae', d('A', 'BRIGHT PAPER'))).toBe(false);
    expect(dndIn('sjae', d('A', 'SJAE'))).toBe(true);
    expect(dndIn('bp', d('A', 'BRIGHT PAPER + SJAE'))).toBe(true);
    expect(dndIn('sjae', d('A', 'BRIGHT PAPER + SJAE'))).toBe(true);
    expect(dndIn('sjae', d('A', '', '', 'X (SJAE)'))).toBe(true);
  });
  it('reads the Status words', () => {
    expect(listStatus('Do Not Deal')).toBe('dnd');
    expect(listStatus(' dormant ')).toBe('dormant');
    expect(listStatus('Active')).toBe('active');
    expect(listStatus('Non Active')).toBe('inactive');
    expect(listStatus('Inactive')).toBe('inactive');
    expect(listStatus('')).toBe('');
  });
  it('flags master parties and adds the rest with the Code tab coordinator', () => {
    const out = withDoNotDeal('bp', [p('M1'), p('M2')], [d('M2', 'BRIGHT PAPER'), d('N1', 'BRIGHT PAPER'), d('S1', 'SJAE')], [p('N1')]);
    expect(flags(out)).toEqual([['M1', 'active'], ['M2', 'dnd'], ['N1', 'dnd']]);
    expect(out[2].coordinator).toBe('SURESH');
  });
  it('the Status column moves a party between lists', () => {
    const out = withDoNotDeal('bp', [p('M1'), p('M2'), p('M3')],
      [d('N1', 'BRIGHT PAPER', 'Active'), d('N2', 'BRIGHT PAPER', 'Dormant'), d('N3', 'BRIGHT PAPER', 'Do Not Deal')],
      [], [m('M1', ''), m('M2', 'Dormant'), m('M3', 'Do not deal')]);
    expect(flags(out)).toEqual([['M1', 'active'], ['M2', 'dormant'], ['M3', 'dnd'], ['N1', 'active'], ['N2', 'dormant'], ['N3', 'dnd']]);
  });
  it('only a written Active is marked active (blank is not)', () => {
    const out = withDoNotDeal('bp', [p('M1'), p('M2')], [], [], [m('M1', ''), m('M2', 'Active')]);
    expect(out.map((x) => [x.code, !!x.markedActive])).toEqual([['M1', false], ['M2', true]]);
  });
});
