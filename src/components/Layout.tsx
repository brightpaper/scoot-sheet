import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemAvatar from '@mui/material/ListItemAvatar';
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
import DashboardIcon from '@mui/icons-material/Dashboard';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import ListAltIcon from '@mui/icons-material/ListAlt';
import PhoneIcon from '@mui/icons-material/Phone';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import Refresh from '@mui/icons-material/Refresh';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Logout from '@mui/icons-material/Logout';
import { useData } from '../data/DataContext';
import CallReminder from './CallReminder';
import { mk, mkLabel } from '../lib/format';

const DRAWER = 240;
const NAV = [
  { to: '/scoot', label: 'Scoot Sheet', icon: <ListAltIcon /> },
  { to: '/dashboard', label: 'Dashboard', icon: <DashboardIcon /> },
  { to: '/team', label: 'Team Dashboard', icon: <GroupsOutlined /> },
  { to: '/nbd', label: 'NBD of CRR', icon: <PersonOffOutlined /> },
  { to: '/enquiries', label: 'Enquiries', icon: <AssignmentOutlined /> },
  { to: '/calls', label: 'Call Log', icon: <PhoneIcon /> },
];

export default function Layout({ children, mode, toggleMode }: { children: ReactNode; mode: 'light' | 'dark'; toggleMode: () => void }) {
  const t = useTheme();
  const desktop = useMediaQuery(t.breakpoints.up('md'));
  const [open, setOpen] = useState(false);
  const { companyId, setCompanyId, loading, reload, refMonth, setRefMonth, model, data, signOut } = useData();
  const companies = data?.companies?.length ? data.companies : [{ id: companyId, name: companyId.toUpperCase() }];
  const loc = useLocation();

  const now = new Date();
  const maxM = Math.max(mk(now.getFullYear(), now.getMonth()), model?.maxMonth ?? 0);
  const minM = Math.min(model ? model.minMonth + 12 : maxM - 12, maxM);
  const months: number[] = [];
  for (let k = maxM; k >= minM; k--) months.push(k);

  const nav = (
    <Box sx={{ width: '100%', display: 'flex', flexDirection: 'column', height: '100%' }}>
      <Toolbar>
        <Typography variant="h6" noWrap>Scoot Sheet</Typography>
      </Toolbar>
      <Divider />
      <List>
        {NAV.map((n) => {
          const active = loc.pathname.startsWith(n.to) || (n.to === '/scoot' && loc.pathname.startsWith('/party'));
          return (
            <ListItem key={n.to} disablePadding>
              <ListItemButton component={NavLink} to={n.to} selected={active} onClick={() => setOpen(false)}>
                <ListItemIcon>{n.icon}</ListItemIcon>
                <ListItemText primary={n.label} />
              </ListItemButton>
            </ListItem>
          );
        })}
      </List>
      <Box sx={{ flex: 1 }} />
      {data && (
        <>
          <Divider />
          <List dense>
            <ListItem
              secondaryAction={
                <Tooltip title="Sign out">
                  <IconButton edge="end" onClick={signOut} aria-label="Sign out"><Logout /></IconButton>
                </Tooltip>
              }
            >
              <ListItemAvatar>
                <Avatar>{data.user.email.slice(0, 1).toUpperCase()}</Avatar>
              </ListItemAvatar>
              <ListItemText
                primary={data.user.who}
                secondary={data.user.email}
                slotProps={{ primary: { noWrap: true }, secondary: { noWrap: true } }}
              />
            </ListItem>
          </List>
          <Typography variant="caption" color="text.secondary" sx={{ px: 2, pb: 2 }}>
            {data.parties.length} parties · {data.calls.length} calls · updated {new Date(data.loadedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </Typography>
        </>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" sx={{ ml: { md: `${DRAWER}px` }, width: { md: `calc(100% - ${DRAWER}px)` } }}>
        <Toolbar sx={{ gap: 1.5 }}>
          {!desktop && (
            <IconButton color="inherit" edge="start" onClick={() => setOpen(true)} aria-label="Menu">
              <MenuIcon />
            </IconButton>
          )}
          <TextField
            select size="small" value={companyId} onChange={(e) => setCompanyId(e.target.value)}
            slotProps={{ htmlInput: { 'aria-label': 'Company' } }}
            sx={{ minWidth: { xs: 110, sm: 160 }, bgcolor: 'background.paper', borderRadius: 1 }}
          >
            {companies.map((c) => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </TextField>
          <TextField
            select size="small" value={refMonth} onChange={(e) => setRefMonth(Number(e.target.value))}
            slotProps={{ htmlInput: { 'aria-label': 'Month' } }}
            sx={{ minWidth: { xs: 100, sm: 130 }, bgcolor: 'background.paper', borderRadius: 1 }}
          >
            {months.map((k) => (
              <MenuItem key={k} value={k}>{mkLabel(k)}</MenuItem>
            ))}
          </TextField>
          <Box sx={{ flex: 1 }} />
          <Tooltip title="Reload the latest data from the sheet">
            <span>
              <IconButton color="inherit" onClick={() => reload(true)} disabled={loading} aria-label="Reload"><Refresh /></IconButton>
            </span>
          </Tooltip>
          <Tooltip title={mode === 'dark' ? 'Light mode' : 'Dark mode'}>
            <IconButton color="inherit" onClick={toggleMode} aria-label="Toggle theme">{mode === 'dark' ? <LightModeOutlined /> : <DarkModeOutlined />}</IconButton>
          </Tooltip>
        </Toolbar>
        {loading && <LinearProgress color="secondary" sx={{ position: 'absolute', bottom: 0, left: 0, right: 0 }} />}
      </AppBar>
      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        open={desktop || open}
        onClose={() => setOpen(false)}
        sx={{ width: { md: DRAWER }, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER, boxSizing: 'border-box', overflowX: 'hidden' } }}
      >
        {nav}
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0, p: { xs: 2, md: 3 } }}>
        <Toolbar />
        {children}
      </Box>
      <CallReminder />
    </Box>
  );
}
