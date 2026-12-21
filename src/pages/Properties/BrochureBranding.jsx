// Branding of the current business on the public property pages: logo, colour, contact, tagline and footer line
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Container, FormControlLabel, Grid, Paper, Switch, TextField, Typography } from '@mui/material';
import Layout from '../../components/Layout';
import { errorText, propertyApi } from '../../utils/properties';

const FIELDS = ['brandColor', 'brochurePhone', 'brochureEmail', 'brochureAddress', 'brochureFooter', 'brochureTagline', 'pageChatEnabled'];

const BrochureBranding = () => {
  const [data, setData] = useState(null);
  const [form, setForm] = useState({});
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const fileRef = useRef(null);

  const apply = (d) => {
    setData(d);
    setForm({ brandColor: d.brandColor || '', brochurePhone: d.phone || '', brochureEmail: d.email || '', brochureAddress: d.address || '', brochureFooter: d.footer || '', brochureTagline: d.tagline || '', pageChatEnabled: d.pageChatEnabled !== false });
  };

  useEffect(() => {
    propertyApi.branding().then(apply).catch((err) => setMessage({ severity: 'error', text: errorText(err).join(' ') }));
  }, []);

  const run = async (key, fn, ok) => {
    setBusy(key);
    setMessage(null);
    try {
      apply(await fn());
      if (ok) setMessage({ severity: 'success', text: ok });
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const color = /^#[0-9a-fA-F]{6}$/.test(form.brandColor) ? form.brandColor : data?.color || '#1F4E79';

  return (
    <Layout>
      <Container maxWidth="md" disableGutters>
        <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.875rem' } }}>Property page branding</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
          Your logo, colour and contact details on the property pages buyers open.
        </Typography>
        {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
        {!data ? <CircularProgress /> : (
          <Grid container spacing={3}>
            <Grid item xs={12} md={7}>
              <Paper variant="outlined" sx={{ p: 2.5 }}>
                <Typography variant="subtitle1" fontWeight={600} gutterBottom>Logo</Typography>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap', mb: 3 }}>
                  <Box sx={{ width: 160, height: 64, border: 1, borderColor: 'divider', borderRadius: 1, display: 'grid', placeItems: 'center', bgcolor: color, p: 1 }}>
                    {data.logoUrl ? <Box component="img" src={data.logoUrl} alt="Logo" sx={{ maxWidth: '100%', maxHeight: '100%' }} /> : <Typography variant="caption" color="#fff">No logo</Typography>}
                  </Box>
                  <input hidden type="file" accept="image/png,image/jpeg,image/webp" ref={fileRef}
                    onChange={(e) => { const f = e.target.files[0]; e.target.value = ''; if (f) run('logo', () => propertyApi.uploadLogo(f), 'Logo saved.'); }} />
                  <Button variant="outlined" disabled={busy === 'logo'} onClick={() => fileRef.current?.click()}>{busy === 'logo' ? <CircularProgress size={18} /> : data.hasLogo ? 'Replace logo' : 'Upload logo'}</Button>
                  {data.hasLogo && <Button color="error" disabled={Boolean(busy)} onClick={() => run('rm', propertyApi.removeLogo, 'Logo removed.')}>Remove</Button>}
                  <Typography variant="caption" color="text.secondary" sx={{ width: '100%' }}>PNG with a transparent background looks best on the coloured header.</Typography>
                </Box>

                <Grid container spacing={2}>
                  <Grid item xs={12} sm={6}>
                    <TextField fullWidth size="small" label="Brand colour" value={form.brandColor} onChange={set('brandColor')} placeholder="#1F4E79"
                      InputProps={{ startAdornment: <input type="color" value={color} onChange={(e) => setForm({ ...form, brandColor: e.target.value })} style={{ width: 28, height: 28, border: 0, padding: 0, marginRight: 8, background: 'none' }} aria-label="Pick colour" /> }} />
                  </Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Phone for buyers" value={form.brochurePhone} onChange={set('brochurePhone')} placeholder="+91 98765 43210" helperText="Also the WhatsApp / call button for buyers" /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Email" value={form.brochureEmail} onChange={set('brochureEmail')} /></Grid>
                  <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Office address" value={form.brochureAddress} onChange={set('brochureAddress')} /></Grid>
                  <Grid item xs={12}><TextField fullWidth size="small" label="Tagline" value={form.brochureTagline} onChange={set('brochureTagline')} placeholder="e.g. A Place of Trust" inputProps={{ maxLength: 60 }} /></Grid>
                  <Grid item xs={12}><TextField fullWidth size="small" label="Footer line" value={form.brochureFooter} onChange={set('brochureFooter')} placeholder="e.g. RERA reg. no. … · Prices subject to change" /></Grid>
                  <Grid item xs={12}>
                    <FormControlLabel control={<Switch checked={form.pageChatEnabled !== false} onChange={(e) => setForm({ ...form, pageChatEnabled: e.target.checked })} />}
                      label={'"Ask about this home": AI answers buyers\' questions on property pages'} />
                    <Typography variant="caption" color="text.secondary" display="block">
                      Uses the AI key in Lead Bot settings and at most 70% of its monthly AI limit. It only knows what the page shows. Without a key, buyers do not see it.
                    </Typography>
                  </Grid>
                </Grid>
                <Button sx={{ mt: 2 }} variant="contained" disabled={busy === 'save'} onClick={() => run('save', () => propertyApi.saveBranding(Object.fromEntries(FIELDS.map((k) => [k, form[k]]))), 'Saved. Property pages now use these details.')}>
                  {busy === 'save' ? <CircularProgress size={20} color="inherit" /> : 'Save'}
                </Button>
              </Paper>
            </Grid>
            <Grid item xs={12} md={5}>
              <Typography variant="subtitle2" color="text.secondary" gutterBottom>Preview</Typography>
              <Paper variant="outlined" sx={{ overflow: 'hidden' }}>
                <Box sx={{ bgcolor: color, color: '#fff', px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
                  {data.logoUrl && <Box component="img" src={data.logoUrl} alt="" sx={{ height: 28 }} />}
                  <Box>
                    <Typography fontWeight={700} lineHeight={1.2}>{data.name}</Typography>
                    {form.brochureTagline && <Typography variant="caption" sx={{ opacity: 0.85 }}>{form.brochureTagline}</Typography>}
                  </Box>
                </Box>
                <Box sx={{ height: 90, bgcolor: 'action.hover' }} />
                <Box sx={{ p: 2 }}>
                  <Typography fontWeight={700}>3 BHK Flat for Sale in Bopal</Typography>
                  <Typography fontWeight={700} sx={{ color }}>₹85 Lakh</Typography>
                </Box>
                <Box sx={{ px: 2, py: 1, borderTop: 1, borderColor: 'divider' }}>
                  <Typography variant="body2" fontWeight={600}>{form.brochurePhone || 'Phone'}</Typography>
                  <Typography variant="caption" color="text.secondary">{[form.brochureEmail, form.brochureAddress].filter(Boolean).join(' · ') || 'Email · address'}</Typography>
                </Box>
              </Paper>
            </Grid>
          </Grid>
        )}
      </Container>
    </Layout>
  );
};

export default BrochureBranding;
