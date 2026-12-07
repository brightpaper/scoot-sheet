import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import AppBar from '@mui/material/AppBar';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Drawer from '@mui/material/Drawer';
import IconButton from '@mui/material/IconButton';
import LinearProgress from '@mui/material/LinearProgress';
import MenuItem from '@mui/material/MenuItem';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Toolbar from '@mui/material/Toolbar';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import useMediaQuery from '@mui/material/useMediaQuery';
import { alpha, useTheme } from '@mui/material/styles';
import MenuIcon from '@mui/icons-material/Menu';
import SpaceDashboardOutlined from '@mui/icons-material/SpaceDashboardOutlined';
import ViewListOutlined from '@mui/icons-material/ViewListOutlined';
import PhoneInTalkOutlined from '@mui/icons-material/PhoneInTalkOutlined';
import Refresh from '@mui/icons-material/Refresh';
import DarkModeOutlined from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlined from '@mui/icons-material/LightModeOutlined';
import Logout from '@mui/icons-material/Logout';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import { useData } from '../data/DataContext';
import { mk, mkLabel } from '../lib/format';

const DRAWER = 248;
const NAV = [
  { to: '/', label: 'Dashboard', icon: <SpaceDashboardOutlined fontSize="small" /> },
  { to: '/scoot', label: 'Scoot Sheet', icon: <ViewListOutlined fontSize="small" /> },
  { to: '/calls', label: 'Call Log', icon: <PhoneInTalkOutlined fontSize="small" /> },
];

/** Compact pill selector used in the top bar */
function PillSelect({ icon, value, onChange, children, label }: { icon: ReactNode; value: string | number; onChange: (v: string) => void; children: ReactNode; label: string }) {
  return (
    <Select
      size="small"
      value={value}
      onChange={(e) => onChange(String(e.target.value))}
      inputProps={{ 'aria-label': label }}
      startAdornment={<Box sx={{ display: 'flex', color: 'text.secondary', mr: 0.75, ml: -0.25 }}>{icon}</Box>}
      sx={{ borderRadius: 999, fontWeight: 650, fontSize: 14, minWidth: { xs: 0, sm: 140 }, '& .MuiSelect-select': { py: 0.85 } }}
    >
      {children}
    </Select>
  );
}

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

  const initials = (data?.user.email || '?').slice(0, 1).toUpperCase();

  const pc = t.palette.primary.main;
  const nav = (
    <Box sx={{ width: DRAWER, height: '100%', display: 'flex', flexDirection: 'column', bgcolor: 'background.paper', borderRight: `1px solid ${t.palette.divider}` }}>
      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center', px: 2.5, pt: 3, pb: 3 }}>
        <Box sx={{ width: 36, height: 36, borderRadius: 2.5, display: 'grid', placeItems: 'center', bgcolor: alpha(pc, 0.1), color: pc, fontWeight: 800, fontSize: 16 }}>
          S
        </Box>
        <Box sx={{ minWidth: 0 }}>
          <Typography sx={{ fontWeight: 750, lineHeight: 1.15 }}>Scoot Sheet</Typography>
          <Typography sx={{ fontSize: 12, color: 'text.secondary' }}>Party Insights</Typography>
        </Box>
      </Stack>

      <Box component="nav" sx={{ px: 1.5 }}>
        {NAV.map((n) => {
          const active = n.to === '/' ? loc.pathname === '/' : loc.pathname.startsWith(n.to) || (n.to === '/scoot' && loc.pathname.startsWith('/party'));
          return (
            <Box
              key={n.to}
              component={NavLink}
              to={n.to}
              onClick={() => setOpen(false)}
              sx={{
                display: 'flex', alignItems: 'center', gap: 1.5, px: 1.5, py: 1.2, mb: 0.5, borderRadius: 2.5,
                textDecoration: 'none', fontSize: 14.5, fontWeight: active ? 650 : 500,
                color: active ? pc : 'text.secondary',
                bgcolor: active ? alpha(pc, 0.08) : 'transparent',
                transition: 'background-color .15s, color .15s',
                '&:hover': { bgcolor: alpha(pc, active ? 0.1 : 0.05), color: active ? pc : 'text.primary' },
              }}
            >
              <Box sx={{ display: 'flex' }}>{n.icon}</Box>
              {n.label}
            </Box>
          );
        })}
      </Box>

      <Box sx={{ flex: 1 }} />

      {data && (
        <Box sx={{ m: 1.5, p: 1.75, borderRadius: 3, bgcolor: 'background.default' }}>
          <Stack direction="row" spacing={1.25} sx={{ alignItems: 'center' }}>
            <Avatar sx={{ width: 34, height: 34, fontSize: 14, fontWeight: 700, bgcolor: alpha(pc, 0.12), color: pc }}>{initials}</Avatar>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Typography sx={{ fontSize: 13, fontWeight: 650 }} noWrap>{data.user.who}</Typography>
              <Typography sx={{ fontSize: 11.5, color: 'text.secondary' }} noWrap>{data.user.email}</Typography>
            </Box>
            <Tooltip title="Sign out">
              <IconButton size="small" onClick={signOut} aria-label="Sign out" sx={{ color: 'text.secondary' }}>
                <Logout fontSize="small" />
              </IconButton>
            </Tooltip>
          </Stack>
          <Typography sx={{ mt: 1.25, fontSize: 11.5, color: 'text.secondary' }}>
            {data.parties.length} parties · {data.calls.length} calls · updated {new Date(data.loadedAt).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
          </Typography>
        </Box>
      )}
    </Box>
  );

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        color="inherit"
        elevation={0}
        sx={{
          ml: { md: `${DRAWER}px` }, width: { md: `calc(100% - ${DRAWER}px)` },
          bgcolor: alpha(t.palette.background.default, 0.82), backdropFilter: 'saturate(180%) blur(12px)',
          borderBottom: `1px solid ${t.palette.divider}`,
        }}
      >
        <Toolbar sx={{ gap: 1, minHeight: { xs: 60, md: 68 } }}>
          {!desktop && (
            <IconButton edge="start" onClick={() => setOpen(true)} aria-label="Menu">
              <MenuIcon />
            </IconButton>
          )}
          <PillSelect label="Company" icon={<BusinessOutlined sx={{ fontSize: 18 }} />} value={companyId} onChange={setCompanyId}>
            {companies.map((c) => (
              <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>
            ))}
          </PillSelect>
          <PillSelect label="Month" icon={<CalendarMonthOutlined sx={{ fontSize: 18 }} />} value={refMonth} onChange={(v) => setRefMonth(Number(v))}>
            {months.map((k) => (
              <MenuItem key={k} value={k}>{mkLabel(k)}</MenuItem>
            ))}
          </PillSelect>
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
        {loading && <LinearProgress sx={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: 2 }} />}
      </AppBar>
      <Drawer
        variant={desktop ? 'permanent' : 'temporary'}
        open={desktop || open}
        onClose={() => setOpen(false)}
        sx={{ width: { md: DRAWER }, flexShrink: 0, '& .MuiDrawer-paper': { width: DRAWER, boxSizing: 'border-box', border: 0 } }}
      >
        {nav}
      </Drawer>
      <Box component="main" sx={{ flex: 1, minWidth: 0, px: { xs: 1.5, sm: 2.5, md: 4 }, pb: 4, pt: { xs: 9.5, md: 11.5 }, maxWidth: 1600, mx: 'auto', width: '100%' }}>
        {children}
      </Box>
    </Box>
  );
}
