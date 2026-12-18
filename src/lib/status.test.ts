import { describe, expect, it } from 'vitest';
import { formatIndian, kindOf, statusOf } from './status';

// The verified case table from CLAUDE.md §5 — must stay green.
const CASES: [number, [number, number, number], string, string][] = [
  [0, [0, 0, 0], 'DORMANT · NO BUSINESS', 'dormant'],
  [11958, [0, 0, 0], 'NO ORDER · 3 MONTHS', 'red'],
  [0, [0, 0, 11751], 'DOWN · 2 MONTHS NIL', 'red'], // no NEW status any more
  // NEW (switched off): [0, [0, 0, 11751], 'NEW · RECENTLY STARTED', 'fresh'],
  [11958, [0, 0, 3738], 'DOWN · 2 MONTHS NIL', 'red'],
  [0, [5000, 0, 3000], 'WATCH · 1 MONTH NIL', 'amber'],
  [10000, [2000, 2000, 2000], 'DOWN 80%', 'red'],
  [10000, [0, 12000, 12000], 'WATCH · 1 MONTH NIL', 'amber'],
  [10000, [8000, 8000, 8000], 'WATCH · DOWN 20%', 'amber'],
  [17000, [17051, 1578, 35254], 'UNEVEN · 1 MONTH LOW', 'amber'],
  [24310, [17051, 1578, 35254], 'WATCH · DOWN 26%', 'amber'],
  [10000, [15000, 15000, 15000], 'UP 5,000 KG', 'green'],
  [100, [1000, 1000, 1000], 'UP 900 KG', 'green'],
  [10000, [10000, 10000, 10000], 'STEADY', 'green'],
];

describe('statusOf (mirror of Code.gs statusOf_)', () => {
  it.each(CASES)('ly %d, q %j -> %s', (ly, q, label, kind) => {
    const r = statusOf(ly, q);
    expect(r.label).toBe(label);
    expect(r.kind).toBe(kind);
  });

  it('gap is rounded KG, never negative', () => {
    expect(statusOf(38114, [41030, 37530, 0]).gap).toBe(11927);
    expect(statusOf(100, [1000, 1000, 1000]).gap).toBe(0);
  });
});

describe('kindOf (WATCH before DOWN)', () => {
  it('WATCH · DOWN is amber, not red', () => expect(kindOf('WATCH · DOWN 23%')).toBe('amber'));
  it('DOWN is red', () => expect(kindOf('DOWN 62%')).toBe('red'));
  it('every label maps back to its kind', () => {
    for (const [ly, q, , kind] of CASES) expect(kindOf(statusOf(ly, q).label)).toBe(kind);
  });
});

describe('formatIndian', () => {
  it('uses 2,2,3 grouping', () => {
    expect(formatIndian(1908977)).toBe('19,08,977');
    expect(formatIndian(63884)).toBe('63,884');
    expect(formatIndian(900)).toBe('900');
  });
});
