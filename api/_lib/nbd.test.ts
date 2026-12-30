import { describe, expect, it } from 'vitest';
import { leadSource, parseLeads } from './nbd.js';

const header = ['Timestamp', 'Enquiry No.', 'Firm Name ', 'Company Name', 'Owner Name', 'Owner Mob. No.', 'Customer Sales Head', 'mobile no', 'mail', 'Location', 'Refrencence', 'Requirement', 'Remarks', 'Sales Person',
  'Planned', 'Actual', 'Status', 'Time Delay', 'Remark',
  'Planned', 'Actual', 'Doer Name', 'Status', 'Time Delay', 'Remark',
  'Planned', 'Actual', 'Doer Name', 'Status', 'Time Delay', ' Courier Consignment Number', 'Remark',
  'Planned', 'Actual', 'Doer Name', 'Status', 'Time Delay', 'Remark',
  'Planned', 'Actual', 'Doer Name', 'Order Conformation  Status', 'Time Delay', 'Remark', 'Supplier Name', 'QTY', 'Po No'];

describe('NBD FMS', () => {
  it('reads the five steps by header and leaves out phone numbers', () => {
    const row = ['01/05/2026 13:51:58', 'EQ-011', '', 'Rama packaging', 'Avinash', '98250', '', '', 'a@b', 'Navsari', 'Nexois', 'Fbb', 'Instant Lead LD-1 · Meta', 'Lokesh',
      'p1', 'a1', 'DONE', '', '', 'p2', 'a2', 'Lokesh', 'DONE', '', 'r2', 'p3', '', 'Lokesh', '', '', '', '', 'p4', 'a4', 'Lokesh', 'DONE', '', '',
      'p5', 'a5', 'Lokesh', 'YES', '', 'ok', 'BEST PAPER', '5000', '1043'];
    const [l] = parseLeads([header, row, ['', '']]);
    expect(l).toMatchObject({ eq: 'EQ-011', company: 'Rama packaging', salesPerson: 'Lokesh', status: 'YES', orderRemark: 'ok', supplier: 'BEST PAPER', qty: '5000', po: '1043', source: 'Meta' });
    expect(l.steps.map((s) => s.actual)).toEqual(['a1', 'a2', '', 'a4', 'a5']);
    expect(l.steps[1]).toMatchObject({ doer: 'Lokesh', remark: 'r2' });
    expect(JSON.stringify(l)).not.toContain('98250');
  });
  it('finds the lead source', () => {
    expect(leadSource('x | Instant Lead LD-169 · Website', '')).toBe('Website');
    expect(leadSource('', 'SELF VISIT')).toBe('Self');
    expect(leadSource('', 'SAVERA PACKAGING ASIF BHAI')).toBe('Reference');
    expect(leadSource('', '')).toBe('Not given');
  });
});
