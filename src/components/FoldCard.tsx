import type { ReactNode } from 'react';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';

/**
 * Tabs of lists that start folded away: Show / Hide on the right, and picking a tab opens it.
 * The body (children) is only drawn while open.
 */
export default function FoldCard({ tabs, tab, onTab, open, onOpen, height = 460, children }: {
  tabs: ReactNode[]; tab: number; onTab: (i: number) => void; open: boolean; onOpen: (v: boolean) => void; height?: number; children: ReactNode;
}) {
  return (
    <Card>
      <CardContent sx={{ pb: open ? 0 : undefined }}>
        <Stack direction="row" spacing={1} sx={{ alignItems: 'center', justifyContent: 'space-between' }}>
          <Tabs value={tab} onChange={(_, v: number) => { onTab(v); onOpen(true); }} variant="scrollable" allowScrollButtonsMobile sx={{ minWidth: 0 }}>
            {tabs.map((t, i) => <Tab key={i} label={t} />)}
          </Tabs>
          <Button size="small" onClick={() => onOpen(!open)} endIcon={open ? <ExpandLess /> : <ExpandMore />} sx={{ flexShrink: 0 }}>
            {open ? 'Hide' : 'Show'}
          </Button>
        </Stack>
      </CardContent>
      {open && <Box sx={{ height }}>{children}</Box>}
    </Card>
  );
}

/** Read-only tables: no row hover / cell focus outline, so nothing looks clickable. */
export const readOnlyGridSx = {
  border: 0,
  '& .MuiDataGrid-row:hover': { bgcolor: 'transparent' },
  '& .MuiDataGrid-cell:focus, & .MuiDataGrid-cell:focus-within': { outline: 'none' },
};
