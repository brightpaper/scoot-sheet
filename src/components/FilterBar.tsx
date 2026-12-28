import Stack from '@mui/material/Stack';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import InputAdornment from '@mui/material/InputAdornment';
import Search from '@mui/icons-material/Search';
import type { ReactNode } from 'react';
import { useData } from '../data/DataContext';

export default function FilterBar({ children, showSearch = true }: { children?: ReactNode; showSearch?: boolean }) {
  const { filters, setFilters, coordinators, salesCors } = useData();
  return (
    <Stack direction="row" useFlexGap spacing={1.5} sx={{ flexWrap: 'wrap', mb: 2, alignItems: 'center' }}>
      {coordinators.length > 1 && (
        <TextField
          select size="small" label="Marketing Executive" value={filters.coordinator}
          onChange={(e) => setFilters({ coordinator: e.target.value })} sx={{ minWidth: 180 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">All</MenuItem>
          {coordinators.map((s) => (
            <MenuItem key={s} value={s}>{s}</MenuItem>
          ))}
        </TextField>
      )}
      {salesCors.length > 1 && (
        <TextField
          select size="small" label="Sales Co-ordinator" value={filters.salesCor}
          onChange={(e) => setFilters({ salesCor: e.target.value })} sx={{ minWidth: 180 }}
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
        >
          <MenuItem value="">All</MenuItem>
          {salesCors.map((s) => (
            <MenuItem key={s} value={s}>{s}</MenuItem>
          ))}
        </TextField>
      )}
      {showSearch && (
        <TextField
          size="small"
          placeholder="Search party / code / city…"
          value={filters.search}
          onChange={(e) => setFilters({ search: e.target.value })}
          sx={{ minWidth: 240 }}
          slotProps={{ input: { startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> } }}
        />
      )}
      {children}
    </Stack>
  );
}
