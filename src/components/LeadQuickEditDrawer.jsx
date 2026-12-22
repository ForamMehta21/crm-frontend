import React, { useEffect, useState } from 'react';
import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Divider,
  Drawer,
  IconButton,
  MenuItem,
  Stack,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import PhoneIcon from '@mui/icons-material/Phone';
import dayjs from 'dayjs';
import { DateTimePicker } from '@mui/x-date-pickers/DateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { updateLead, addComment, fetchLeadStats } from '../store/slices/leadSlice';
import { fetchTodayFollowUps } from '../store/slices/notificationSlice';
import { LEAD_TYPES, LEAD_STATUSES } from '../constants/leads';
import { buildWaUrl } from '../utils/whatsapp';

const toForm = (lead) => ({
  fullName: lead?.fullName || '',
  phoneNumber: lead?.phoneNumber || '',
  email: lead?.email || '',
  leadType: lead?.leadType || '',
  leadStatus: lead?.leadStatus || 'New',
  nextCallDate: lead?.nextCallDate ? dayjs(lead.nextCallDate) : null,
  budget: lead?.budget ?? '',
  remarks: lead?.remarks || '',
});

// Quick "+1 day" style shortcuts for the next call
const QUICK_CALLS = [
  { label: 'Today 6 PM', get: () => dayjs().hour(18).minute(0).second(0) },
  { label: 'Tomorrow', get: () => dayjs().add(1, 'day').hour(11).minute(0).second(0) },
  { label: '+3 days', get: () => dayjs().add(3, 'day').hour(11).minute(0).second(0) },
  { label: 'Next week', get: () => dayjs().add(7, 'day').hour(11).minute(0).second(0) },
];

/**
 * Side panel to edit a lead's basic details without leaving the list.
 * Everything else (property details, assignment…) stays in the full form.
 */
const LeadQuickEditDrawer = ({ lead, open, onClose, onSaved }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const [form, setForm] = useState(toForm(lead));
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (open) {
      setForm(toForm(lead));
      setNote('');
      setError(null);
    }
  }, [open, lead]);

  if (!lead) return null;

  const set = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));
  const phoneValid = /\d{7,}/.test(form.phoneNumber.replace(/\D/g, ''));
  const emailValid = !form.email || /^\S+@\S+\.\S+$/.test(form.email);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    const patch = {
      fullName: form.fullName.trim() || null,
      phoneNumber: form.phoneNumber.trim(),
      email: form.email.trim() || null,
      leadType: form.leadType || null,
      leadStatus: form.leadStatus,
      nextCallDate: form.nextCallDate && form.nextCallDate.isValid() ? form.nextCallDate.toDate().toISOString() : null,
      budget: form.budget === '' ? null : Number(form.budget),
      remarks: form.remarks.trim() || null,
    };
    const result = await dispatch(updateLead({ id: lead._id, lead: patch }));
    if (updateLead.rejected.match(result)) {
      setSaving(false);
      setError(result.payload || 'Could not save lead');
      return;
    }
    if (note.trim()) {
      const c = await dispatch(addComment({ id: lead._id, text: note.trim() }));
      if (addComment.rejected.match(c)) {
        setSaving(false);
        setError(`Lead saved, but the note was not added: ${c.payload || 'error'}`);
        return;
      }
    }
    dispatch(fetchLeadStats());
    dispatch(fetchTodayFollowUps());
    setSaving(false);
    if (onSaved) onSaved(result.payload);
    onClose();
  };

  const onKeyDown = (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !saving && phoneValid && emailValid) handleSave();
  };

  return (
    <Drawer anchor="right" open={open} onClose={() => !saving && onClose()} PaperProps={{ sx: { width: { xs: '100%', sm: 420 } } }}>
      <Box onKeyDown={onKeyDown} sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', px: 2, py: 1.5, gap: 1 }}>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography variant="h6" noWrap>{lead.fullName || lead.phoneNumber}</Typography>
            <Typography variant="caption" color="text.secondary">Quick edit · Ctrl+Enter to save</Typography>
          </Box>
          {lead.phoneNumber && (
            <>
              <IconButton size="small" href={`tel:${lead.phoneNumber}`} aria-label="Call">
                <PhoneIcon fontSize="small" />
              </IconButton>
              <IconButton size="small" href={buildWaUrl(lead.phoneNumber)} target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" sx={{ color: 'var(--crm-whatsapp, #25D366)' }}>
                <WhatsAppIcon fontSize="small" />
              </IconButton>
            </>
          )}
          <IconButton onClick={onClose} disabled={saving} aria-label="Close"><CloseIcon /></IconButton>
        </Box>
        <Divider />

        <Stack spacing={2} sx={{ p: 2, flex: 1, overflowY: 'auto' }}>
          {error && <Alert severity="error" onClose={() => setError(null)}>{error}</Alert>}

          <Box>
            <Typography variant="caption" color="text.secondary">Status</Typography>
            <TextField select fullWidth size="small" value={form.leadStatus} onChange={set('leadStatus')}>
              {(LEAD_STATUSES.includes(form.leadStatus) ? LEAD_STATUSES : [form.leadStatus, ...LEAD_STATUSES]).map((s) => (
                <MenuItem key={s} value={s}>{s}</MenuItem>
              ))}
            </TextField>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary">Next call</Typography>
            <LocalizationProvider dateAdapter={AdapterDayjs}>
              <DateTimePicker
                value={form.nextCallDate}
                onChange={(v) => setForm((f) => ({ ...f, nextCallDate: v }))}
                format="DD/MM/YYYY hh:mm A"
                slotProps={{ textField: { size: 'small', fullWidth: true }, actionBar: { actions: ['clear', 'accept'] } }}
              />
            </LocalizationProvider>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
              {QUICK_CALLS.map((q) => (
                <Button key={q.label} size="small" variant="outlined" sx={{ textTransform: 'none', py: 0, minWidth: 0 }}
                  onClick={() => setForm((f) => ({ ...f, nextCallDate: q.get() }))}>
                  {q.label}
                </Button>
              ))}
            </Box>
          </Box>

          <Box>
            <Typography variant="caption" color="text.secondary">Lead type</Typography>
            <ToggleButtonGroup exclusive fullWidth size="small" value={form.leadType}
              onChange={(_, v) => v !== null && setForm((f) => ({ ...f, leadType: v }))}>
              {LEAD_TYPES.map((t) => <ToggleButton key={t} value={t} sx={{ textTransform: 'none' }}>{t}</ToggleButton>)}
            </ToggleButtonGroup>
          </Box>

          <TextField label="Full name" size="small" value={form.fullName} onChange={set('fullName')} />
          <TextField label="Phone" size="small" value={form.phoneNumber} onChange={set('phoneNumber')}
            error={!phoneValid} helperText={!phoneValid ? 'Enter a valid phone number' : ' '} />
          <TextField label="Email" size="small" value={form.email} onChange={set('email')}
            error={!emailValid} helperText={!emailValid ? 'Enter a valid email' : ' '} sx={{ mt: '0 !important' }} />
          <TextField label="Budget" size="small" type="number" value={form.budget} onChange={set('budget')} sx={{ mt: '0 !important' }} />
          <TextField label="Remarks" size="small" multiline minRows={2} value={form.remarks} onChange={set('remarks')} />
          <TextField label="Add a note (call summary)" size="small" multiline minRows={2} value={note}
            onChange={(e) => setNote(e.target.value)} placeholder="e.g. Called, wants 2BHK near station, call back Friday" />

          <Button size="small" startIcon={<OpenInNewIcon />} sx={{ alignSelf: 'flex-start', textTransform: 'none' }}
            onClick={() => navigate(`/leads/edit/${lead._id}`)}>
            Edit all details (property, area, assignment…)
          </Button>
        </Stack>

        <Divider />
        <Box sx={{ display: 'flex', gap: 1, p: 2 }}>
          <Button onClick={onClose} disabled={saving} sx={{ flex: 1 }}>Cancel</Button>
          <Button variant="contained" onClick={handleSave} disabled={saving || !phoneValid || !emailValid} sx={{ flex: 2 }}>
            {saving ? <CircularProgress size={20} color="inherit" /> : 'Save'}
          </Button>
        </Box>
      </Box>
    </Drawer>
  );
};

export default LeadQuickEditDrawer;
