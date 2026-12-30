import { useMemo, useState } from 'react';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import Grid from '@mui/material/Grid';
import Stack from '@mui/material/Stack';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { DataGrid, type GridColDef } from '@mui/x-data-grid';
import TrendingUpOutlined from '@mui/icons-material/TrendingUpOutlined';
import CurrencyRupeeOutlined from '@mui/icons-material/CurrencyRupeeOutlined';
import KpiTile from './KpiTile';
import { readOnlyGridSx } from './FoldCard';
import type { MonthQA, ScootRow } from '../lib/analytics';
import { fmtINRShort, fmtMT, mkLabel } from '../lib/format';
import { growth, type GrowthRow } from '../lib/team';

/** % change, null when last year was nothing. */
const change = (cy: number, ly: number) => (ly > 0 ? Math.round(((cy - ly) / ly) * 1000) / 10 : null);
const signed = (v: number | null) => (v === null ? '–' : `${v > 0 ? '+' : ''}${v}%`);
const ChangeCell = ({ v }: { v: number | null }) => (
  <Box component="span" sx={{ color: v === null ? 'text.secondary' : v < 0 ? 'error.main' : 'success.main', fontWeight: 600 }}>{signed(v)}</Box>
);

const cols = (by: 'salesCor' | 'coordinator'): GridColDef<GrowthRow>[] => [
  { field: 'name', headerName: by === 'salesCor' ? 'Sales Co-ordinator' : 'Marketing Executive', flex: 1, minWidth: 140 },
  { field: 'ly', headerName: 'Last year', type: 'number', width: 105, valueFormatter: (v: number) => fmtMT(v) },
  { field: 'cy', headerName: 'This year', type: 'number', width: 105, valueFormatter: (v: number) => fmtMT(v) },
  {
    field: 'diff', headerName: 'Change', type: 'number', width: 110, valueGetter: (_v, r) => r.cy - r.ly,
    renderCell: (p) => <Box component="span" sx={{ color: p.value < 0 ? 'error.main' : 'success.main' }}>{p.value > 0 ? '+' : ''}{fmtMT(p.value)}</Box>,
  },
  { field: 'pct', headerName: 'KG %', type: 'number', width: 90, valueGetter: (_v, r) => change(r.cy, r.ly), renderCell: (p) => <ChangeCell v={p.value} /> },
  { field: 'amtPct', headerName: 'Amount %', type: 'number', width: 100, valueGetter: (_v, r) => change(r.cyAmt, r.lyAmt), renderCell: (p) => <ChangeCell v={p.value} /> },
];

/**
 * Growth vs last year (sale data): April .. the last month with sale data this FY against the same
 * months of last FY, in KG and amount, in total and per Sales Co-ordinator / Marketing Executive.
 */
export default function GrowthSection({ rows, partyMonthly, cyFyStart, refMonth, maxMonth }: {
  rows: ScootRow[]; partyMonthly: Map<string, Map<number, MonthQA>>; cyFyStart: number; refMonth: number; maxMonth: number;
}) {
  const [by, setBy] = useState<'salesCor' | 'coordinator'>('salesCor');
  // only months that have sale data: a month not yet updated would show as a fall
  const end = Math.min(refMonth, maxMonth);
  const g = useMemo(() => growth(rows, partyMonthly, cyFyStart, end, by), [rows, partyMonthly, cyFyStart, end, by]);
  const kg = change(g.total.cy, g.total.ly);
  const amt = change(g.total.cyAmt, g.total.lyAmt);
  const span = `Apr–${mkLabel(end)}`;
  const lySpan = `Apr–${mkLabel(end - 12)}`;

  return (
    <>
      <Grid size={12}>
        <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5} sx={{ alignItems: { sm: 'center' }, justifyContent: 'space-between', mt: 1 }}>
          <Box>
            <Typography variant="h6">Growth vs last year</Typography>
            <Typography variant="caption" color="text.secondary">
              Sale data, {span} against {lySpan}{end < refMonth ? ` (sale data goes only up to ${mkLabel(maxMonth)})` : ''}
            </Typography>
          </Box>
          <ToggleButtonGroup size="small" exclusive value={by} onChange={(_, v) => v && setBy(v)}>
            <ToggleButton value="salesCor">By Sales Co-ordinator</ToggleButton>
            <ToggleButton value="coordinator">By Marketing Executive</ToggleButton>
          </ToggleButtonGroup>
        </Stack>
      </Grid>
      <Grid size={{ xs: 12, md: 4 }}>
        <Stack spacing={2} sx={{ height: '100%' }}>
          <KpiTile color={kg !== null && kg < 0 ? 'error' : 'success'} icon={<TrendingUpOutlined />} label={`Quantity · ${span}`}
            value={signed(kg)} sub={`${fmtMT(g.total.cy)} this year vs ${fmtMT(g.total.ly)} last year`} />
          <KpiTile color={amt !== null && amt < 0 ? 'error' : 'success'} icon={<CurrencyRupeeOutlined />} label={`Sale amount · ${span}`}
            value={signed(amt)} sub={`${fmtINRShort(g.total.cyAmt)} this year vs ${fmtINRShort(g.total.lyAmt)} last year`} />
        </Stack>
      </Grid>
      <Grid size={{ xs: 12, md: 8 }}>
        <Card sx={{ height: '100%' }}>
          <Box sx={{ height: Math.max(240, g.people.length * 36 + 110) }}>
            <DataGrid rows={g.people} columns={cols(by)} density="compact" disableRowSelectionOnClick hideFooter showToolbar sx={readOnlyGridSx}
              slotProps={{ toolbar: { csvOptions: { fileName: `growth-${by}-${span}`, utf8WithBom: true } } }}
              localeText={{ noRowsLabel: 'No sale in these months.' }} />
          </Box>
        </Card>
      </Grid>
    </>
  );
}
