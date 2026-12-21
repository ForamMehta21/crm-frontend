import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { Alert, Box, Button, CircularProgress, MenuItem, Paper, TextField, Typography } from '@mui/material';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { fetchTenants } from '../store/slices/tenantSlice';
import switchBusiness from '../utils/switchBusiness';

/**
 * Shown to the super admin on screens that work on one business (e.g. the Lead Bot)
 * while "All businesses" is selected: pick the business right here.
 */
const BusinessRequired = ({ title = 'Choose a business', text = 'This screen works on one business at a time.' }) => {
  const dispatch = useDispatch();
  const { items, loaded, loading, error } = useSelector((state) => state.tenants);
  const [choice, setChoice] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loaded && !loading) dispatch(fetchTenants());
  }, [dispatch, loaded, loading]);

  const open = () => {
    if (!choice) return;
    setBusy(true);
    switchBusiness(choice);
  };

  return (
    <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 4 }, maxWidth: 520, mx: 'auto', mt: 4, textAlign: 'center' }}>
      <StorefrontOutlinedIcon sx={{ fontSize: 40, color: 'text.secondary', mb: 1 }} />
      <Typography variant="h6" gutterBottom>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {text} Pick one below, or use the business switcher at the top.
      </Typography>

      {error && (
        <Alert
          severity="warning"
          sx={{ mb: 2, textAlign: 'left' }}
          action={<Button color="inherit" size="small" onClick={() => dispatch(fetchTenants())}>Retry</Button>}
        >
          {error}
        </Alert>
      )}

      {!loaded && !error ? (
        <CircularProgress size={28} />
      ) : (
        <Box sx={{ display: 'flex', gap: 1.5, flexDirection: { xs: 'column', sm: 'row' } }}>
          <TextField
            select
            size="small"
            label="Business"
            value={choice}
            onChange={(e) => setChoice(e.target.value)}
            sx={{ flex: 1, textAlign: 'left' }}
          >
            {items.map((t) => (
              <MenuItem key={t._id} value={t._id}>
                {t.name}
                {!t.isActive && ' (disabled)'}
              </MenuItem>
            ))}
          </TextField>
          <Button variant="contained" disabled={!choice || busy} onClick={open}>
            {busy ? 'Opening…' : 'Open'}
          </Button>
        </Box>
      )}
    </Paper>
  );
};

export default BusinessRequired;
