// Activity & reports tab: today's and this month's numbers, cost estimate, AI usage, recent
// conversations (with transcript) and the settings change log
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Box, Button, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Paper,
  Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import { Card } from './common';
import ConversationView from '../../../components/LeadBot/ConversationView';
import { STATE_LABELS, formatDateTime, leadBotApi, statusMeta } from '../../../utils/leadBot';

const Stat = ({ label, value, color }) => (
  <Paper variant="outlined" sx={{ p: 1.5, textAlign: 'center' }}>
    <Typography variant="h5" color={color || 'text.primary'} fontWeight={600}>{value}</Typography>
    <Typography variant="caption" color="text.secondary">{label}</Typography>
  </Paper>
);

const Numbers = ({ title, s }) => (
  <Card title={title}>
    <Grid container spacing={1.5}>
      {[
        ['Started', s.started],
        ['Replied', s.replied],
        ['🔥 Important', s.important, 'error.main'],
        ['⚠️ Review', s.review, 'warning.main'],
        ['❌ Unqualified', s.unqualified],
        ['No response', s.noResponse],
        ['Running', s.running, 'info.main'],
        ['Failed to send', s.failed, s.failed ? 'error.main' : undefined],
      ].map(([l, v, c]) => <Grid item xs={6} sm={3} key={l}><Stat label={l} value={v} color={c} /></Grid>)}
    </Grid>
  </Card>
);

const ActivityTab = ({ data }) => {
  const navigate = useNavigate();
  const [stats, setStats] = useState(null);
  const [sessions, setSessions] = useState(null);
  const [audit, setAudit] = useState(null);
  const [filter, setFilter] = useState('real');
  const [open, setOpen] = useState(null);

  const loadSessions = useCallback(() => {
    setSessions(null);
    leadBotApi.sessions({ test: filter === 'all' ? undefined : String(filter === 'test'), limit: 100 }).then(setSessions).catch(() => setSessions([]));
  }, [filter]);

  useEffect(() => {
    leadBotApi.stats().then(setStats).catch(() => setStats(null));
    leadBotApi.audit().then(setAudit).catch(() => setAudit([]));
  }, []);
  useEffect(() => { loadSessions(); }, [loadSessions]);

  const openSession = async (id) => setOpen(await leadBotApi.session(id));
  const labels = data.actions.statusLabels;

  return (
    <>
      {!stats ? <CircularProgress /> : (
        <>
          <Numbers title="Today" s={stats.today} />
          <Numbers title="This month" s={stats.month} />
          <Card title="This month's cost and usage">
            <Grid container spacing={1.5}>
              <Grid item xs={6} md={3}><Stat label="Marketing templates sent" value={stats.templates.marketing} /></Grid>
              <Grid item xs={6} md={3}><Stat label="Utility templates sent" value={stats.templates.utility} /></Grid>
              <Grid item xs={6} md={3}><Stat label="Estimated WhatsApp cost (incl. GST)" value={`₹${stats.estimatedCost}`} /></Grid>
              <Grid item xs={6} md={3}><Stat label={`AI calls (limit ${stats.aiCallLimit})`} value={stats.aiCalls} /></Grid>
            </Grid>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1 }}>
              Estimate from the rates on the Messages tab; Meta's invoice is the final amount. {stats.pendingReview} lead(s) waiting for review.
            </Typography>
          </Card>
        </>
      )}

      <Card title="Conversations" action={(
        <Box sx={{ display: 'flex', gap: 1 }}>
          <TextField size="small" select value={filter} onChange={(e) => setFilter(e.target.value)}>
            <MenuItem value="real">Real leads</MenuItem>
            <MenuItem value="test">Test conversations</MenuItem>
            <MenuItem value="all">All</MenuItem>
          </TextField>
          <Button size="small" onClick={loadSessions}>Refresh</Button>
        </Box>
      )}>
        {!sessions ? <CircularProgress size={24} /> : (
          <Box sx={{ overflowX: 'auto' }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Started</TableCell>
                  <TableCell>Lead</TableCell>
                  <TableCell>Stage</TableCell>
                  <TableCell>Result</TableCell>
                  <TableCell align="right">Score</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sessions.map((s) => {
                  const meta = s.result ? statusMeta(s.result, labels) : null;
                  return (
                    <TableRow key={s._id} hover sx={{ cursor: 'pointer' }} onClick={() => openSession(s._id)}>
                      <TableCell>{formatDateTime(s.createdAt)}</TableCell>
                      <TableCell>{s.lead?.fullName || (s.isTest ? `Test ${s.phone}` : s.phone)}</TableCell>
                      <TableCell>{STATE_LABELS[s.state] || s.state}{s.intent ? ` · ${s.intent === 'SELLER' ? 'Seller' : 'Buyer'}` : ''}</TableCell>
                      <TableCell>{meta ? <Chip size="small" color={meta.color} label={`${meta.emoji} ${meta.label}`} /> : '—'}</TableCell>
                      <TableCell align="right">{s.score ?? '—'}</TableCell>
                    </TableRow>
                  );
                })}
                {sessions.length === 0 && <TableRow><TableCell colSpan={5}><Typography variant="body2" color="text.secondary">No conversations yet.</Typography></TableCell></TableRow>}
              </TableBody>
            </Table>
          </Box>
        )}
      </Card>

      <Card title="Settings changes">
        {!audit ? <CircularProgress size={24} /> : (
          <Table size="small">
            <TableHead><TableRow><TableCell>When</TableCell><TableCell>Who</TableCell><TableCell>What</TableCell></TableRow></TableHead>
            <TableBody>
              {audit.map((a) => (
                <TableRow key={a._id}>
                  <TableCell>{formatDateTime(a.createdAt)}</TableCell>
                  <TableCell>{a.changedBy || 'System'}</TableCell>
                  <TableCell>{a.section}</TableCell>
                </TableRow>
              ))}
              {audit.length === 0 && <TableRow><TableCell colSpan={3}><Typography variant="body2" color="text.secondary">No changes yet.</Typography></TableCell></TableRow>}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} maxWidth="md" fullWidth>
        <DialogTitle>{open?.lead?.fullName || open?.phone}</DialogTitle>
        <DialogContent dividers><ConversationView session={open} labels={labels} onRefresh={async () => setOpen(await leadBotApi.session(open._id))} /></DialogContent>
        <DialogActions>
          {open?.lead?._id && <Button onClick={() => navigate(`/leads/view/${open.lead._id}`)}>Open lead</Button>}
          <Button onClick={() => setOpen(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
};

export default ActivityTab;
