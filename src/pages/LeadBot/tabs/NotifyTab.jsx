// Notifications tab: who is told about Important and Admin-review leads, and how
import React from 'react';
import { Alert, Box, Grid, MenuItem, TextField } from '@mui/material';
import { Card, Toggle, setIn } from './common';

const Block = ({ title, k, value, onChange, whatsapp, hasAdminNumber }) => {
  const v = value[k] || {};
  const set = (field, x) => onChange(setIn(value, [k, field], x));
  return (
    <Card title={title}>
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}>
          <TextField fullWidth size="small" select label="Who is told" value={v.recipients || 'admins'} onChange={(e) => set('recipients', e.target.value)}>
            <MenuItem value="assigned">The assigned salesperson (admins if nobody is assigned)</MenuItem>
            <MenuItem value="admins">The business's admins</MenuItem>
            <MenuItem value="assigned_and_admins">Both</MenuItem>
          </TextField>
        </Grid>
      </Grid>
      <Box sx={{ mt: 1 }}>
        <Toggle checked={v.inApp !== false} onChange={(x) => set('inApp', x)} label="In the CRM (bell) — free" />
        <Toggle checked={v.email} onChange={(x) => set('email', x)} label="Email (business's Gmail settings)" />
        {whatsapp && <Toggle checked={v.whatsapp} onChange={(x) => set('whatsapp', x)} label="WhatsApp to the admin number (utility template, ≈ ₹0.12)" />}
      </Box>
      {whatsapp && v.whatsapp && !hasAdminNumber && (
        <Alert severity="warning" sx={{ mt: 1 }}>Add the admin WhatsApp number on the Businesses page and get the admin alert template approved.</Alert>
      )}
    </Card>
  );
};

const NotifyTab = ({ data, value, onChange }) => (
  <>
    <Block title="🔥 Important leads" k="important" value={value} onChange={onChange} />
    <Block title="⚠️ Leads that need review" k="review" value={value} onChange={onChange} whatsapp hasAdminNumber={data.business.whatsapp.hasAdminNumber} />
  </>
);

export default NotifyTab;
