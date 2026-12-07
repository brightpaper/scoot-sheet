import { useEffect, useRef, useState } from 'react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Card from '@mui/material/Card';
import CardContent from '@mui/material/CardContent';
import Typography from '@mui/material/Typography';
import { useData } from '../data/DataContext';
import { GOOGLE_CLIENT_ID, loadGis } from '../lib/api';

export default function SignIn() {
  const { signIn } = useData();
  const btn = useRef<HTMLDivElement>(null);
  const [err, setErr] = useState<string | null>(GOOGLE_CLIENT_ID ? null : 'VITE_GOOGLE_CLIENT_ID is not set.');

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    loadGis()
      .then(() => {
        const id = window.google!.accounts.id;
        id.initialize({ client_id: GOOGLE_CLIENT_ID, callback: (r) => signIn(r.credential), auto_select: true, hd: 'brightpaper.co.in', use_fedcm_for_prompt: true });
        if (btn.current) id.renderButton(btn.current, { theme: 'filled_blue', size: 'large', shape: 'pill', text: 'signin_with', width: 280 });
        id.prompt();
      })
      .catch((e: Error) => setErr(e.message));
  }, [signIn]);

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2, background: 'linear-gradient(160deg,#0d2a50 0%,#1b4f8f 60%,#e6effd 60%)' }}>
      <Card sx={{ maxWidth: 420, width: '100%', boxShadow: '0 24px 60px -30px rgba(13,42,80,.6)' }}>
        <CardContent sx={{ p: 4, textAlign: 'center' }}>
          <Typography variant="overline" sx={{ letterSpacing: 2, color: '#42607f' }}>Party Insights</Typography>
          <Typography variant="h5" sx={{ color: '#0d2a50', mt: 0.5 }}>Scoot Sheet</Typography>
          <Typography variant="body2" sx={{ color: '#42607f', mt: 1.5, mb: 3 }}>
            Sign in with your Bright Paper Google account. You will see only the parties assigned to you.
          </Typography>
          <Box ref={btn} sx={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} />
          {err && <Alert severity="error" sx={{ mt: 2, textAlign: 'left' }}>{err}</Alert>}
        </CardContent>
      </Card>
    </Box>
  );
}
