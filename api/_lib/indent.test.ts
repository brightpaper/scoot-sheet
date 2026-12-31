import { describe, expect, it } from 'vitest';
import { indentCompany } from './indent.js';

describe('indentCompany', () => {
  it('SJAE only when the firm is Shri Jay Ambe; the party name does not count', () => {
    expect(indentCompany({ firm: '', party: 'SUMAN PACKAGING' })).toBe('bp');
    expect(indentCompany({ firm: 'BRIGHT PAPER', party: 'NAVKAR PRINT AND PACK' })).toBe('bp');
    expect(indentCompany({ firm: 'SHRI JAY AMBE ENTERPRISES', party: 'SURAT PACKAGING' })).toBe('sjae');
    expect(indentCompany({ firm: 'SHRI JAY AMBE GODOWN', party: 'BHAGYALAXMI ENTERPRISES' })).toBe('sjae');
    expect(indentCompany({ firm: '', party: 'VARDHMAN PRINTERS (SJAE)' })).toBe('bp');
    expect(indentCompany({ firm: 'BRIGHT PAPER', party: 'QUALITY PACKAGING(SJAE)' })).toBe('bp');
  });
});
