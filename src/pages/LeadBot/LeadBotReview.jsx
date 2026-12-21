// Lead Review queue: leads the bot sent to an admin (mid score, partial answers, possible broker...).
// The admin decides: assign to a salesperson, keep nurturing, or mark unqualified.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Alert, Box, Button, Card, CardActions, CardContent, Chip, CircularProgress, Dialog, DialogActions, DialogContent,
  DialogTitle, MenuItem, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import Layout from '../../components/Layout';
import BusinessRequired from '../../components/BusinessRequired';
import ConversationView from '../../components/LeadBot/ConversationView';
import { isAdminLike, isSuperAdmin } from '../../utils/roles';
import { errorText, formatDateTime, leadBotApi } from '../../utils/leadBot';

const DECISION_LABEL = { ASSIGN: 'Assigned', NURTURE: 'Kept nurturing', UNQUALIFIED: 'Marked unqualified' };

const LeadBotReview = () => {
  const navigate = useNavigate();
  const { admin, activeTenantId } = useSelector((state) => state.auth);
  const [status, setStatus] = useState('pending');
  const [items, setItems] = useState(null);
  const [agents, setAgents] = useState([]);
  const [labels, setLabels] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState(null);
  const [assignFor, setAssignFor] = useState(null);
  const [agentId, setAgentId] = useState('');
  const [busy, setBusy] = useState('');

  // Super admin on "All businesses": reviews belong to one business, so ask which one
  const needsBusiness = isSuperAdmin(admin) && !activeTenantId;
  const requestId = useRef(0);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setItems(null);
    setError(null);
    try {
      const [list, settings] = await Promise.all([leadBotApi.review(status), leadBotApi.settings()]);
      if (id !== requestId.current) return; // an older, slower answer (e.g. after switching tabs)
      setItems(list);
      setAgents(settings.agents);
      setLabels(settings.actions.statusLabels);
    } catch (err) {
      if (id !== requestId.current) return;
      setError(errorText(err).join(' '));
      setItems([]);
    }
  }, [status]);
  useEffect(() => {
    if (!needsBusiness) load();
  }, [load, activeTenantId, needsBusiness]);

  const decide = async (item, decision, agent) => {
    setBusy(item._id);
    setError(null);
    try {
      await leadBotApi.decide(item._id, { decision, agentId: agent });
      setItems((list) => list.filter((x) => x._id !== item._id));
      setAssignFor(null);
    } catch (err) {
      setError(errorText(err).join(' '));
    }
    setBusy('');
  };

  if (!isAdminLike(admin)) return <Layout><Alert severity="error">Only admins can review leads.</Alert></Layout>;

  if (needsBusiness) {
    return (
      <Layout>
        <BusinessRequired title="Review leads for which business?" text="Lead Review shows the leads of one business at a time." />
      </Layout>
    );
  }

  return (
    <Layout>
      <Typography variant="h5" fontWeight={600} sx={{ mb: 1 }}>Lead Review</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Leads the WhatsApp bot could not decide on: a middle score, answers that stopped halfway or were not understood, or a possible broker.
      </Typography>
      <Tabs value={status} onChange={(_, v) => setStatus(v)} sx={{ mb: 2 }}>
        <Tab value="pending" label="Waiting for a decision" />
        <Tab value="done" label="Decided" />
      </Tabs>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {!items ? <CircularProgress /> : items.length === 0 ? (
        <Alert severity="success">{status === 'pending' ? 'Nothing to review. 🎉' : 'No decisions yet.'}</Alert>
      ) : (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr', xl: '1fr 1fr 1fr' } }}>
          {items.map((s) => (
            <Card key={s._id} variant="outlined">
              <CardContent>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 1, mb: 1 }}>
                  <Box>
                    <Typography fontWeight={600}>{s.lead?.fullName || s.phone}</Typography>
                    <Typography variant="caption" color="text.secondary">{s.lead?.phoneNumber} · {formatDateTime(s.completedAt)}</Typography>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography variant="h6" lineHeight={1}>{s.score ?? '—'}</Typography>
                    <Typography variant="caption" color="text.secondary">/100</Typography>
                  </Box>
                </Box>
                <Box sx={{ display: 'flex', gap: 0.5, flexWrap: 'wrap', mb: 1 }}>
                  {s.intent && <Chip size="small" label={s.intent === 'SELLER' ? 'Seller' : 'Buyer'} />}
                  {s.isPartial && <Chip size="small" color="warning" variant="outlined" label="Partial" />}
                  {s.isBroker && <Chip size="small" color="warning" variant="outlined" label="Possible broker" />}
                  {s.reviewDecision && <Chip size="small" color="success" label={DECISION_LABEL[s.reviewDecision]} />}
                </Box>
                {s.aiSummary && <Typography variant="body2" sx={{ whiteSpace: 'pre-wrap', mb: 1 }}>{s.aiSummary}</Typography>}
                {s.resultReasons?.length > 0 && <Typography variant="caption" color="warning.main">{s.resultReasons.join(' · ')}</Typography>}
              </CardContent>
              <CardActions sx={{ flexWrap: 'wrap', gap: 0.5 }}>
                <Button size="small" onClick={async () => setOpen(await leadBotApi.session(s._id))}>Answers & chat</Button>
                {s.lead?._id && <Button size="small" onClick={() => navigate(`/leads/view/${s.lead._id}`)}>Open lead</Button>}
                {!s.reviewDecision && (
                  <>
                    <Button size="small" variant="contained" disabled={busy === s._id} onClick={() => { setAssignFor(s); setAgentId(s.lead?.assignedTo || ''); }}>Assign</Button>
                    <Button size="small" disabled={busy === s._id} onClick={() => decide(s, 'NURTURE')}>Keep nurturing</Button>
                    <Button size="small" color="error" disabled={busy === s._id} onClick={() => decide(s, 'UNQUALIFIED')}>Unqualified</Button>
                  </>
                )}
              </CardActions>
            </Card>
          ))}
        </Box>
      )}

      <Dialog open={Boolean(assignFor)} onClose={() => setAssignFor(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Assign {assignFor?.lead?.fullName || 'lead'}</DialogTitle>
        <DialogContent>
          <TextField fullWidth select sx={{ mt: 1 }} label="Salesperson" value={agentId} onChange={(e) => setAgentId(e.target.value)}
            helperText="The lead becomes Important and a call is scheduled">
            {agents.map((a) => <MenuItem key={a._id} value={a._id}>{a.name} ({a.role})</MenuItem>)}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setAssignFor(null)}>Cancel</Button>
          <Button variant="contained" disabled={!agentId || busy === assignFor?._id} onClick={() => decide(assignFor, 'ASSIGN', agentId)}>Assign</Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(open)} onClose={() => setOpen(null)} maxWidth="md" fullWidth>
        <DialogTitle>{open?.lead?.fullName || open?.phone}</DialogTitle>
        <DialogContent dividers><ConversationView session={open} labels={labels} /></DialogContent>
        <DialogActions><Button onClick={() => setOpen(null)}>Close</Button></DialogActions>
      </Dialog>
    </Layout>
  );
};

export default LeadBotReview;
