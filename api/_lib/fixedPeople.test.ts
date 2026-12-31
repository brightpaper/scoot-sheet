import { describe, expect, it } from 'vitest';
import { withFixedPeople, type CompanyData } from './load.js';

const data = (parties: { code: string; coordinator: string; salesCor?: string }[]) => ({ parties, calls: [] } as unknown as CompanyData);

describe('withFixedPeople', () => {
  it('SJAE: Lokesh and Ramesh on every party, whatever the Company Master says', () => {
    const d = withFixedPeople({ fixedPeople: { exec: 'LOKESH', salesCor: 'RAMESH' } },
      data([{ code: 'A', coordinator: 'SURESH', salesCor: 'SALESCO01' }, { code: 'B', coordinator: '' }]));
    expect(d.parties.map((p) => [p.code, p.coordinator, p.salesCor])).toEqual([['A', 'LOKESH', 'RAMESH'], ['B', 'LOKESH', 'RAMESH']]);
  });
  it('a company without fixed people keeps the master names', () => {
    const d = data([{ code: 'A', coordinator: 'SURESH', salesCor: 'SALESCO01' }]);
    expect(withFixedPeople({}, d)).toBe(d);
  });
});
