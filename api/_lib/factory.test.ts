import { describe, expect, it } from 'vitest';
import { factoryEnquiries, step2Pack, stepDoer } from './factory.js';

const header = ['Timestamp', 'Enquiry No.', 'Type ', 'Party Name', 'Mode of Communication', 'SIZE / GSM', 'Quality', 'QTY (kg)', 'Sales Person Name', 'Location',
  'Planned', 'Actual', 'Time Delay', 'Order Status', 'Remark', 'QTY', 'Quality', 'Size', 'GSM', 'Agreement No'];
const row = (eq: string, status: string, qty: string, finalQty: string) =>
  ['22/10/2026 10:11:24', eq, 'Cutting', 'WEEPAC (SJAE)', 'Outbound Call', '75*92.5*320', 'AURA FOLD PLUS', qty, 'Ramesh', 'SURAT', '', '', '', status, 'ok', finalQty, '', '', '', 'AGR1'];

describe('factory FMS', () => {
  it('reads enquiries by header name; YES takes the confirmed QTY', () => {
    const [yes, no, blank] = factoryEnquiries([header, row('EQ-1', 'YES', '2,309', '2371'), row('EQ-2', 'no', '500', ''), ['', '']], 'Ramesh');
    expect(blank).toBeUndefined();
    expect(yes).toMatchObject({ eq: 'EQ-1', party: 'WEEPAC (SJAE)', status: 'YES', qty: '2371', supplier: 'Factory · Cutting', salesPerson: 'Ramesh', doer: 'Ramesh', po: 'AGR1', source: 'factory', remark: 'ok' });
    expect(no).toMatchObject({ status: 'NO', qty: '500' });
  });
  it('finds the YES / NO step Doer', () => {
    expect(stepDoer([['Step Name', 'Doer Email', 'Doer Name'], ['Order Received or Not', 'x@y', 'Ramesh']])).toBe('Ramesh');
    expect(stepDoer([])).toBe('');
  });
});

describe('factory step2Pack', () => {
  it('YES: the Data tab headers the Factory step form writes', () => {
    expect(step2Pack({ status: 'YES', quality: 'SUN PRIME', size: '83.8*85.1*230', gsm: 230, qty: 492, reason: 'x' }, 'salesco1@brightpaper.co.in'))
      .toEqual({ 'Order Status': 'YES', Quality: 'SUN PRIME', Size: '83.8*85.1*230', GSM: 230, 'Order QTY': 492, 'Email address': 'salesco1@brightpaper.co.in' });
  });
  it('NO: only the reason (ORemark); no Order QTY when left blank', () => {
    expect(step2Pack({ status: 'NO', quality: '', size: '', gsm: '', qty: '', reason: 'Size mismatch' }, ''))
      .toEqual({ 'Order Status': 'NO', ORemark: 'Size mismatch' });
    expect(step2Pack({ status: 'YES', quality: 'CRAFT', size: '50*60', gsm: 200, qty: '', reason: '' }, '')).not.toHaveProperty('Order QTY');
  });
});
