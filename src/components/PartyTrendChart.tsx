import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Chip from '@mui/material/Chip';
import MenuItem from '@mui/material/MenuItem';
import Stack from '@mui/material/Stack';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { useTheme } from '@mui/material/styles';
import { LineChart } from '@mui/x-charts/LineChart';
import { useLineSeries, useXScale, useYScale } from '@mui/x-charts/hooks';
import type { ApiBill } from '../lib/api';
import { fyLabel, growthPct } from '../lib/analytics';

const pct = (cur: number, prev: number) => { const p = growthPct(cur, prev); return p === null ? null : Math.round(p); };
import { MONTHS_SHORT, fmtINR, fmtINRShort, fmtKg, fmtMT } from '../lib/format';
import { VIZ } from '../theme';

/** GSM ranges, the same buckets as the Power BI "Select GSM Range" slicer. */
const GSM_RANGES: { label: string; max: number }[] = [
  { label: '80-90', max: 90 },
  { label: '95-120', max: 120 },
  { label: '130-170', max: 170 },
  { label: '180-230', max: 230 },
  { label: '250-300', max: 300 },
  { label: '310-350', max: 350 },
  { label: '360-400', max: 400 },
  { label: '420+', max: Infinity },
];
const gsmRange = (g: number) => (g > 0 ? GSM_RANGES.find((r) => g <= r.max)!.label : 'No GSM');
const monthKey = (iso: string) => +iso.slice(0, 4) * 12 + (+iso.slice(5, 7) - 1);
const FY_MONTHS = MONTHS_SHORT.slice(3).concat(MONTHS_SHORT.slice(0, 3));

type Measure = 'qty' | 'amt';

/**
 * Value written on every point, like Power BI data labels. Per month the higher of LY / CY
 * goes above its point and the lower one below, so the two labels don't sit on each other.
 */
function PointLabels({ format }: { format: (v: number) => string }) {
  const t = useTheme();
  const x = useXScale<'point'>();
  const y = useYScale<'linear'>();
  const series = useLineSeries(['ly', 'cy']);
  const [ly, cy] = series.map((s) => s?.data ?? []);
  return (
    <g pointerEvents="none">
      {series.map((s) => s && s.data.map((v, i) => {
        if (v === null || v === undefined || v === 0) return null;
        const other = (s.id === 'ly' ? cy : ly)[i];
        const below = other !== null && other !== undefined && other > v;
        const px = x(FY_MONTHS[i]);
        if (px === undefined) return null;
        return (
          <text key={`${s.id}-${i}`} x={px + (i === 0 ? 4 : i === 11 ? -4 : 0)} y={y(v) + (below ? 16 : -9)}
            textAnchor={i === 0 ? 'start' : i === 11 ? 'end' : 'middle'}
            style={{ fontSize: 11, fontWeight: 700, fill: t.palette.text.primary, paintOrder: 'stroke', stroke: t.palette.background.paper, strokeWidth: 3 }}>
            {format(v)}
          </text>
        );
      }))}
    </g>
  );
}

/**
 * Last year vs current year by month for one party, like the Power BI
 * "LY Amt and CY Amt by Month" chart: switch KG / ₹, filter by division and GSM range,
 * and compare GSM ranges side by side for the months that have passed.
 */
export default function PartyTrendChart({ bills, lyFyStart, cyFyStart, refMonth }: {
  bills: ApiBill[] | null;
  lyFyStart: number;
  cyFyStart: number;
  refMonth: number;
}) {
  const t = useTheme();
  const viz = t.palette.mode === 'dark' ? VIZ.dark : VIZ.light;
  const [measure, setMeasure] = useState<Measure>('amt'); // opens on amount, like the Power BI chart
  const [division, setDivision] = useState('');
  const [gsm, setGsm] = useState('');
  const elapsed = Math.min(12, refMonth - cyFyStart + 1);

  const divisions = useMemo(() => [...new Set((bills ?? []).map((b) => b.division || 'OTHER'))].sort(), [bills]);
  const gsms = useMemo(() => {
    const have = new Set((bills ?? []).map((b) => gsmRange(b.gsm)));
    return [...GSM_RANGES.map((r) => r.label), 'No GSM'].filter((l) => have.has(l));
  }, [bills]);

  const { ly, cy, lyAlt, cyAlt, byGsm } = useMemo(() => {
    const ly = Array<number>(12).fill(0);
    const cy = Array<number>(12).fill(0);
    // the other measure (₹ when showing KG and vice versa), for the hover
    const lyAlt = Array<number>(12).fill(0);
    const cyAlt = Array<number>(12).fill(0);
    // GSM table compares the same months in both years (Apr → current month)
    const byGsm = new Map<string, { ly: number; cy: number }>();
    for (const b of bills ?? []) {
      if (division && (b.division || 'OTHER') !== division) continue;
      const v = measure === 'qty' ? b.qty : b.amt;
      const alt = measure === 'qty' ? b.amt : b.qty;
      const mk = monthKey(b.date);
      const range = gsmRange(b.gsm);
      const li = mk - lyFyStart;
      const ci = mk - cyFyStart;
      const inGsm = !gsm || range === gsm;
      if (li >= 0 && li < 12) {
        if (inGsm) { ly[li] += v; lyAlt[li] += alt; }
        if (li < elapsed) {
          const e = byGsm.get(range) ?? { ly: 0, cy: 0 };
          e.ly += v;
          byGsm.set(range, e);
        }
      }
      if (ci >= 0 && ci < elapsed) {
        if (inGsm) { cy[ci] += v; cyAlt[ci] += alt; }
        const e = byGsm.get(range) ?? { ly: 0, cy: 0 };
        e.cy += v;
        byGsm.set(range, e);
      }
    }
    return { ly, cy, lyAlt, cyAlt, byGsm };
  }, [bills, measure, division, gsm, lyFyStart, cyFyStart, elapsed]);

  const fmt = (v: number) => (measure === 'qty' ? fmtKg(v) : fmtINR(v));
  const fmtAlt = (v: number) => (measure === 'qty' ? fmtINR(v) : fmtKg(v));
  // hover always leads with the KG, then the amount
  const both = (v: number | null, alt: number) => {
    if (v === null) return '–';
    return measure === 'qty' ? `${fmt(v)} · ${fmtAlt(alt)}` : `${fmtAlt(alt)} · ${fmt(v)}`;
  };
  const fmtShort = (v: number) => (measure === 'qty' ? fmtMT(v) : fmtINRShort(v));
  const label = (v: number) => (measure === 'qty'
    ? (v >= 1000 ? `${(v / 1000).toFixed(1)}k` : String(Math.round(v)))
    : (v >= 1e7 ? `₹${(v / 1e7).toFixed(2)}Cr` : v >= 1e5 ? `₹${(v / 1e5).toFixed(1)}L` : `₹${Math.round(v / 1000)}k`));
  const axis = (v: number) => (measure === 'qty'
    ? (v >= 1000 ? `${Math.round(v / 1000)}k` : String(v))
    : (v >= 1e5 ? `${Math.round(v / 1e5)}L` : v >= 1000 ? `${Math.round(v / 1000)}k` : String(v)));

  const lyToDate = ly.slice(0, elapsed).reduce((a, b) => a + b, 0);
  const cyToDate = cy.slice(0, elapsed).reduce((a, b) => a + b, 0);
  const delta = pct(cyToDate, lyToDate);
  const gsmRows = [...GSM_RANGES.map((r) => r.label), 'No GSM']
    .filter((l) => byGsm.has(l))
    .map((l) => ({ label: l, ...byGsm.get(l)! }));
  const lyName = `LY ${fyLabel(lyFyStart).replace('FY ', '')}`;
  const cyName = `CY ${fyLabel(cyFyStart).replace('FY ', '')}`;
  const what = measure === 'qty' ? 'Qty' : 'Amt';

  return (
    <Card>
      <CardContent>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ justifyContent: 'space-between', alignItems: { md: 'center' }, mb: 1.5 }}>
          <Box>
            <Typography variant="subtitle1" sx={{ fontSize: 15.5 }}>LY {what} and CY {what} by Month</Typography>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap' }}>
              <Typography variant="caption" color="text.secondary">
                Apr – {FY_MONTHS[elapsed - 1]}: {lyName} {fmtShort(lyToDate)} → {cyName} {fmtShort(cyToDate)}
              </Typography>
              {delta !== null && (
                <Chip size="small" color={delta >= 0 ? 'success' : 'error'} label={`${delta > 0 ? '+' : ''}${delta}%`} sx={{ height: 20 }} />
              )}
            </Stack>
          </Box>
          <Stack direction="row" useFlexGap spacing={1} sx={{ flexWrap: 'wrap', alignItems: 'center' }}>
            <ToggleButtonGroup size="small" exclusive value={measure} onChange={(_, v: Measure | null) => v && setMeasure(v)}>
              <ToggleButton value="amt">Amount (₹)</ToggleButton>
              <ToggleButton value="qty">Qty (KG)</ToggleButton>
            </ToggleButtonGroup>
            <TextField select size="small" label="Division" value={division} onChange={(e) => setDivision(e.target.value)}
              sx={{ minWidth: 130 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
              <MenuItem value="">All</MenuItem>
              {divisions.map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}
            </TextField>
            <TextField select size="small" label="GSM range" value={gsm} onChange={(e) => setGsm(e.target.value)}
              sx={{ minWidth: 130 }} slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}>
              <MenuItem value="">All</MenuItem>
              {gsms.map((g) => <MenuItem key={g} value={g}>{g}</MenuItem>)}
            </TextField>
          </Stack>
        </Stack>

        <Stack direction={{ xs: 'column', lg: 'row' }} spacing={2}>
          <Box sx={{ flex: 1, minWidth: 0, height: 300 }}>
            {bills ? (
              <LineChart
                xAxis={[{ scaleType: 'point', data: FY_MONTHS }]}
                yAxis={[{ valueFormatter: axis, width: 48 }]}
                series={[
                  { id: 'ly', label: lyName, data: ly, color: viz.series[4], area: true, showMark: true, curve: 'linear', valueFormatter: (v, { dataIndex }) => both(v ?? 0, lyAlt[dataIndex]) },
                  { id: 'cy', label: cyName, data: cy.map((v, i) => (i < elapsed ? v : null)), color: viz.series[0], area: true, showMark: true, curve: 'linear', valueFormatter: (v, { dataIndex }) => both(v, cyAlt[dataIndex]) },
                ]}
                grid={{ horizontal: true }}
                margin={{ left: 0, right: 24, top: 16, bottom: 0 }}
                sx={{ '& .MuiLineChart-area': { fillOpacity: 0.15 }, '& .MuiLineChart-line': { strokeWidth: 2.5 } }}
              >
                <PointLabels format={label} />
              </LineChart>
            ) : (
              <Typography color="text.secondary" sx={{ pt: 12, textAlign: 'center' }}>Loading bills…</Typography>
            )}
          </Box>

          <Box sx={{ width: { lg: 400 }, flexShrink: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.5 }}>
              GSM wise · Apr – {FY_MONTHS[elapsed - 1]}{division ? ` · ${division}` : ''}
            </Typography>
            <Table size="small" sx={{ '& td, & th': { whiteSpace: 'nowrap' } }}>
              <TableHead>
                <TableRow>
                  <TableCell>GSM</TableCell>
                  <TableCell align="right">LY</TableCell>
                  <TableCell align="right">CY</TableCell>
                  <TableCell align="right">Change</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {gsmRows.map((r) => {
                  const p = pct(r.cy, r.ly);
                  return (
                    <TableRow key={r.label} hover selected={gsm === r.label} onClick={() => setGsm(gsm === r.label ? '' : r.label)} sx={{ cursor: 'pointer' }}>
                      <TableCell sx={{ fontWeight: 600 }}>{r.label}</TableCell>
                      <TableCell align="right">{fmtShort(r.ly)}</TableCell>
                      <TableCell align="right">{fmtShort(r.cy)}</TableCell>
                      <TableCell align="right" sx={{ fontWeight: 600, color: p === null ? 'text.secondary' : p >= 0 ? 'success.main' : 'error.main' }}>
                        {p === null ? (r.cy ? 'New' : '–') : `${p > 0 ? '+' : ''}${p}%`}
                      </TableCell>
                    </TableRow>
                  );
                })}
                {bills && !gsmRows.length && (
                  <TableRow><TableCell colSpan={4} sx={{ color: 'text.secondary' }}>No bills in these months.</TableCell></TableRow>
                )}
              </TableBody>
            </Table>
          </Box>
        </Stack>
      </CardContent>
    </Card>
  );
}
