// Small building blocks shared by the Lead Bot settings tabs
import React from 'react';
import { Alert, Box, Button, CircularProgress, FormControlLabel, Paper, Switch, TextField, Typography } from '@mui/material';

// Save / Reset bar with the validation problems the server returned
export const SectionBar = ({ dirty, saving, onSave, onReset, onDiscard, errors, saved, note }) => (
  <Box sx={{ position: 'sticky', bottom: 0, zIndex: 2, bgcolor: 'background.default', pt: 2, pb: 1 }}>
    {errors?.length > 0 && (
      <Alert severity="error" sx={{ mb: 1 }}>
        <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{errors.map((e) => <li key={e}><Typography variant="body2">{e}</Typography></li>)}</Box>
      </Alert>
    )}
    {saved && !dirty && !errors?.length && <Alert severity="success" sx={{ mb: 1 }}>Saved. New conversations use these settings; running ones keep the settings they started with.</Alert>}
    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
      <Button variant="contained" onClick={onSave} disabled={!dirty || saving}>
        {saving ? <CircularProgress size={20} color="inherit" /> : 'Save'}
      </Button>
      {onDiscard && <Button onClick={onDiscard} disabled={!dirty || saving}>Discard changes</Button>}
      {onReset && (
        <Button color="warning" onClick={onReset} disabled={saving}>Reset to defaults</Button>
      )}
      {dirty && <Typography variant="caption" color="warning.main">Unsaved changes</Typography>}
      {note && <Typography variant="caption" color="text.secondary">{note}</Typography>}
    </Box>
  </Box>
);

export const Card = ({ title, subtitle, children, action }) => (
  <Paper variant="outlined" sx={{ p: { xs: 2, sm: 2.5 }, mb: 2 }}>
    {(title || action) && (
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: subtitle ? 0.5 : 2 }}>
        {title && <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>}
        {action}
      </Box>
    )}
    {subtitle && <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>{subtitle}</Typography>}
    {children}
  </Paper>
);

export const NumberField = ({ value, onChange, ...props }) => (
  <TextField
    type="number"
    size="small"
    value={value ?? ''}
    onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
    {...props}
  />
);

export const Toggle = ({ checked, onChange, label, disabled }) => (
  <FormControlLabel
    control={<Switch checked={Boolean(checked)} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />}
    label={label}
  />
);

// Immutable update of a nested value: setIn(obj, ['a', 0, 'b'], v)
export const setIn = (obj, path, value) => {
  if (path.length === 0) return value;
  const [k, ...rest] = path;
  const copy = Array.isArray(obj) ? [...obj] : { ...(obj || {}) };
  copy[k] = setIn(copy[k], rest, value);
  return copy;
};
