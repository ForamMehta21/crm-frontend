import React, { useState } from 'react';
import { useDispatch } from 'react-redux';
import {
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogTitle,
  MenuItem,
  Select,
  Snackbar,
  Alert,
  Typography,
  Tooltip,
} from '@mui/material';
import EditOutlinedIcon from '@mui/icons-material/EditOutlined';
import dayjs from 'dayjs';
import { StaticDateTimePicker } from '@mui/x-date-pickers/StaticDateTimePicker';
import { LocalizationProvider } from '@mui/x-date-pickers/LocalizationProvider';
import { AdapterDayjs } from '@mui/x-date-pickers/AdapterDayjs';
import { updateLead, fetchLeadStats } from '../store/slices/leadSlice';
import { fetchTodayFollowUps } from '../store/slices/notificationSlice';
import { LEAD_STATUSES } from '../constants/leads';
import { formatCallTime } from './Notifications/notificationUtils';

// Clicks inside these editors (including their portalled menus/dialogs, which still
// bubble through the React tree) must not trigger the row's "open lead" click.
const stop = (e) => e.stopPropagation();

const istDay = (d) => new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

/** dd/mm/yyyy in IST */
export const formatDMY = (d) => {
  if (!d || isNaN(new Date(d))) return '';
  return new Date(d).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' });
};

const useQuickSave = (leadId, onSaved) => {
  const dispatch = useDispatch();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  const save = async (patch) => {
    setSaving(true);
    setError(null);
    const result = await dispatch(updateLead({ id: leadId, lead: patch }));
    setSaving(false);
    if (updateLead.rejected.match(result)) {
      setError(result.payload || 'Could not update lead');
      return false;
    }
    if (onSaved) onSaved(result.payload);
    // Status counts and the follow-up list (an update ticks the follow-up) depend on this lead
    dispatch(fetchLeadStats());
    dispatch(fetchTodayFollowUps());
    return true;
  };

  const errorSnackbar = (
    <Snackbar
      open={Boolean(error)}
      autoHideDuration={5000}
      onClose={() => setError(null)}
      anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
    >
      <Alert severity="error" onClose={() => setError(null)} variant="filled">
        {error}
      </Alert>
    </Snackbar>
  );

  return { save, saving, errorSnackbar };
};

/** Inline dropdown that changes a lead's status straight from a list. */
export const LeadStatusQuickEdit = ({ lead }) => {
  const { save, saving, errorSnackbar } = useQuickSave(lead._id);
  const value = lead.leadStatus || '';
  const options = value && !LEAD_STATUSES.includes(value) ? [value, ...LEAD_STATUSES] : LEAD_STATUSES;

  return (
    <Box onClick={stop} onKeyDown={stop} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Select
        size="small"
        value={value}
        displayEmpty
        disabled={saving}
        onChange={(e) => {
          if (e.target.value !== value) save({ leadStatus: e.target.value });
        }}
        inputProps={{ 'aria-label': `Status of ${lead.fullName || lead.phoneNumber}` }}
        renderValue={(v) => v || 'N/A'}
        MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}
        sx={{
          fontSize: '0.75rem',
          minWidth: 130,
          '& .MuiSelect-select': { py: 0.5, pl: 1.25 },
        }}
      >
        {options.map((s) => (
          <MenuItem key={s} value={s} sx={{ fontSize: '0.85rem' }}>
            {s}
          </MenuItem>
        ))}
      </Select>
      {saving && <CircularProgress size={14} />}
      {errorSnackbar}
    </Box>
  );
};

/** Clickable call time that opens a date-time picker and saves the new next-call date. */
export const CallTimeQuickEdit = ({ lead, emptyLabel = 'Set time', onSaved, dateFormat }) => {
  const { save, saving, errorSnackbar } = useQuickSave(lead._id, onSaved);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(null);

  const current = lead.nextCallDate;
  const isToday = current && istDay(current) === istDay(new Date());
  const isOverdue = current && !isToday && istDay(current) < istDay(new Date());
  const dmy = dateFormat === 'dmy';
  const label = !current
    ? emptyLabel
    : dmy
      ? [formatDMY(current), formatCallTime(current)].filter((t) => t !== 'Any time').join(' ')
      : isToday
      ? formatCallTime(current)
      : `${new Date(current).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short' })}, ${formatCallTime(current)}`;

  const openPicker = () => {
    setDraft(current ? dayjs(current) : dayjs().add(1, 'hour').minute(0).second(0));
    setOpen(true);
  };

  const commit = async (value) => {
    const ok = await save({ nextCallDate: value ? value.toDate().toISOString() : null });
    if (ok) setOpen(false);
  };

  return (
    <Box onClick={stop} onKeyDown={stop} sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5 }}>
      <Tooltip title={current ? `${new Date(current).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} · click to change` : 'Set next call time'}>
        <Button
          size="small"
          variant="text"
          color={!current ? 'inherit' : dmy && isOverdue ? 'error' : dmy && isToday ? 'success' : 'info'}
          onClick={openPicker}
          disabled={saving}
          endIcon={saving ? <CircularProgress size={12} /> : <EditOutlinedIcon sx={{ fontSize: '0.9rem !important' }} />}
          aria-label={`Change call time for ${lead.fullName || lead.phoneNumber}`}
          sx={{ fontWeight: 600, textTransform: 'none', px: 1, minWidth: 0, whiteSpace: 'nowrap' }}
          className="tabular-nums"
        >
          {label}
        </Button>
      </Tooltip>

      <Dialog open={open} onClose={() => !saving && setOpen(false)} maxWidth="xs">
        <DialogTitle sx={{ pb: 0 }}>
          Next call
          <Typography variant="body2" color="text.secondary">
            {lead.fullName || lead.phoneNumber}
          </Typography>
        </DialogTitle>
        <LocalizationProvider dateAdapter={AdapterDayjs}>
          <StaticDateTimePicker
            displayStaticWrapperAs="mobile"
            value={draft}
            onChange={setDraft}
            slotProps={{ actionBar: { actions: [] } }}
          />
        </LocalizationProvider>
        <DialogActions>
          {current && (
            <Button color="error" onClick={() => commit(null)} disabled={saving} sx={{ mr: 'auto' }}>
              Clear
            </Button>
          )}
          <Button onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
          <Button variant="contained" onClick={() => commit(draft)} disabled={saving || !draft || !draft.isValid()}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </Dialog>
      {errorSnackbar}
    </Box>
  );
};
