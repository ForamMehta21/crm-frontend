// Owner tab: the owner (a lead), and the owner form link (create, copy, send on WhatsApp, cancel)
import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Alert, Box, Button, Chip, CircularProgress, Grid, InputAdornment, MenuItem, Paper, TextField, Typography,
} from '@mui/material';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import LinkOffIcon from '@mui/icons-material/LinkOff';
import { errorText, formatDateTime, propertyApi, whatsappLink } from '../../utils/properties';

const LINK_STATE = {
  OPEN: { label: 'Open', color: 'success' },
  SUBMITTED: { label: 'Closed (published)', color: 'default' },
  REVOKED: { label: 'Cancelled', color: 'default' },
  EXPIRED: { label: 'Expired', color: 'default' },
};

const OwnerPanel = ({ property, canEdit, onChange }) => {
  const navigate = useNavigate();
  const [owner, setOwner] = useState({ name: '', phone: '', email: '' });
  const [days, setDays] = useState(7);
  const [made, setMade] = useState(null);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const p = property;
  const linkAllowed = !['PUBLISHED', 'SOLD', 'RENTED', 'ARCHIVED'].includes(p.status);
  const ol = p.ownerLink;

  const run = async (key, fn) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      setMessage({ severity: 'success', text: 'Copied.' });
    } catch {
      setMessage({ severity: 'info', text });
    }
  };

  return (
    <Box>
      {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}

      <Paper variant="outlined" sx={{ p: 2, mb: 2 }}>
        <Typography variant="subtitle1" fontWeight={600} gutterBottom>Owner</Typography>
        {p.ownerLead ? (
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
            <Box>
              <Typography>{p.ownerLead.fullName || 'No name'}</Typography>
              <Typography variant="body2" color="text.secondary">{p.ownerLead.phoneNumber}{p.ownerLead.email ? ` · ${p.ownerLead.email}` : ''}</Typography>
            </Box>
            {p.ownerLead.qualificationScore !== undefined && p.ownerLead.qualificationScore !== null && (
              <Chip size="small" label={`Bot score ${p.ownerLead.qualificationScore}/100`} />
            )}
            <Box sx={{ flex: 1 }} />
            <Button size="small" onClick={() => navigate(`/leads/view/${p.ownerLead._id}`)}>Open lead</Button>
          </Box>
        ) : canEdit ? (
          <>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
              No owner linked. Enter the owner's number: an existing lead with this number is linked, otherwise a new seller lead is created.
            </Typography>
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Owner name" value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} /></Grid>
              <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Mobile" value={owner.phone} onChange={(e) => setOwner({ ...owner, phone: e.target.value })} inputProps={{ inputMode: 'tel' }} /></Grid>
              <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Email (optional)" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} /></Grid>
            </Grid>
            <Button sx={{ mt: 1.5 }} variant="outlined" disabled={!owner.phone || busy === 'owner'}
              onClick={() => run('owner', async () => onChange(await propertyApi.update(p._id, { owner })))}>
              {busy === 'owner' ? <CircularProgress size={18} /> : 'Link owner'}
            </Button>
          </>
        ) : (
          <Typography variant="body2" color="text.secondary">No owner linked.</Typography>
        )}
      </Paper>

      <Paper variant="outlined" sx={{ p: 2 }}>
        <Typography variant="subtitle1" fontWeight={600}>Owner form link</Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          A unique link where the owner fills in the property details and uploads photos on their phone. No login needed.
          When they submit, the property moves to "Needs review" and you are notified.
        </Typography>

        {ol && (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', mb: 2 }}>
            <Chip size="small" color={LINK_STATE[ol.status]?.color} label={LINK_STATE[ol.status]?.label || ol.status} />
            <Typography variant="body2" color="text.secondary">
              Made {formatDateTime(ol.createdAt)}{ol.sentVia === 'BOT' ? ' by the WhatsApp bot' : ''} · valid until {formatDateTime(ol.expiresAt)}
              {ol.openedAt ? ` · opened ${formatDateTime(ol.openedAt)}` : ' · not opened yet'}
              {ol.submittedAt ? ` · submitted ${formatDateTime(ol.submittedAt)}` : ''}
            </Typography>
          </Box>
        )}

        {made && (
          <Alert severity="success" sx={{ mb: 2 }}>
            <Typography variant="body2" sx={{ wordBreak: 'break-all', mb: 1 }}>{made.url}</Typography>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              <Button size="small" startIcon={<ContentCopyIcon />} onClick={() => copy(made.url)}>Copy link</Button>
              {made.ownerPhone && (
                <Button size="small" color="success" startIcon={<WhatsAppIcon />} href={whatsappLink(made.ownerPhone, made.whatsappText)} target="_blank" rel="noopener">
                  Send on WhatsApp
                </Button>
              )}
            </Box>
          </Alert>
        )}

        {canEdit && linkAllowed && (
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
            <TextField select size="small" label="Valid for" value={days} onChange={(e) => setDays(e.target.value)} sx={{ width: 130 }}
              InputProps={{ endAdornment: <InputAdornment position="end" /> }}>
              {[1, 3, 7, 14, 30].map((d) => <MenuItem key={d} value={d}>{d} day{d > 1 ? 's' : ''}</MenuItem>)}
            </TextField>
            <Button variant="contained" disabled={busy === 'link'}
              onClick={() => run('link', async () => {
                setMade(await propertyApi.ownerLink(p._id, { days }));
                onChange(await propertyApi.get(p._id));
              })}>
              {busy === 'link' ? <CircularProgress size={18} color="inherit" /> : ol?.status === 'OPEN' ? 'Make a new link' : 'Create link'}
            </Button>
            {ol?.status === 'OPEN' && (
              <Button color="warning" startIcon={<LinkOffIcon />} disabled={busy === 'revoke'}
                onClick={() => run('revoke', async () => { await propertyApi.revokeOwnerLink(p._id); setMade(null); onChange(await propertyApi.get(p._id)); })}>
                Cancel link
              </Button>
            )}
            {ol?.status === 'OPEN' && !made && (
              <Typography variant="caption" color="text.secondary">For safety the link is shown only when it is made. Make a new link to copy it again (the old one stops working).</Typography>
            )}
          </Box>
        )}
        {!linkAllowed && <Typography variant="body2" color="text.secondary">The owner form is closed once a property is published.</Typography>}
      </Paper>
    </Box>
  );
};

export default OwnerPanel;
