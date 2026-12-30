import { useMemo, useState } from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';
import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import Layout from './components/Layout';
import { DataProvider, useData } from './data/DataContext';
import CallLog from './pages/CallLog';
import Dashboard from './pages/Dashboard';
import PartyDetail from './pages/PartyDetail';
import NbdCrr from './pages/NbdCrr';
import TeamDashboard from './pages/TeamDashboard';
import Enquiries from './pages/Enquiries';
import ScootSheet from './pages/ScootSheet';
import SignIn from './pages/SignIn';
import { makeTheme } from './theme';

function Pages() {
  const { model, loading, error, reload, signOut } = useData();
  if (error)
    return (
      <Alert
        severity="error"
        action={
          <>
            <Button color="inherit" onClick={() => reload(true)}>Retry</Button>
            <Button color="inherit" onClick={signOut}>Sign out</Button>
          </>
        }
      >
        {error}
      </Alert>
    );
  if (!model)
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', height: '60vh' }}>
        {loading && <CircularProgress />}
      </Box>
    );
  return (
    <Routes>
      {/* the app opens on the Scoot Sheet */}
      <Route path="/" element={<Navigate to="/scoot" replace />} />
      <Route path="/dashboard" element={<Dashboard />} />
      <Route path="/scoot" element={<ScootSheet />} />
      <Route path="/party/:code" element={<PartyDetail />} />
      <Route path="/calls" element={<CallLog />} />
      <Route path="/nbd" element={<NbdCrr />} />
      <Route path="/team" element={<TeamDashboard />} />
      <Route path="/enquiries" element={<Enquiries />} />
      <Route path="*" element={<Navigate to="/scoot" replace />} />
    </Routes>
  );
}

function Shell({ mode, toggle }: { mode: 'light' | 'dark'; toggle: () => void }) {
  const { needSignIn } = useData();
  if (needSignIn) return <SignIn />;
  return (
    <HashRouter>
      <Layout mode={mode} toggleMode={toggle}>
        <Pages />
      </Layout>
    </HashRouter>
  );
}

export default function App() {
  const [mode, setMode] = useState<'light' | 'dark'>(
    () => (localStorage.getItem('theme') as 'light' | 'dark') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  );
  const theme = useMemo(() => makeTheme(mode), [mode]);
  const toggle = () => setMode((m) => { const n = m === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', n); return n; });

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <DataProvider>
        <Shell mode={mode} toggle={toggle} />
      </DataProvider>
    </ThemeProvider>
  );
}
  