// One WhatsApp Lead Bot conversation: result, score breakdown, answers and the message transcript
import React, { useState } from 'react';
import { Alert, Box, Button, Chip, Divider, LinearProgress, Stack, Typography } from '@mui/material';
import { STATE_LABELS, errorText, formatDateTime, leadBotApi, statusMeta } from '../../utils/leadBot';

// Incoming replies the bot has not finished handling
const PROCESS_NOTE = { PENDING: 'waiting to be handled', PROCESSING: 'being handled', FAILED: 'the bot could not handle this reply' };

const Bubble = ({ m }) => {
  const out = m.direction === 'OUT';
  return (
    <Box sx={{ display: 'flex', justifyContent: out ? 'flex-end' : 'flex-start', mb: 1 }}>
      <Box
        sx={{
          maxWidth: '80%',
          px: 1.5,
          py: 1,
          borderRadius: 2,
          bgcolor: out ? 'success.light' : 'background.paper',
          color: out ? 'success.contrastText' : 'text.primary',
          border: out ? 'none' : 1,
          borderColor: 'divider',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
        }}
      >
        <Typography variant="body2">{m.text || <i>({m.kind.toLowerCase()})</i>}</Typography>
        <Typography variant="caption" sx={{ display: 'block', textAlign: 'right', opacity: 0.75 }}>
          {formatDateTime(m.createdAt)}
          {out && m.status ? ` · ${m.status.toLowerCase()}` : ''}
        </Typography>
        {m.failedReason && <Typography variant="caption" color="error.dark" sx={{ display: 'block' }}>{m.failedReason}</Typography>}
        {!out && PROCESS_NOTE[m.processStatus] && (
          <Typography variant="caption" color={m.processStatus === 'FAILED' ? 'error.dark' : 'warning.dark'} sx={{ display: 'block' }}>
            ⚠️ {PROCESS_NOTE[m.processStatus]}{m.processError ? `: ${m.processError}` : ''}
          </Typography>
        )}
      </Box>
    </Box>
  );
};

// onRefresh (admin screens only): reloads the conversation; shows the "Resume conversation" button
const ConversationView = ({ session, labels, onRefresh }) => {
  const [resuming, setResuming] = useState(false);
  const [resumeMsg, setResumeMsg] = useState(null);
  if (!session) return null;

  const resume = async () => {
    setResuming(true);
    setResumeMsg(null);
    try {
      const r = await leadBotApi.resume(session._id);
      setResumeMsg({ severity: 'success', text: r.message });
      await onRefresh();
    } catch (err) {
      setResumeMsg({ severity: 'error', text: errorText(err, 'Could not resume the conversation') });
    } finally {
      setResuming(false);
    }
  };
  const meta = session.result ? statusMeta(session.result, labels) : null;
  return (
    <Box>
      <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', gap: 1, mb: 2 }}>
        <Chip size="small" label={STATE_LABELS[session.state] || session.state} />
        {session.intent && <Chip size="small" variant="outlined" label={session.intent === 'SELLER' ? 'Seller' : 'Buyer'} />}
        {meta && <Chip size="small" color={meta.color} label={`${meta.emoji} ${meta.label}`} />}
        {session.score !== null && session.score !== undefined && <Chip size="small" color="primary" label={`Score ${session.score}/100`} />}
        {session.isTest && <Chip size="small" color="info" variant="outlined" label="Test" />}
        {session.isBroker && <Chip size="small" color="warning" variant="outlined" label="Possible broker" />}
        {session.reviewDecision && <Chip size="small" variant="outlined" label={`Reviewed: ${session.reviewDecision.toLowerCase()}`} />}
      </Stack>

      {onRefresh && session.needsAttention && (
        <Alert
          severity="warning"
          sx={{ mb: 2 }}
          action={<Button color="inherit" size="small" disabled={resuming} onClick={resume}>{resuming ? 'Resuming…' : 'Resume conversation'}</Button>}
        >
          The lead replied but the bot has not answered (the server was down, or a reply failed). The bot retries on its own every minute; press Resume to try now.
        </Alert>
      )}
      {resumeMsg && <Alert severity={resumeMsg.severity} sx={{ mb: 2 }} onClose={() => setResumeMsg(null)}>{resumeMsg.text}</Alert>}

      {session.aiSummary && <Alert severity="info" icon={false} sx={{ mb: 2, whiteSpace: 'pre-wrap' }}>{session.aiSummary}</Alert>}
      {session.resultReasons?.length > 0 && (
        <Alert severity="warning" sx={{ mb: 2 }}>{session.resultReasons.join(' · ')}</Alert>
      )}

      {session.scoreBreakdown?.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>Why this score</Typography>
          {session.scoreBreakdown.map((b) => (
            <Box key={b.key} sx={{ mb: 1 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography variant="body2">{b.label}{b.note ? <Typography component="span" variant="caption" color="text.secondary"> · {b.note}</Typography> : null}</Typography>
                <Typography variant="body2" fontWeight={600}>{b.points}/{b.max}</Typography>
              </Box>
              <LinearProgress variant="determinate" value={b.max ? (b.points / b.max) * 100 : 0} sx={{ height: 6, borderRadius: 3 }} />
            </Box>
          ))}
        </Box>
      )}

      {session.answerList?.length > 0 && (
        <Box sx={{ mb: 2 }}>
          <Typography variant="subtitle2" gutterBottom>Answers</Typography>
          {session.answerList.map((a) => (
            <Box key={a.id} sx={{ display: 'flex', gap: 2, py: 0.5, borderBottom: 1, borderColor: 'divider' }}>
              <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{a.question}</Typography>
              <Typography variant="body2" sx={{ flex: 1, fontWeight: 500 }}>{a.answer}</Typography>
            </Box>
          ))}
        </Box>
      )}

      {session.messages && (
        <>
          <Divider sx={{ my: 2 }}><Typography variant="caption">WhatsApp messages</Typography></Divider>
          <Box sx={{ bgcolor: 'action.hover', p: 1.5, borderRadius: 2, maxHeight: 420, overflowY: 'auto' }}>
            {session.messages.length === 0 && <Typography variant="body2" color="text.secondary">No messages.</Typography>}
            {session.messages.map((m) => <Bubble key={m._id} m={m} />)}
          </Box>
        </>
      )}
    </Box>
  );
};

export default ConversationView;
