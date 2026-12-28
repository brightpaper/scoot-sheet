import { describe, expect, it } from 'vitest';
import type { WebUser } from './auth.js';
import type { CompanyData, Party } from './load.js';
import { callerFor, scopeFor } from './scope.js';

const party = (code: string, coordinator: string, salesCor = ''): Party =>
  ({ code, name: code, owner: '', coordinator, salesCor, city: '', area: '', state: '', gst: '', mobile: '' });
const user = (...scope: string[]): WebUser => ({ ok: true, email: 'x', name: scope[0], scope, owner: false, who: scope.join(' + ') } as WebUser);
const data = (parties: Party[]): CompanyData =>
  ({ parties, sales: [], calls: [], duplicatesRemoved: 0, loadedAt: '', fromMaster: true } as CompanyData);

describe('Marketing Executive + Sales Co-ordinator', () => {
  const d = data([party('A', 'LOKESH', 'SALESCO01'), party('B', 'LOKESH'), party('C', 'SURESH', 'SALESCO02')]);

  it('a party is seen by its Marketing Executive and by its Sales Co-ordinator', () => {
    expect([...scopeFor(user('LOKESH'), d).codes].sort()).toEqual(['A', 'B']);
    expect([...scopeFor(user('SALESCO01'), d).codes]).toEqual(['A']);
    expect([...scopeFor(user('SALESCO02'), d).codes]).toEqual(['C']);
  });

  it('the Sales Co-ordinator makes the call; the Marketing Executive only when there is none', () => {
    expect(callerFor(user('SALESCO01'), d.parties[0])).toBe('SALESCO01');
    expect(callerFor(user('LOKESH'), d.parties[0])).toBe('');
    expect(callerFor(user('LOKESH'), d.parties[1])).toBe('LOKESH');
  });
});
