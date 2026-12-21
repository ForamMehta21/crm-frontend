// Schedule & timing tab: send time, working days, quiet hours, reminder / nudge / resume timings
import React from 'react';
import { Checkbox, FormControlLabel, FormGroup, Grid, TextField, Typography } from '@mui/material';
import { Card, NumberField, Toggle } from './common';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const TimingTab = ({ value, onChange }) => {
  const set = (k) => (v) => onChange({ ...value, [k]: v });
  const toggleDay = (d) => {
    const days = value.workingDays || [];
    set('workingDays')(days.includes(d) ? days.filter((x) => x !== d) : [...days, d].sort());
  };
  const time = (k, label, helperText) => (
    <TextField fullWidth size="small" type="time" label={label} value={value[k] || ''} onChange={(e) => set(k)(e.target.value)}
      InputLabelProps={{ shrink: true }} helperText={helperText} />
  );

  return (
    <>
      <Card title="Daily send" subtitle="All times are India time (IST).">
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>{time('sendTime', 'Send first messages at', 'Also the earliest time for resume messages')}</Grid>
          <Grid item xs={12} sm={4}>{time('quietStart', 'Quiet hours start', 'No message is started in quiet hours')}</Grid>
          <Grid item xs={12} sm={4}>{time('quietEnd', 'Quiet hours end')}</Grid>
        </Grid>
        <Typography variant="body2" sx={{ mt: 2 }}>Working days</Typography>
        <FormGroup row>
          {DAYS.map((d, i) => (
            <FormControlLabel key={d} control={<Checkbox size="small" checked={(value.workingDays || []).includes(i)} onChange={() => toggleDay(i)} />} label={d} />
          ))}
        </FormGroup>
      </Card>

      <Card title="No reply to the first message">
        <Toggle checked={value.reminderEnabled} onChange={set('reminderEnabled')} label="Send one reminder (paid marketing template)" />
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Reminder after (hours)" value={value.reminderAfterHours} onChange={set('reminderAfterHours')} disabled={!value.reminderEnabled} inputProps={{ min: 1, max: 72 }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Then mark 'No response' after (hours)" value={value.noResponseAfterHours} onChange={set('noResponseAfterHours')} inputProps={{ min: 1, max: 168 }}
              helperText="Also how long to wait for a reply to the resume message" />
          </Grid>
        </Grid>
      </Card>

      <Card title="Lead stops answering halfway">
        <Toggle checked={value.nudgeEnabled} onChange={set('nudgeEnabled')} label="Send one free nudge inside the 24-hour window" />
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Nudge after (hours of silence)" value={value.nudgeAfterHours} onChange={set('nudgeAfterHours')} disabled={!value.nudgeEnabled} inputProps={{ min: 0.5, max: 20, step: 0.5 }} />
          </Grid>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Re-ask a question this many times" value={value.maxRetriesPerQuestion} onChange={set('maxRetriesPerQuestion')} inputProps={{ min: 0, max: 3 }}
              helperText="When the reply can't be matched to an option" />
          </Grid>
        </Grid>
        <Toggle checked={value.resumeEnabled} onChange={set('resumeEnabled')} label="When the window closes, send the resume template once (utility, ≈ ₹0.12)" />
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
          Without a resume message, the conversation ends when the window closes and the lead goes to Admin review as "partial".
        </Typography>
      </Card>
    </>
  );
};

export default TimingTab;
