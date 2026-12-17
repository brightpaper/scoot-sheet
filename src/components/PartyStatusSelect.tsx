import { useState } from 'react';
import CircularProgress from '@mui/material/CircularProgress';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import { useData } from '../data/DataContext';
import { postPartyStatus, type PartyStatusWord } from '../lib/api';
import type { ScootRow } from '../lib/analytics';

const WORDS: PartyStatusWord[] = ['Active', 'Non Active', 'Dormant', 'Do Not Deal'];
export const statusWordOf = (r: Pick<ScootRow, 'doNotDeal' | 'markedDormant' | 'nonActive'>): PartyStatusWord =>
  r.doNotDeal ? 'Do Not Deal' : r.nonActive ? 'Non Active' : r.markedDormant ? 'Dormant' : 'Active';

/**
 * The party's Status from the sheet, as a dropdown: changing it writes the sheet's "Status"
 * cell and moves the party to that list. Owners only (shows nothing for anyone else).
 */
export default function PartyStatusSelect({ row, onDone, size = 'small' }: {
  row: ScootRow;
  onDone: (msg: string) => void;
  size?: 'small' | 'medium';
}) {
  const { data, companyId, reload } = useData();
  const [busy, setBusy] = useState(false);
  if (!data?.user.owner) return null;
  const value = statusWordOf(row);
  const change = async (v: PartyStatusWord) => {
    if (v === value) return;
    setBusy(true);
    try {
      const r = await postPartyStatus(companyId, row.code, v);
      onDone(r.msg);
      reload(false);
    } catch (e) {
      onDone(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <TextField
      select size={size} value={value} disabled={busy} label={size === 'small' ? undefined : 'Status'}
      onChange={(e) => change(e.target.value as PartyStatusWord)}
      onClick={(e) => e.stopPropagation()}
      slotProps={{ input: { endAdornment: busy ? <CircularProgress size={16} sx={{ mr: 2 }} /> : undefined } }}
      sx={{ minWidth: 140, '& .MuiInputBase-input': { py: size === 'small' ? 0.5 : undefined, fontSize: 13 } }}
    >
      {WORDS.map((w) => <MenuItem key={w} value={w}>{w}</MenuItem>)}
    </TextField>
  );
}
