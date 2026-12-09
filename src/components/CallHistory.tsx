import Box from '@mui/material/Box';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { useData } from '../data/DataContext';
import type { CallRow } from '../lib/analytics';
import { fmtDate } from '../lib/format';

/** The last few calls of a party: date, who called, outcome, who they spoke to, what was said. */
export default function CallHistory({ calls, max = 3, title = 'What was said last time' }: { calls: CallRow[]; max?: number; title?: string }) {
  const { data } = useData();
  const list = calls.slice(0, max);
  if (!list.length) return null;
  return (
    <Box sx={{ textAlign: 'left', border: 1, borderColor: 'divider', borderRadius: 2, p: 1.5, bgcolor: 'action.hover' }}>
      <Typography variant="subtitle2" sx={{ mb: 1 }}>{title}</Typography>
      <Stack spacing={1.25}>
        {list.map((c, i) => (
          <Box key={`${c.row}-${i}`} sx={{ pl: 1.25, borderLeft: 4, borderColor: data?.outcomeColors[c.outcome] && data.outcomeColors[c.outcome] !== '#ffffff' ? data.outcomeColors[c.outcome] : 'divider' }}>
            <Typography variant="body2" sx={{ fontWeight: 600 }}>
              {fmtDate(c.date)} · {c.outcome || 'No outcome'}
              <Typography component="span" variant="caption" color="text.secondary"> · {c.coordinator}{c.contact ? ` → ${c.contact}` : ''}</Typography>
            </Typography>
            <Typography variant="body2" color={c.remark ? 'text.primary' : 'text.secondary'} sx={{ whiteSpace: 'pre-wrap' }}>
              {c.remark ? `“${c.remark}”` : 'No remark written'}
            </Typography>
          </Box>
        ))}
      </Stack>
      {calls.length > max && (
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          + {calls.length - max} older call{calls.length - max > 1 ? 's' : ''} on the party page
        </Typography>
      )}
    </Box>
  );
}
