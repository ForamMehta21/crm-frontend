// Share tab: the public property page (with its enquiry form) for a published property, and private shares (own link + password + expiry)
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle,
  FormControlLabel, Grid, IconButton, MenuItem, Paper, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { SHARE_STATE, errorText, formatDateTime, propertyApi, whatsappLink } from '../../utils/properties';

const EXPIRY = [
  [1 / 24, '1 hour'], [1, '1 day'], [3, '3 days'], [7, '7 days'], [14, '14 days'], [30, '30 days'],
];

// Shown in green: signs of a serious buyer
const STRONG_INTEREST = ['SAVED', 'QUESTION', 'WHATSAPP', 'CALL'];

const copyText = async (text, setMessage) => {
  try {
    await navigator.clipboard.writeText(text);
    setMessage({ severity: 'success', text: 'Copied.' });
  } catch {
    setMessage({ severity: 'info', text });
  }
};

const NewShareDialog = ({ property, open, onClose, onMade }) => {
  const blank = { recipientName: '', recipientPhone: '', requirePassword: false, password: '', days: 7, maxViews: '' };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e?.target ? (e.target.type === 'checkbox' ? e.target.checked : e.target.value) : e });

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      const made = await propertyApi.createShare(property._id, {
        ...form, maxViews: form.maxViews || undefined, password: (form.requirePassword && form.password) || undefined,
      });
      onMade(made);
      setForm(blank);
    } catch (err) {
      setError(errorText(err).join(' '));
    }
    setBusy(false);
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Share privately</DialogTitle>
      <DialogContent dividers>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          The person gets their own link. It opens straight to the property page, no login or password needed. You see when they open it and what they looked at (the page tells them this),
          and the link stops working at the expiry time or when you cancel it. Their enquiry comes into the CRM as a buyer lead.
        </Typography>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Name" value={form.recipientName} onChange={set('recipientName')} autoFocus /></Grid>
          <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Mobile" value={form.recipientPhone} onChange={set('recipientPhone')} inputProps={{ inputMode: 'tel' }} helperText="Used to send the link on WhatsApp" /></Grid>
          <Grid item xs={12} sm={6}>
            <TextField select fullWidth size="small" label="Link works for" value={form.days} onChange={set('days')}>
              {EXPIRY.map(([v, l]) => <MenuItem key={l} value={v}>{l}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size="small" label="Max opens (optional)" value={form.maxViews} onChange={(e) => set('maxViews')(e.target.value.replace(/\D/g, ''))} inputProps={{ inputMode: 'numeric' }} />
          </Grid>
          <Grid item xs={12}>
            <FormControlLabel
              control={<Checkbox checked={form.requirePassword} onChange={(e) => setForm({ ...form, requirePassword: e.target.checked })} />}
              label="Also ask for a password"
            />
            <Typography variant="caption" color="text.secondary" display="block" sx={{ ml: 4, mt: -0.5 }}>
              Only for sensitive listings. The buyer must type the password before they see anything.
            </Typography>
          </Grid>
          {form.requirePassword && (
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Password" value={form.password} onChange={set('password')} helperText="Leave empty for a random 6-digit password" />
            </Grid>
          )}
        </Grid>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy || !form.recipientName.trim()} onClick={submit}>{busy ? <CircularProgress size={18} color="inherit" /> : 'Create link'}</Button>
      </DialogActions>
    </Dialog>
  );
};

const MadeShareDialog = ({ made, onClose }) => {
  const [message, setMessage] = useState(null);
  if (!made) return null;
  const phone = made.share.recipientPhone;
  const hasPassword = Boolean(made.password);
  return (
    <Dialog open onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Link ready for {made.share.recipientName}</DialogTitle>
      <DialogContent dividers>
        {hasPassword
          ? <Alert severity="warning" sx={{ mb: 2 }}>Note the password now: it is not shown again. Send it as a separate message.</Alert>
          : <Alert severity="success" sx={{ mb: 2 }}>The link opens straight to the property, with no password.</Alert>}
        {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
        <Typography variant="caption" color="text.secondary">Link</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <Typography variant="body2" sx={{ wordBreak: 'break-all', flex: 1 }}>{made.share.url}</Typography>
          <IconButton onClick={() => copyText(made.share.url, setMessage)}><ContentCopyIcon fontSize="small" /></IconButton>
        </Box>
        {hasPassword && (
          <>
            <Typography variant="caption" color="text.secondary">Password</Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
              <Typography variant="h5" sx={{ fontFamily: 'monospace', letterSpacing: 3, flex: 1 }}>{made.password}</Typography>
              <IconButton onClick={() => copyText(made.password, setMessage)}><ContentCopyIcon fontSize="small" /></IconButton>
            </Box>
          </>
        )}
        <Typography variant="body2" color="text.secondary">Valid until {formatDateTime(made.share.expiresAt)}</Typography>
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        {phone && hasPassword && (
          <>
            <Button color="success" startIcon={<WhatsAppIcon />} href={whatsappLink(phone, made.linkMessage)} target="_blank" rel="noopener">1. Send link</Button>
            <Button color="success" startIcon={<WhatsAppIcon />} href={whatsappLink(phone, made.passwordMessage)} target="_blank" rel="noopener">2. Send password</Button>
          </>
        )}
        {phone && !hasPassword && (
          <Button color="success" startIcon={<WhatsAppIcon />} href={whatsappLink(phone, made.linkMessage)} target="_blank" rel="noopener">Send on WhatsApp</Button>
        )}
        <Button onClick={() => copyText(`${made.linkMessage}`, setMessage)}>Copy message</Button>
        <Button variant="contained" onClick={onClose}>Done</Button>
      </DialogActions>
    </Dialog>
  );
};

const SharePanel = ({ property, isAdmin }) => {
  const p = property;
  const [shares, setShares] = useState(null);
  const [open, setOpen] = useState(false);
  const [made, setMade] = useState(null);
  const [message, setMessage] = useState(null);
  const published = p.status === 'PUBLISHED';

  const load = useCallback(() => { propertyApi.shares(p._id).then(setShares).catch(() => setShares([])); }, [p._id]);
  useEffect(() => { load(); }, [load]);

  return (
    <Box>
      {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600}>Property page</Typography>
        <Typography variant="body2" color="text.secondary">
          A web page buyers open on their phone, with photos, details and an enquiry form. Every enquiry comes into the CRM as a buyer lead, assigned to this property's agent.
        </Typography>
        {!published && (
          <Alert severity="info" sx={{ my: 1.5 }}>
            {isAdmin ? 'Publish the property (button at the top) to get the public link and share it.' : 'An admin must publish the property before it can be shared. Use "Send for review" at the top.'}
          </Alert>
        )}
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mt: 1.5 }}>
          {published && p.publicUrl && (
            <>
              <Button variant="outlined" startIcon={<ContentCopyIcon />} onClick={() => copyText(p.publicUrl, setMessage)}>Copy link</Button>
              <Button color="success" startIcon={<WhatsAppIcon />} href={`https://wa.me/?text=${encodeURIComponent(`${p.title || p.suggestedTitle} · ${p.publicPriceText || p.priceText}\n${p.publicUrl}`)}`} target="_blank" rel="noopener">
                Share on WhatsApp
              </Button>
              <Button startIcon={<OpenInNewIcon />} href={p.publicUrl} target="_blank" rel="noopener">Open page</Button>
            </>
          )}
        </Box>
        {published && p.publicUrl && (
          <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
            Anyone with the public link can see the property (no password). Opened {p.viewCount} time{p.viewCount === 1 ? '' : 's'}.
            The owner's details and the exact address are never shown.
          </Typography>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
          <LockOutlinedIcon fontSize="small" color="action" />
          <Typography variant="subtitle1" fontWeight={600}>Private shares</Typography>
          <Box sx={{ flex: 1 }} />
          <Button variant="contained" disabled={!published} onClick={() => setOpen(true)}>Share privately</Button>
        </Box>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          One link per person, with an expiry. It opens without login or password (you can add a password if needed). You see when they open it and what they looked at, and can cancel it at any time.
        </Typography>
        {!shares ? <CircularProgress size={22} /> : shares.length === 0 ? (
          <Typography variant="body2" color="text.secondary">Not shared privately yet.</Typography>
        ) : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Shared with</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell>Opens</TableCell>
                  <TableCell>Last opened</TableCell>
                  <TableCell>Expires</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {shares.map((s) => {
                  const st = SHARE_STATE[s.state] || { label: s.state };
                  const live = ['NOT_OPENED', 'OPENED'].includes(s.state);
                  return (
                    <TableRow key={s._id}>
                      <TableCell>
                        <Typography variant="body2" sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          {s.recipientName}
                          {s.hasPassword && <Tooltip title="Needs a password"><LockOutlinedIcon sx={{ fontSize: 15, color: 'text.secondary' }} /></Tooltip>}
                        </Typography>
                        <Typography variant="caption" color="text.secondary">{s.recipientPhone || ''}</Typography>
                        {s.interest?.length > 0 && (
                          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.5, maxWidth: 420 }}>
                            {s.interest.map((x) => <Chip key={x.event} size="small" variant="outlined" color={STRONG_INTEREST.includes(x.event) ? 'success' : 'default'} label={x.visits > 1 ? `${x.label} × ${x.visits}` : x.label} />)}
                          </Box>
                        )}
                      </TableCell>
                      <TableCell><Chip size="small" color={st.color} label={st.label} /></TableCell>
                      <TableCell>{s.viewCount}{s.maxViews ? `/${s.maxViews}` : ''}</TableCell>
                      <TableCell>{s.lastViewedAt ? formatDateTime(s.lastViewedAt) : '—'}</TableCell>
                      <TableCell>{formatDateTime(s.expiresAt)}</TableCell>
                      <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                        {live && (
                          <>
                            <Tooltip title="Copy link"><IconButton size="small" onClick={() => copyText(s.url, setMessage)}><ContentCopyIcon fontSize="small" /></IconButton></Tooltip>
                            <Tooltip title="Cancel link">
                              <IconButton size="small" color="warning" onClick={async () => {
                                if (!window.confirm(`Cancel the link for ${s.recipientName}? It stops working immediately.`)) return;
                                try { await propertyApi.revokeShare(p._id, s._id); load(); } catch (err) { setMessage({ severity: 'error', text: errorText(err).join(' ') }); }
                              }}><LinkOffIcon fontSize="small" /></IconButton>
                            </Tooltip>
                          </>
                        )}
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </Box>
        )}
      </Paper>

      <NewShareDialog property={p} open={open} onClose={() => setOpen(false)} onMade={(m) => { setOpen(false); setMade(m); load(); }} />
      <MadeShareDialog made={made} onClose={() => setMade(null)} />
    </Box>
  );
};

export default SharePanel;
