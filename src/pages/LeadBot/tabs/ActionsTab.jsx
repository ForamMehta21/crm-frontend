// Statuses & actions tab: score cut-offs, what happens to Important leads, what is written on the lead
import React from 'react';
import { Box, Chip, Grid, MenuItem, TextField, Typography } from '@mui/material';
import { Card, NumberField, Toggle, setIn } from './common';
import { QUAL_STATUS } from '../../../utils/leadBot';

const ActionsTab = ({ data, value, onChange }) => {
  const set = (k) => (v) => onChange({ ...value, [k]: v });
  const prop = value.property || {};
  const setProp = (k) => (v) => onChange({ ...value, property: { ...prop, [k]: v } });
  const imp = Number(value.importantThreshold) || 0;
  const rev = Number(value.reviewThreshold) || 0;

  return (
    <>
      <Card title="Score cut-offs">
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}><NumberField fullWidth label="Important from score" value={value.importantThreshold} onChange={set('importantThreshold')} inputProps={{ min: 1, max: 100 }} /></Grid>
          <Grid item xs={12} sm={4}><NumberField fullWidth label="Admin review from score" value={value.reviewThreshold} onChange={set('reviewThreshold')} inputProps={{ min: 0, max: 100 }} /></Grid>
        </Grid>
        <Box sx={{ display: 'flex', gap: 1, mt: 2, flexWrap: 'wrap' }}>
          <Chip color="error" label={`🔥 ${imp}–100: ${value.statusLabels?.IMPORTANT}`} />
          <Chip color="warning" label={`⚠️ ${rev}–${Math.max(rev, imp - 1)}: ${value.statusLabels?.ADMIN_REVIEW}`} />
          <Chip label={`❌ 0–${Math.max(0, rev - 1)}: ${value.statusLabels?.UNQUALIFIED}`} />
        </Box>
      </Card>

      <Card title="Important leads">
        <Grid container spacing={2}>
          <Grid item xs={12} sm={6}>
            <TextField fullWidth size="small" select label="Assign to" value={value.assignMode} onChange={(e) => set('assignMode')(e.target.value)}>
              <MenuItem value="current_or_round_robin">The lead's current agent; if none, next agent in turn</MenuItem>
              <MenuItem value="round_robin">Always the next agent in turn</MenuItem>
              <MenuItem value="agent">Always one person</MenuItem>
              <MenuItem value="none">Don't change the assignment</MenuItem>
            </TextField>
          </Grid>
          {value.assignMode === 'agent' && (
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" select label="Person" value={value.assignAgentId || ''} onChange={(e) => set('assignAgentId')(e.target.value)}>
                {data.agents.map((a) => <MenuItem key={a._id} value={a._id}>{a.name} ({a.role})</MenuItem>)}
              </TextField>
            </Grid>
          )}
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Schedule the call within (hours)" value={value.callWithinHours} onChange={set('callWithinHours')} inputProps={{ min: 0, max: 72 }}
              helperText="Sets the lead's next call date" />
          </Grid>
        </Grid>
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
          "Next agent in turn" = the agent who got the fewest Important leads from the bot in the last 30 days (admins if there are no agents).
        </Typography>
      </Card>

      <Card title="What is written on the lead">
        <Box><Toggle checked={value.updateLeadFields} onChange={set('updateLeadFields')} label="Fill lead fields from the answers (lead type, budget, area, timeline, purpose)" /></Box>
        <Box><Toggle checked={value.overwriteLeadFields} onChange={set('overwriteLeadFields')} disabled={!value.updateLeadFields} label="Overwrite fields that already have a value" /></Box>
        <Box><Toggle checked={value.addSummaryComment} onChange={set('addSummaryComment')} label="Add a comment with the result and the answers" /></Box>
        <Typography variant="caption" color="text.secondary">The lead's sales status (New, Follow-up…) is never changed by the bot.</Typography>
      </Card>

      <Card title="Sellers: property draft" subtitle="When a seller finishes the chat, their answers (type, BHK, area, price…) start a property in Properties.">
        <Box><Toggle checked={prop.createForSellers} onChange={setProp('createForSellers')} label="Create a draft property for sellers" /></Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center', my: 1, opacity: prop.createForSellers ? 1 : 0.5 }}>
          <Typography variant="body2" color="text.secondary">For these results:</Typography>
          {['IMPORTANT', 'ADMIN_REVIEW', 'UNQUALIFIED'].map((r) => {
            const on = (prop.results || []).includes(r);
            return (
              <Chip key={r} label={value.statusLabels?.[r] || r} color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'}
                disabled={!prop.createForSellers}
                onClick={() => setProp('results')(on ? prop.results.filter((x) => x !== r) : [...(prop.results || []), r])} />
            );
          })}
        </Box>
        <Box><Toggle checked={prop.sendOwnerLink} onChange={setProp('sendOwnerLink')} disabled={!prop.createForSellers} label="Send the owner a form link on WhatsApp to add photos and full details" /></Box>
        {prop.createForSellers && prop.sendOwnerLink && (
          <Grid container spacing={2} sx={{ mt: 0.5 }}>
            <Grid item xs={12} sm={3}>
              <NumberField fullWidth label="Link works for (days)" value={prop.linkDays} onChange={setProp('linkDays')} inputProps={{ min: 1, max: 60 }} />
            </Grid>
            <Grid item xs={12} sm={9}>
              <TextField fullWidth size="small" multiline minRows={2} label="Message with the link" value={prop.ownerLinkMessage || ''}
                onChange={(e) => setProp('ownerLinkMessage')(e.target.value)} inputProps={{ maxLength: 600 }}
                error={!String(prop.ownerLinkMessage || '').includes('{link}')}
                helperText={String(prop.ownerLinkMessage || '').includes('{link}') ? 'Sent right after the closing message. {link} is replaced with the form link.' : 'Must contain {link}'} />
            </Grid>
          </Grid>
        )}
        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
          Only an admin can publish a property. Choose which seller questions fill which property field in the Questions tab.
        </Typography>
      </Card>

      <Card title="Status names" subtitle="Shown on chips, notifications and lead comments.">
        <Grid container spacing={2}>
          {Object.keys(QUAL_STATUS).map((k) => (
            <Grid item xs={12} sm={3} key={k}>
              <TextField fullWidth size="small" label={k} value={value.statusLabels?.[k] || ''} onChange={(e) => onChange(setIn(value, ['statusLabels', k], e.target.value))} inputProps={{ maxLength: 30 }} />
            </Grid>
          ))}
        </Grid>
      </Card>
    </>
  );
};

export default ActionsTab;
