import { describe, expect, it } from 'vitest';
import type { Lead } from './api';
import { leadPlace, nbdStats, sheetDate } from './nbd';

const names = ['Introduction mail', 'Client visit', 'Sample courier', 'Price list', 'Order follow up'];
const lead = (eq: string, date: string, status: string, done: number, sp = 'Lokesh', qty = ''): Lead => ({
  eq, date, firm: '', company: eq, location: '', reference: '', requirement: '', remarks: '', salesPerson: sp, source: 'Meta',
  steps: names.map((name, i) => ({ name, planned: '01/12/2026 10:00:00', actual: i < done ? '01/12/2026' : '', doer: sp, status: '', remark: '' })),
  status, orderRemark: status === 'NO' ? 'rate issue' : '', supplier: '', qty, po: '', code: eq === 'EQ-1' ? 'C1' : '', partyName: '',
});

describe('nbdStats', () => {
  const dec = 2026 * 12 + 11;
  const now = new Date(2026, 11, 11);
  const list = [lead('EQ-1', '05/12/2026 10:00:00', 'YES', 5, 'Lokesh', '1,500'), lead('EQ-2', '06/12/2026', 'NO', 5),
    lead('EQ-3', '07/12/2026', '', 2, 'Suresh'), lead('EQ-4', '07/11/2026', '', 0)];
  it('counts leads, YES / NO / open, funnel and overdue next steps in the months picked', () => {
    const s = nbdStats(list, (mk) => mk === dec, now);
    expect(s).toMatchObject({ total: 3, yes: 1, no: 1, open: 1, yesQty: 1500, overdue: 1, notInMaster: 0 });
    expect(s.funnel[0]).toEqual(['Enquiry', 3]);
    expect(s.funnel[3]).toEqual(['Sample courier', 2]);
    expect(s.funnel.at(-1)).toEqual(['Order YES', 1]);
    expect(s.followUps[0]).toMatchObject({ eq: 'EQ-3', nextStep: 'Sample courier', overdueDays: 10 });
    expect(s.people.find((p) => p.name === 'Lokesh')).toMatchObject({ leads: 2, yes: 1, no: 1, open: 0 });
    expect(nbdStats(list, (mk) => mk >= dec - 1, now).total).toBe(4);
  });
  it('reads sheet dates', () => {
    expect(sheetDate('31/12/2025 18:02:44')?.getHours()).toBe(18);
    expect(sheetDate('x')).toBeNull();
  });
});

describe('leadPlace', () => {
  it('joins spellings and takes the city after the comma', () => {
    expect(leadPlace('gorwa, vadodara')).toBe('VADODARA');
    expect(leadPlace('Baroda')).toBe('VADODARA');
    expect(leadPlace('Navsari Gidc')).toBe('NAVSARI');
    expect(leadPlace('Khatodara, surat')).toBe('SURAT');
    expect(leadPlace('udhna ')).toBe('UDHNA');
    expect(leadPlace('')).toBe('Not given');
  });
});
