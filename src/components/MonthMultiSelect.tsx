import Checkbox from '@mui/material/Checkbox';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { mkLabel } from '../lib/format';

const FY = -1; // the "This FY" row

/** Text for a set of months: one name, "This FY", up to three names, else "5 months". */
export function monthsLabel(value: number[], fy: number[]): string {
  const v = [...value].sort((a, b) => a - b);
  if (fy.length > 1 && v.length === fy.length && fy.every((m) => v.includes(m))) return `This FY · Apr–${mkLabel(fy[fy.length - 1])}`;
  if (v.length <= 3) return v.map(mkLabel).join(', ');
  return `${v.length} months`;
}

/**
 * Pick one or more months. "This FY" selects April .. the month chosen at the top (clicking
 * it again goes back to that one month). At least one month always stays picked.
 */
export default function MonthMultiSelect({ months, value, onChange, fy }: {
  months: number[]; // options, newest first
  value: number[];
  onChange: (v: number[]) => void;
  fy: number[];
}) {
  const allFy = fy.length > 0 && fy.every((m) => value.includes(m)) && value.length === fy.length;
  return (
    <TextField
      select size="small" label="Months" value={value} sx={{ minWidth: 190, maxWidth: 260 }}
      slotProps={{
        select: {
          multiple: true,
          renderValue: () => monthsLabel(value, fy),
          MenuProps: { slotProps: { paper: { sx: { maxHeight: 420 } } } },
        },
      }}
      onChange={(e) => {
        const raw = e.target.value as unknown as number[];
        if (raw.includes(FY)) { onChange(allFy ? [fy[fy.length - 1]] : fy); return; }
        if (raw.length) onChange(raw.map(Number));
      }}
    >
      <MenuItem value={FY} dense sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Checkbox size="small" checked={allFy} sx={{ py: 0 }} />
        <ListItemText primary={`This FY · Apr–${mkLabel(fy[fy.length - 1] ?? 0)}`} />
      </MenuItem>
      {months.map((m) => (
        <MenuItem key={m} value={m} dense>
          <Checkbox size="small" checked={value.includes(m)} sx={{ py: 0 }} />
          <ListItemText primary={mkLabel(m)} />
        </MenuItem>
      ))}
    </TextField>
  );
}
