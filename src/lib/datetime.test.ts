import { describe, expect, it, test } from 'vitest';
import { toISO, toISODateTime } from '../../api/_lib/load';
import { parseISO } from './analytics';

test('next-call date-time is read from the sheet', () => {
  expect(toISODateTime('10/12/2026 16:00')).toBe('2026-12-10T16:00');
  expect(toISODateTime('10/12/2026 4:00 PM')).toBe('2026-12-10T16:00');
  expect(toISODateTime('10/12/2026 12:30 AM')).toBe('2026-12-10T00:30');
  expect(toISODateTime('10/12/2026')).toBe('2026-12-10');
  expect(toISODateTime('2026-12-10 00:00:00')).toBe('2026-12-10');
  expect(toISODateTime(46366 + 16 / 24)).toBe('2026-12-10T16:00');
  expect(toISO(46366 + 16 / 24)).toBe('2026-12-10'); // time must not push the date forward
  expect(toISODateTime('')).toBeNull();
});

test('parseISO keeps the time', () => {
  const d = parseISO('2026-12-10T16:00')!;
  expect([d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()]).toEqual([2026, 11, 10, 16, 0]);
  expect(parseISO('2026-12-10')!.getHours()).toBe(0);
});

import { mobileList } from './followup';
describe('mobileList', () => {
  it('splits several numbers', () => {
    expect(mobileList('98250 21606 / 9376512345')).toEqual(['9825021606', '9376512345']);
    expect(mobileList('+91 9825021606, 09376512345 or 9825021606')).toEqual(['9825021606', '9376512345']);
  });
  it('drops numbers Sheets turned into one big number', () => {
    expect(mobileList('70,698,428,089,376,500,000')).toEqual([]);
    expect(mobileList('70698428089376500000')).toEqual([]);
    expect(mobileList('')).toEqual([]);
  });
});
