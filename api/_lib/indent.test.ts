import { describe, expect, it } from 'vitest';
import { indentCompany } from './indent.js';

// a sheet row as the app reads it: firm and party name
const row = (firm: string, party: string) => ({ firm, party });

describe('indentCompany', () => {
  it('SJAE only when the firm is Shri Jay Ambe; the party name does not count', () => {
    expect(indentCompany(row('', 'SUMAN PACKAGING'))).toBe('bp');
    expect(indentCompany(row('BRIGHT PAPER', 'NAVKAR PRINT AND PACK'))).toBe('bp');
    expect(indentCompany(row('SHRI JAY AMBE ENTERPRISES', 'SURAT PACKAGING'))).toBe('sjae');
    expect(indentCompany(row('SHRI JAY AMBE GODOWN', 'BHAGYALAXMI ENTERPRISES'))).toBe('sjae');
    expect(indentCompany(row('', 'VARDHMAN PRINTERS (SJAE)'))).toBe('bp');
    expect(indentCompany(row('BRIGHT PAPER', 'QUALITY PACKAGING(SJAE)'))).toBe('bp');
  });
});
