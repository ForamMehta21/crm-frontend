// Messages & templates tab: the 5 WhatsApp templates (names, approval status, submit to Meta), the
// free messages the bot sends inside the 24-hour window, and the rates used for the cost estimate
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Grid, Switch, Table, TableBody, TableCell, TableHead, TableRow, TextField, Tooltip, Typography,
} from '@mui/material';
import { Card, NumberField, setIn } from './common';
import { errorText, leadBotApi } from '../../../utils/leadBot';

const TEMPLATE_INFO = {
  intro: 'First message: Buy / Sell / Not interested (required)',
  reminder: 'One reminder after no reply',
  resume: 'When the lead stopped halfway and the window closed',
  consultantAssigned: 'Tells an Important lead who will call (optional)',
  adminAlert: "Review alert to the admin's WhatsApp (optional)",
};

const TEXTS = [
  ['askIntent', 'Asking again: buy or sell?'],
  ['invalidChoice', 'Reply not understood'],
  ['nudge', 'Nudge after silence'],
  ['closingImportant', 'Closing: Important'],
  ['closingReview', 'Closing: Admin review'],
  ['closingUnqualified', 'Closing: Unqualified'],
  ['notInterested', 'After "Not interested"'],
  ['optOut', 'After STOP'],
  ['resumeLater', 'After "Not now" on the resume message'],
];

const SAMPLE = { name: 'Rahul', agentName: 'Priya Shah', summary: '• Buying: Flat / Apartment · 3 BHK · ₹50 Lakh – 1 Cr · Satellite · Within 1 month' };
const STATUS_COLOR = { APPROVED: 'success', PENDING: 'warning', IN_APPEAL: 'warning', REJECTED: 'error', PAUSED: 'error', DISABLED: 'error' };

const Bubble = ({ text }) => (
  <Box sx={{ bgcolor: 'success.light', color: 'success.contrastText', p: 1.25, borderRadius: 2, whiteSpace: 'pre-wrap', fontSize: 14 }}>{text}</Box>
);

const MessagesTab = ({ data, value, onChange }) => {
  const [templates, setTemplates] = useState(null);
  const [metaError, setMetaError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [submitResult, setSubmitResult] = useState(null);
  const business = data.general.businessDisplayName;

  const loadTemplates = useCallback(async () => {
    setTemplates(null);
    try {
      const r = await leadBotApi.templates();
      setTemplates(r.data);
      setMetaError(r.metaError);
    } catch (err) {
      setMetaError(errorText(err).join(' '));
      setTemplates([]);
    }
  }, []);
  useEffect(() => { loadTemplates(); }, [loadTemplates, data.messages]);

  const submit = async (keys) => {
    setBusy(true);
    setSubmitResult(null);
    try {
      setSubmitResult(await leadBotApi.submitTemplates(keys));
      loadTemplates();
    } catch (err) {
      setSubmitResult([{ name: 'Meta', error: errorText(err).join(' ') }]);
    }
    setBusy(false);
  };

  const fill = (t) => String(t || '').replace(/\{(\w+)\}/g, (m, k) => ({ ...SAMPLE, business })[k] ?? m);
  const body = (t) => t.components.find((c) => c.type === 'BODY')?.text || '';
  const unsavedNames = JSON.stringify(value.templates) !== JSON.stringify(data.messages.templates);

  return (
    <>
      <Card
        title="WhatsApp templates"
        subtitle={`Templates are approved by Meta and are the only messages that can start a conversation. They use "${business}" (General tab) as the business name.`}
        action={<Button size="small" onClick={loadTemplates}>Refresh status</Button>}
      >
        {metaError && <Alert severity="warning" sx={{ mb: 2 }}>Could not read templates from Meta: {metaError}</Alert>}
        {unsavedNames && <Alert severity="info" sx={{ mb: 2 }}>Save this tab before submitting, so the new names are used.</Alert>}
        {!templates ? <CircularProgress size={24} /> : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Purpose</TableCell>
                <TableCell>Template name</TableCell>
                <TableCell>Language</TableCell>
                <TableCell>Category</TableCell>
                <TableCell>Status in Meta</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {templates.map((t) => (
                <TableRow key={t.key}>
                  <TableCell>
                    <Typography variant="body2">{TEMPLATE_INFO[t.key]}</Typography>
                    <Tooltip title={<Box sx={{ whiteSpace: 'pre-wrap' }}>{body(t)}</Box>}><Typography variant="caption" color="primary" sx={{ cursor: 'help' }}>See text</Typography></Tooltip>
                    {t.key === 'consultantAssigned' && (
                      <Box>
                        <Switch size="small" checked={Boolean(value.templates.consultantAssigned?.enabled)}
                          onChange={(e) => onChange(setIn(value, ['templates', 'consultantAssigned', 'enabled'], e.target.checked))} />
                        <Typography variant="caption">Use it (needs the admin WhatsApp number on the Businesses page)</Typography>
                      </Box>
                    )}
                  </TableCell>
                  <TableCell>
                    <TextField size="small" value={value.templates[t.key]?.name || ''} onChange={(e) => onChange(setIn(value, ['templates', t.key, 'name'], e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_')))} />
                  </TableCell>
                  <TableCell>
                    <TextField size="small" sx={{ width: 80 }} value={value.templates[t.key]?.language || ''} onChange={(e) => onChange(setIn(value, ['templates', t.key, 'language'], e.target.value))} />
                  </TableCell>
                  <TableCell>{t.meta?.category || t.category}</TableCell>
                  <TableCell>
                    {t.meta ? (
                      <Tooltip title={t.meta.rejectedReason && t.meta.rejectedReason !== 'NONE' ? `Reason: ${t.meta.rejectedReason}` : ''}>
                        <Chip size="small" color={STATUS_COLOR[t.meta.status] || 'default'} label={t.meta.status} />
                      </Tooltip>
                    ) : (
                      <Button size="small" variant="outlined" disabled={busy || unsavedNames} onClick={() => submit([t.key])}>Submit</Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
        <Box sx={{ mt: 2, display: 'flex', gap: 1, alignItems: 'center' }}>
          <Button variant="contained" disabled={busy || unsavedNames || !templates} onClick={() => submit()}>
            {busy ? <CircularProgress size={18} color="inherit" /> : 'Submit all missing templates to Meta'}
          </Button>
          <Typography variant="caption" color="text.secondary">Approval usually takes minutes, at most 24 hours. A rejected template must be resubmitted under a new name.</Typography>
        </Box>
        {submitResult && (
          <Alert severity={submitResult.some((r) => r.error) ? 'warning' : 'success'} sx={{ mt: 2 }}>
            {submitResult.map((r) => <div key={r.name}>{r.name}: {r.error || r.skipped || `submitted (${r.status || 'PENDING'})`}</div>)}
          </Alert>
        )}
      </Card>

      <Card title="Free messages" subtitle="Sent inside the free 24-hour window. Placeholders: {name} {business} {agentName} {summary}.">
        <Grid container spacing={2}>
          {TEXTS.map(([k, label]) => (
            <React.Fragment key={k}>
              <Grid item xs={12} md={7}>
                <TextField fullWidth size="small" multiline minRows={2} label={label} value={value.texts?.[k] || ''} onChange={(e) => onChange(setIn(value, ['texts', k], e.target.value))} />
              </Grid>
              <Grid item xs={12} md={5}><Bubble text={fill(value.texts?.[k])} /></Grid>
            </React.Fragment>
          ))}
        </Grid>
      </Card>

      <Card title="Rates for the cost estimate" subtitle="₹ per delivered template, before GST. Check Meta's current India rate card.">
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}><NumberField fullWidth label="Marketing (intro, reminder) ₹" value={value.rates?.marketing} onChange={(v) => onChange(setIn(value, ['rates', 'marketing'], v))} inputProps={{ step: 0.0001 }} /></Grid>
          <Grid item xs={12} sm={4}><NumberField fullWidth label="Utility (resume, consultant) ₹" value={value.rates?.utility} onChange={(v) => onChange(setIn(value, ['rates', 'utility'], v))} inputProps={{ step: 0.001 }} /></Grid>
          <Grid item xs={12} sm={4}><NumberField fullWidth label="GST %" value={value.rates?.gstPercent} onChange={(v) => onChange(setIn(value, ['rates', 'gstPercent'], v))} /></Grid>
        </Grid>
      </Card>
    </>
  );
};

export default MessagesTab;
