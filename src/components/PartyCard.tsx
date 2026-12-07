import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import { alpha } from '@mui/material/styles';
import type { ScootRow } from '../lib/analytics';
import { fmtKg, mkLabel } from '../lib/format';
import { KIND_COLORS } from '../lib/status';
import StatusChip from './StatusChip';

/** Phone layout of one Scoot Sheet row. */
export default function PartyCard({ row, refMonth, onOpen, onCall }: { row: ScootRow; refMonth: number; onOpen: () => void; onCall: () => void }) {
  const c = KIND_COLORS[row.status.kind];
  return (
    <Card sx={{ position: 'relative', overflow: 'hidden', '&::before': { content: '""', position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: c.fg } }}>
      <CardActionArea onClick={onOpen} sx={{ p: 1.75, pl: 2.25, pr: 7 }}>
        <Typography sx={{ fontWeight: 750, fontSize: 15, lineHeight: 1.25 }} noWrap>{row.name}</Typography>
        <Typography variant="caption" color="text.secondary" noWrap sx={{ display: 'block' }}>
          {[row.code, row.city, row.coordinator].filter(Boolean).join(' · ')}
        </Typography>
        <Box sx={{ mt: 1 }}><StatusChip status={row.status} /></Box>
        <Stack direction="row" spacing={2} sx={{ mt: 1.25 }}>
          {[
            [`${mkLabel(refMonth - 12)}`, fmtKg(row.lyMonth.qty)],
            ['Avg 3M', fmtKg(row.avg3Qty)],
            ['Gap', row.gapKg ? fmtKg(row.gapKg) : '–'],
          ].map(([k, v]) => (
            <Box key={k} sx={{ minWidth: 0 }}>
              <Typography sx={{ fontSize: 10.5, fontWeight: 700, color: 'text.secondary', letterSpacing: 0.3 }}>{k}</Typography>
              <Typography sx={{ fontSize: 13, fontWeight: 700, fontVariantNumeric: 'tabular-nums' }} noWrap>{v}</Typography>
            </Box>
          ))}
        </Stack>
        {row.missedItems.length > 0 && (
          <Typography variant="caption" sx={{ display: 'block', mt: 1, color: KIND_COLORS.red.fg, fontWeight: 650 }}>
            {row.missedItems.length} item{row.missedItems.length > 1 ? 's' : ''} stopped this year
          </Typography>
        )}
      </CardActionArea>
      <IconButton
        aria-label={`Log call for ${row.name}`}
        onClick={onCall}
        sx={{ position: 'absolute', right: 12, top: 14, color: 'primary.main', bgcolor: (t) => alpha(t.palette.primary.main, 0.1), '&:hover': { bgcolor: (t) => alpha(t.palette.primary.main, 0.18) } }}
      >
        <AddIcCallOutlined fontSize="small" />
      </IconButton>
    </Card>
  );
}
