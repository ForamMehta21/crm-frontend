// General tab: on/off, name shown in messages, language, test mode, test numbers, health check
import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert, Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Switch,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { Card, SectionBar, Toggle } from './common';
import ConversationView from '../../../components/LeadBot/ConversationView';
import { STATE_LABELS, errorText, formatDateTime, leadBotApi, statusMeta } from '../../../utils/leadBot';

const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'hi', label: 'Hindi' },
  { code: 'gu', label: 'Gujarati' },
];

const toForm = (g) => ({ ...g, testNumbers: (g.testNumbers || []).join(', ') });

const GeneralTab = ({ data, merge, reload }) => {
  const [form, setForm] = useState(toForm(data.general));
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const [tests, setTests] = useState(null);
  const [open, setOpen] = useState(null);

  const loadTests = useCallback(() => {
    leadBotApi.sessions({ test: 'true', limit: 10 }).then(setTests).catch(() => setTests([]));
  }, []);
  useEffect(() => { loadTests(); }, [loadTests]);

  useEffect(() => setForm(toForm(data.general)), [data.general]);
  const dirty = JSON.stringify(form) !== JSON.stringify(toForm(data.general));
  const set = (k) => (v) => { setSaved(false); setForm((f) => ({ ...f, [k]: v })); };

  const save = async () => {
    setSaving(true);
    setErrors([]);
    try {
      merge(await leadBotApi.saveGeneral(form));
      setSaved(true);
    } catch (err) {
      setErrors(errorText(err));
    }
    setSaving(false);
  };

  const action = async (name, fn, describe) => {
    setBusy(name);
    setMessage(null);
    try {
      const r = await fn();
      setMessage(describe(r));
      if (name === 'test' || name === 'stop') loadTests();
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const toggleBot = (enabled) => action('toggle', () => leadBotApi.setEnabled(enabled), (r) => {
    merge(r);
    return { severity: 'success', text: enabled ? 'The Lead Bot is on.' : 'The Lead Bot is off. Running conversations stop at their next step.' };
  });

  const health = data.lastHealthCheck;

  return (
    <>
      <Card title="Bot status">
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
          <Switch checked={data.enabled} disabled={!data.canToggle || busy === 'toggle'} onChange={(e) => toggleBot(e.target.checked)} />
          <Typography>{data.enabled ? 'On: picks leads every working day at the send time' : 'Off'}</Typography>
          {!data.canToggle && <Typography variant="caption" color="text.secondary">Only the super admin can switch the bot on or off.</Typography>}
        </Box>
        {!data.business.whatsapp.configured && (
          <Alert severity="warning" sx={{ mt: 2 }}>WhatsApp is not set up for this business yet (Businesses page: phone number ID, business account ID and access token).</Alert>
        )}
        <Box sx={{ mt: 2, display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
          <Typography variant="body2" color="text.secondary">Last health check: {data.lastHealthCheckAt ? formatDateTime(data.lastHealthCheckAt) : 'never'}</Typography>
          {health && (
            <>
              <Chip size="small" color={health.whatsapp?.ok ? 'success' : 'error'} label={`WhatsApp ${health.whatsapp?.ok ? 'OK' : 'problem'}`} />
              {health.ai && <Chip size="small" color={health.ai.ok ? 'success' : 'error'} label={`AI ${health.ai.ok ? 'OK' : 'problem'}`} />}
            </>
          )}
          <Button size="small" disabled={busy === 'health'} onClick={() => action('health', leadBotApi.healthCheck, (r) => {
            reload();
            const problems = [!r.whatsapp.ok && `WhatsApp: ${r.whatsapp.error}`, r.ai && !r.ai.ok && `AI: ${r.ai.error}`].filter(Boolean);
            return problems.length
              ? { severity: 'error', text: problems.join(' · ') }
              : { severity: 'success', text: `All good${r.whatsapp.info?.quality_rating ? ` · WhatsApp quality ${r.whatsapp.info.quality_rating}` : ''}` };
          })}>
            {busy === 'health' ? <CircularProgress size={16} /> : 'Run check now'}
          </Button>
        </Box>
        {message && <Alert severity={message.severity} sx={{ mt: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
      </Card>

      <Card title="Messages">
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <TextField fullWidth size="small" label="Name shown in messages" value={form.businessDisplayName}
              onChange={(e) => set('businessDisplayName')(e.target.value)}
              helperText="Must match the business's WhatsApp display name. Used in the templates you submit to Meta." />
          </Grid>
          <Grid item xs={12} md={3}>
            <TextField fullWidth size="small" select label="Language" value={form.language} onChange={(e) => set('language')(e.target.value)}
              helperText="Each language needs its own approved templates">
              {LANGUAGES.map((l) => <MenuItem key={l.code} value={l.code}>{l.label}</MenuItem>)}
            </TextField>
          </Grid>
        </Grid>
      </Card>

      <Card title="Test mode" subtitle="While test mode is on, no real lead gets a message: only the test numbers below, when you send a test conversation.">
        <Toggle checked={form.testMode} onChange={set('testMode')} label={form.testMode ? 'Test mode on' : 'Test mode off (real leads get messages)'} />
        <TextField fullWidth size="small" sx={{ mt: 2 }} label="Test numbers" value={form.testNumbers}
          onChange={(e) => set('testNumbers')(e.target.value)}
          helperText="Staff phone numbers, comma-separated, e.g. 9876543210, 919812345678. To test the whole flow (score, assignment, notifications), also create a lead with your number." />
        <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" disabled={dirty || busy === 'test' || !data.general.testNumbers.length}
            onClick={() => action('test', leadBotApi.testConversation, (r) => ({
              severity: r.some((x) => x.error) ? 'warning' : 'success',
              text: r.map((x) => `${x.phone}: ${x.error || `intro sent${x.lead ? ` (linked to lead "${x.lead.fullName || x.phone}", which will be updated)` : ' (no lead has this number, so no lead is updated)'}. Reply on WhatsApp to go through the questions.`}`).join(' · '),
            }))}>
            {busy === 'test' ? <CircularProgress size={18} /> : 'Send test conversation'}
          </Button>
          <Button color="warning" disabled={busy === 'stop'} onClick={() => action('stop', leadBotApi.stopTests, (r) => ({ severity: 'info', text: `${r.stopped} test conversation(s) stopped.` }))}>
            Stop test conversations
          </Button>
          {dirty && <Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>Save first to test with these numbers.</Typography>}
        </Box>

        <Box sx={{ mt: 3, display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography variant="subtitle2">Test results</Typography>
          <Button size="small" onClick={loadTests}>Refresh</Button>
        </Box>
        <Typography variant="caption" color="text.secondary">When a test conversation ends, its score is shown here and sent to the test number on WhatsApp. Click a row for the full breakdown.</Typography>
        {!tests ? <Box sx={{ mt: 1 }}><CircularProgress size={20} /></Box> : (
          <Box sx={{ overflowX: 'auto', mt: 1 }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Started</TableCell>
                  <TableCell>Number</TableCell>
                  <TableCell>Stage</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell align="right">Score</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {tests.map((t) => {
                  const meta = t.result ? statusMeta(t.result, data.actions?.statusLabels) : null;
                  return (
                    <TableRow key={t._id} hover sx={{ cursor: 'pointer' }} onClick={async () => setOpen(await leadBotApi.session(t._id))}>
                      <TableCell>{formatDateTime(t.createdAt)}</TableCell>
                      <TableCell>{t.lead?.fullName ? `${t.lead.fullName} (${t.phone})` : t.phone}</TableCell>
                      <TableCell>{STATE_LABELS[t.state] || t.state}{t.intent ? ` · ${t.intent === 'SELLER' ? 'Seller' : 'Buyer'}` : ''}</TableCell>
                      <TableCell>{meta ? <Chip size="small" color={meta.color} label={`${meta.emoji} ${meta.label}`} /> : '—'}</TableCell>
                      <TableCell align="right">{t.score !== null && t.score !== undefined ? `${t.score}/100` : '—'}</TableCell>
                    </TableRow>
                  );
                })}
                {tests.length === 0 && <TableRow><TableCell colSpan={5}><Typography variant="body2" color="text.secondary">No test conversations yet.</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>

      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} maxWidth="md" fullWidth>
        <DialogTitle>Test: {open?.lead?.fullName || open?.phone}</DialogTitle>
        <DialogContent dividers><ConversationView session={open} labels={data.actions?.statusLabels} onRefresh={async () => setOpen(await leadBotApi.session(open._id))} /></DialogContent>
        <DialogActions><Button onClick={() => setOpen(null)}>Close</Button></DialogActions>
      </Dialog>

      <SectionBar dirty={dirty} saving={saving} onSave={save} onDiscard={() => setForm(toForm(data.general))} errors={errors} saved={saved} />
    </>
  );
};

export default GeneralTab;
