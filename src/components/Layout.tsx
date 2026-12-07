import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import MenuItem from '@mui/material/MenuItem';
import TextField from '@mui/material/TextField';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import DashboardOutlined from '@mui/icons-material/DashboardOutlined';
import TableChartOutlined from '@mui/icons-material/TableChartOutlined';
import PhoneInTalkOutlined from '@mui/icons-material/PhoneInTalkOutlined';
import Refresh from '@mui/icons-material/Refresh';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Logout from '@mui/icons-material/Logout';
import PersonOutline from '@mui/icons-material/PersonOutlined';
import { useData } from '../data/DataContext';
import { mk, mkLabel } from '../lib/format';

const DRAWER = 220;
const NAV = [
  { to: '/', label: 'Dashboard', icon: <DashboardOutlined /> },
  { to: '/scoot', label: 'Scoot Sheet', icon: <TableChartOutlined /> },
  { to: '/calls', label: 'Call Log', icon: <PhoneInTalkOutlined /> },
];

export default function Layout({ children, mode, toggleMode }: { children: ReactNode; mode: 'light' | 'dark'; toggleMode: () => void }) {
  const t = useTheme();
  const desktop = useMediaQuery(t.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const { companyId, setCompanyId, loading, reload, refMonth, setRefMonth, model, data, signOut } = useData();
  const companies = data?.companies?.length ? data.companies : [{ id: companyId, name: companyId.toUpperCase() }];
  const companyName = companies.find((c) => c.id === companyId)?.name ?? companyId.toUpperCase();
  const loc = useLocation();

  const now = new Date();
  const maxM = Math.max(mk(now.getFullYear(), now.getMonth()), model?.maxMonth ?? 0);
  const minM = Math.min(model ? model.minMonth + 12 : maxM - 12, maxM);
  const months: number[] = [];
  for (let k = maxM; k >= minM; k--) months.push(k);

  const nav = (
    <Box sx={{ width: DRAWER }}>
      <Toolbar>
        <Box>
          <Typography sx={{ fontWeight: 750, letterSpacing: 0.3 }}>Scoot Sheet</Typography>
          <Typography variant="caption" color="text.secondary">Party Insights · {companyName}</Typography>
        </Box>
      </Toolbar>
      <List sx={{ px: 1 }}>
        {NAV.map((n) => {
          const active = n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to);
          return (
            <ListItemButton key={n.to} component={NavLink} to={n.to} selected={active} onClick={() => setOpen(false)} sx={{ borderRadius: 2, mb: 0.5 }}>
              <ListItemIcon sx={{ minWidth: 36 }}>{n.icon}</ListItemIcon>
              <ListItemText primary={n.label} />
            </ListItemButton>
          );
        })}
      </List>
      {data && (
        <Box sx={{ px: 3, mt: 2 }}>
          <Chip icon={<PersonOutline />} label={data.user.who} color="primary" variant="outlined" size="small" sx={{ maxWidth: '100%' }} />
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1, wordBreak: 'break-all' }}>
            {data.user.email}
          </Typography>
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Data loaded {new Date(data.loadedAt).toLocaleTimeString('en-IN')}
            <br />
            {data.parties.length} parties · {data.calls.length} calls
          </Typography>
          <Button size="small" startIcon={<Logout />} onClick={signOut} sx={{ mt: 1, ml: -0.5 }}>Sign out</Button>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" color="inherit" sx={{ borderBottom: 1, borderColor: 'divider', ml: { md: `${DRAWER}px` }, width: { md: `calc(100% - ${DRAWER}px)` } }} elevation={0}>
        <Toolbar sx={{ gap: 1.5 }}>
          {!desktop && (
            <IconButton edge="start" onClick={() => setOpen(true)} aria-label="Menu">
              <MenuIcon />
            </IconButton>
          )}
          <TextField select size="small" label="Company" value={companyId} onChange={(e) => setCompanyId(e.target.value)} sx={{ minWidth: 150 }}>
            {companies.map((c) => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </TextField>
          <TextField select size="small" label="Month" value={refMonth} onChange={(e) => setRefMonth(Number(e.target.value))} sx={{ minWidth: 120 }}>
            {months.map((k) => (
              <MenuItem key={k} value={k}>{mkLabel(k)}</MenuItem>
            ))}
          </TextField>
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Reload the latest data from the sheet">
            <span>
              <IconButton onClick={() => reload(true)} disabled={loading} aria-label="Reload"><Refresh /></IconButton>
            </span>
          </Tooltip>
          <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
            <IconButton onClick={toggleMode} aria-label="Toggle theme">{mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}</IconButton>
          </Tooltip>
        </Toolbar>
        {loading && <LinearProgress sx={{ position: 'absolute', bottom: 0, left: 0, right: 0 }} />}
      </AppBar>
      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        open={desktop || open}
        onClose={() => setOpen(false)}
        sx={{ width: { md: DRAWER }, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER, boxSizing: 'border-box' } }}
      >
        {nav}
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: { xs: 1.5, md: 3 }, pt: { xs: 10, md: 11 } }}>
        {children}
      </Box>
    </Box>
  );
}
