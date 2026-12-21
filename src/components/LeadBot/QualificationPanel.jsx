// "WhatsApp Qualification" panel on the lead page: the bot conversations with this lead
import React, { useEffect, useState } from 'react';
import { Accordion, AccordionDetails, AccordionSummary, Box, Chip, CircularProgress, Typography } from '@mui/material';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ConversationView from './ConversationView';
import { STATE_LABELS, formatDateTime, leadBotApi, statusMeta } from '../../utils/leadBot';

const QualificationPanel = ({ leadId }) => {
  const [sessions, setSessions] = useState(null);

  useEffect(() => {
    let alive = true;
    leadBotApi.leadSessions(leadId).then((s) => alive && setSessions(s)).catch(() => alive && setSessions([]));
    return () => { alive = false; };
  }, [leadId]);

  if (sessions === null) return <Box sx={{ py: 2 }}><CircularProgress size={20} /></Box>;
  if (sessions.length === 0) return null;

  return (
    <Box sx={{ mt: 4 }}>
      <Typography variant="h6" color="primary" gutterBottom>WhatsApp Qualification</Typography>
      {sessions.map((s, i) => {
        const meta = s.result ? statusMeta(s.result) : null;
        return (
          <Accordion key={s._id} defaultExpanded={i === 0} disableGutters variant="outlined">
            <AccordionSummary expandIcon={<ExpandMoreIcon />}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
                <Typography variant="body2" fontWeight={600}>{formatDateTime(s.createdAt)}</Typography>
                {meta ? <Chip size="small" color={meta.color} label={`${meta.emoji} ${meta.label}`} /> : <Chip size="small" label={STATE_LABELS[s.state] || s.state} />}
                {s.score !== null && s.score !== undefined && <Chip size="small" variant="outlined" label={`${s.score}/100`} />}
              </Box>
            </AccordionSummary>
            <AccordionDetails><ConversationView session={s} /></AccordionDetails>
          </Accordion>
        );
      })}
    </Box>
  );
};

export default QualificationPanel;
