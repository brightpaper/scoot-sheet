import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardActionArea from '@mui/material/CardActionArea';
import CardActions from '@mui/material/CardActions';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import AddIcCallOutlined from '@mui/icons-material/AddIcCallOutlined';
import type { ScootRow } from '../lib/analytics';
import { fmtKg, mkLabel } from '../lib/format';
import StatusChip from './StatusChip';

/** Phone layout of one Scoot Sheet row (standard MUI card). */
export default function PartyCard({ row, refMonth, onOpen, onCall }: { row: ScootRow; refMonth: number; onOpen: () => void; onCall?: () => void }) {
  return (
    <Card variant="outlined">
      <CardActionArea onClick={onOpen}>
        <CardContent sx={{ pb: 1 }}>
          <Typography variant="subtitle1" sx={{ fontWeight: 500 }} noWrap>{row.name}</Typography>
          <Typography variant="body2" color="text.secondary" noWrap>
            {[row.code, row.city, row.coordinator, row.salesCor].filter(Boolean).join(' · ')}
          </Typography>
          <Box sx={{ mt: 1 }}><StatusChip status={row.status} /></Box>
          <Stack direction="row" spacing={2} sx={{ mt: 1.5 }}>
            {[
              [mkLabel(refMonth - 12), fmtKg(row.lyMonth.qty)],
              ['Avg 3M', fmtKg(row.avg3Qty)],
              ['Gap', row.gapKg ? fmtKg(row.gapKg) : '–'],
            ].map(([k, v]) => (
              <Box key={k} sx={{ minWidth: 0 }}>
                <Typography variant="caption" color="text.secondary">{k}</Typography>
                <Typography variant="body2" noWrap>{v}</Typography>
              </Box>
            ))}
          </Stack>
          {row.missedItems.length > 0 && (
            <Typography variant="caption" color="error" sx={{ display: 'block', mt: 1 }}>
              {row.missedItems.length} item{row.missedItems.length > 1 ? 's' : ''} stopped this year
            </Typography>
          )}
        </CardContent>
      </CardActionArea>
      {onCall && (
        <CardActions>
          <Button size="small" startIcon={<AddIcCallOutlined />} onClick={onCall}>Log call</Button>
        </CardActions>
      )}
    </Card>
  );
}
