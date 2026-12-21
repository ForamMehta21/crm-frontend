// Lead picking tab: how many leads a day and which ones
import React from 'react';
import { Alert, Box, Checkbox, FormControlLabel, FormGroup, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { Card, NumberField, Toggle } from './common';
import { LEAD_STATUSES } from '../../../constants/leads';

const PickingTab = ({ data, value, onChange }) => {
  const set = (k) => (v) => onChange({ ...value, [k]: v });
  const toggleStatus = (s) => {
    const list = value.includeStatuses || [];
    set('includeStatuses')(list.includes(s) ? list.filter((x) => x !== s) : [...list, s]);
  };

  return (
    <>
      <Alert severity="info" sx={{ mb: 2 }}>
        {data.eligibleLeads} lead{data.eligibleLeads === 1 ? '' : 's'} match the saved rules right now
        (before removing opted-out and invalid numbers).
      </Alert>
      <Card title="How many">
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>
            <NumberField fullWidth label="Leads per day" value={value.dailyLeadCount} onChange={set('dailyLeadCount')} inputProps={{ min: 1, max: 50 }}
              helperText="Each one costs one marketing message (≈ ₹0.86 + GST)" />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" select label="Which first" value={value.order} onChange={(e) => set('order')(e.target.value)}>
              <MenuItem value="random">Random</MenuItem>
              <MenuItem value="newest">Newest leads first</MenuItem>
              <MenuItem value="oldest">Oldest leads first</MenuItem>
            </TextField>
          </Grid>
        </Grid>
      </Card>

      <Card title="Lead statuses to include">
        <FormGroup row>
          {LEAD_STATUSES.map((s) => (
            <FormControlLabel key={s} control={<Checkbox size="small" checked={(value.includeStatuses || []).includes(s)} onChange={() => toggleStatus(s)} />} label={s} />
          ))}
        </FormGroup>
        <Toggle checked={value.includeNoStatus} onChange={set('includeNoStatus')} label="Also leads with no status" />
        <Box><Toggle checked={value.excludeAssigned} onChange={set('excludeAssigned')} label="Skip leads already assigned to someone" /></Box>
      </Card>

      <Card title="Asking again">
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Days before a lead can be picked again" value={value.cooldownDays} onChange={set('cooldownDays')} inputProps={{ min: 1, max: 365 }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Days before Unqualified leads are asked again" value={value.requalifyAfterDays} onChange={set('requalifyAfterDays')} inputProps={{ min: 1, max: 365 }} />
          </Grid>
        </Grid>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          Never picked: Important leads, opted-out numbers (STOP) and leads with a conversation still running.
        </Typography>
      </Card>
    </>
  );
};

export default PickingTab;
