// Property page buyers open. No login. The page itself is in property/PropertyView.jsx.
//   mode "open":  /p/:slug   published page anyone with the link can see
//   mode "share": /s/:token  private link for one person: optional password, expires, and the agent sees what they looked at
// No PDF: the page itself is what we share, and its enquiry form creates a buyer lead in the CRM.
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Button, CircularProgress, Container, Paper, TextField, Typography } from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { errorText, formatDate, publicPropertyApi, whatsappLink } from '../../utils/properties';
import PropertyView from './property/PropertyView';

const Header = ({ business }) => (
  <Box sx={{ bgcolor: business?.color || '#1F4E79', color: '#fff', px: 2, py: 1.5 }}>
    <Container maxWidth="md" disableGutters sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      {business?.logoUrl && <Box component="img" src={business.logoUrl} alt="" sx={{ height: 32, maxWidth: 140, objectFit: 'contain' }} />}
      <Box>
        <Typography fontWeight={700} lineHeight={1.2}>{business?.name || ''}</Typography>
        {business?.tagline && <Typography variant="caption" sx={{ opacity: 0.85 }}>{business.tagline}</Typography>}
      </Box>
    </Container>
  </Box>
);

const Centered = ({ business, children }) => (
  <Box sx={{ minHeight: '100vh', bgcolor: 'grey.100' }}>
    <Header business={business} />
    <Container maxWidth="xs" sx={{ py: 4 }}>{children}</Container>
  </Box>
);

// ---------------------------------------------------------------- open link

const OpenProperty = ({ slug }) => {
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    window.scrollTo(0, 0); // coming from a similar home
    publicPropertyApi.get(slug).then((d) => { setP(d); document.title = d.title; }).catch((err) => setError(errorText(err, 'This property is not available.').join(' ')));
  }, [slug]);
  if (error) return <Centered><Paper sx={{ p: 3, textAlign: 'center' }}><Typography>{error}</Typography></Paper></Centered>;
  if (!p) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  return (
    <PropertyView
      p={p}
      askContact
      onEnquiry={(f) => publicPropertyApi.enquiry(slug, f)}
      onAsk={(body) => publicPropertyApi.ask(slug, body)}
    />
  );
};

// ---------------------------------------------------------------- private share

const SharedProperty = ({ token }) => {
  const [teaser, setTeaser] = useState(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [unlocked, setUnlocked] = useState(null);

  const unlock = async (e, typed = password) => {
    e?.preventDefault();
    setBusy(true);
    setWrong('');
    try {
      const d = await publicPropertyApi.unlock(token, typed.trim());
      setUnlocked(d);
      document.title = d.property.title;
    } catch (err) {
      const status = err?.response?.status;
      const msg = errorText(err).join(' ');
      if (status === 410 || /locked/i.test(msg)) setTeaser((t) => ({ ...t, state: 'BLOCKED', message: msg }));
      else setWrong(msg);
    }
    setBusy(false);
  };

  useEffect(() => {
    publicPropertyApi.teaser(token).then((t) => {
      setTeaser(t);
      if (t.state === 'OK' && t.needsPassword === false) unlock(null, ''); // no password: open the page straight away
    }).catch((err) => setError(errorText(err, 'This link is not valid.').join(' ')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (error) return <Centered><Paper sx={{ p: 3, textAlign: 'center' }}><Typography>{error}</Typography></Paper></Centered>;
  const opening = teaser?.state === 'OK' && teaser.needsPassword === false && !wrong;
  if (!teaser || (opening && !unlocked)) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;

  if (unlocked) {
    return (
      <PropertyView
        p={unlocked.property}
        askContact={false}
        notice={`Shared privately with ${unlocked.recipientName}. This link works until ${formatDate(unlocked.expiresAt)}. The agent can see when you open this page and which parts you look at.`}
        onEnquiry={(f) => publicPropertyApi.shareEnquiry(token, { pass: unlocked.pass, message: f.message })}
        onAsk={(body) => publicPropertyApi.shareAsk(token, { ...body, pass: unlocked.pass })}
        onEvent={(event) => publicPropertyApi.shareEvent(token, { event, pass: unlocked.pass }).catch(() => {})}
      />
    );
  }

  if (teaser.state === 'OK' && teaser.needsPassword === false && wrong) {
    return <Centered business={teaser.business}><Paper sx={{ p: 3, textAlign: 'center' }}><Typography>{wrong}</Typography></Paper></Centered>;
  }

  if (teaser.state !== 'OK') {
    return (
      <Centered business={teaser.business}>
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <LockOutlinedIcon color="disabled" sx={{ fontSize: 48 }} />
          <Typography variant="h6" gutterBottom>Link not available</Typography>
          <Typography color="text.secondary">{teaser.message}</Typography>
          {teaser.agent?.phone && (
            <Button sx={{ mt: 2 }} variant="outlined" startIcon={<WhatsAppIcon />} href={whatsappLink(teaser.agent.whatsapp || teaser.agent.phone, 'Hi, the property link you sent me is not working. Could you send a new one?')} target="_blank" rel="noreferrer">
              Ask for a new link
            </Button>
          )}
        </Paper>
      </Centered>
    );
  }

  return (
    <Centered business={teaser.business}>
      <Paper sx={{ overflow: 'hidden' }}>
        {teaser.coverThumbUrl && <Box component="img" src={teaser.coverThumbUrl} alt="" sx={{ width: '100%', height: 180, objectFit: 'cover', display: 'block', filter: 'blur(2px)' }} />}
        <Box component="form" onSubmit={unlock} sx={{ p: 3 }}>
          <Typography variant="h6">{teaser.recipientFirstName ? `Hi ${teaser.recipientFirstName},` : 'Hello,'}</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {teaser.business?.name || 'We'} shared <b>{teaser.title}</b> with you. Enter the password you received on WhatsApp to see the details.
          </Typography>
          <TextField fullWidth autoFocus label="Password" value={password} onChange={(e) => setPassword(e.target.value)}
            inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code' }} error={Boolean(wrong)} helperText={wrong || ' '} />
          <Button fullWidth type="submit" variant="contained" disabled={busy || !password.trim()} sx={{ mt: 1 }}>
            {busy ? <CircularProgress size={20} color="inherit" /> : 'Open'}
          </Button>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2 }}>
            This link is only for you and works until {formatDate(teaser.expiresAt)}.
          </Typography>
        </Box>
      </Paper>
    </Centered>
  );
};

const PublicProperty = ({ mode }) => {
  const { slug, token } = useParams();
  return mode === 'share' ? <SharedProperty key={token} token={token} /> : <OpenProperty key={slug} slug={slug} />;
};

export default PublicProperty;
