import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import { STATUS_GROUPS, type StatusGroup } from '../lib/analytics';

/** Status filter as standard MUI Tabs: "All (190)", "NO ORDER · 3 MONTHS (10)"… Empty statuses are hidden. */
export default function StatusCards({ counts, total, value, onChange }: { counts: Record<string, number>; total: number; value: StatusGroup | ''; onChange: (g: StatusGroup | '') => void }) {
  const items = STATUS_GROUPS.filter((s) => counts[s.key] || value === s.key);
  return (
    <Tabs
      value={value || 'all'}
      onChange={(_, v: string) => onChange(v === 'all' ? '' : (v as StatusGroup))}
      variant="scrollable"
      scrollButtons="auto"
      allowScrollButtonsMobile
      sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
    >
      <Tab value="all" label={`All (${total})`} />
      {items.map((s) => (
        <Tab key={s.key} value={s.key} label={`${s.label} (${counts[s.key] ?? 0})`} />
      ))}
    </Tabs>
  );
}
