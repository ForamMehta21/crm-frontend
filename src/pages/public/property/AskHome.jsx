// "Ask about this home": the business's AI answers from the details on this page; anything else goes to the agent
import React, { useState } from 'react';
import { Box, Button, CircularProgress, TextField, Typography } from '@mui/material';
import { errorText } from '../../../utils/properties';
import { LINE, MUTED, TEXT, cardSx } from './ui';

const suggestionsFor = (p) => (p.isNewScheme
  ? ['When is possession?', 'Which sizes are available?', 'What amenities are there?']
  : [p.listingType === 'RENT' ? 'How much is the deposit?' : 'Is it ready to move in?', 'Is parking included?', 'What is nearby?']);

const bubble = { px: 1.75, py: 1.1, borderRadius: '12px', fontSize: 15, lineHeight: 1.5, maxWidth: '85%', overflowWrap: 'anywhere', whiteSpace: 'pre-line' };

const AskHome = ({ p, color, onAsk, onAskAgent }) => {
  const [chat, setChat] = useState([]); // [{ question, answer, answered, agentTold, failed }]
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  const ask = async (raw) => {
    const question = raw.trim();
    if (question.length < 2 || busy) return;
    const history = chat.filter((c) => c.answer && !c.failed).slice(-3).map((c) => ({ question: c.question, answer: c.answer }));
    setText('');
    setBusy(true);
    setChat((c) => [...c, { question }]);
    let result;
    try {
      result = await onAsk({ question, history });
    } catch (err) {
      result = { answer: errorText(err).join(' '), answered: false, failed: true };
    }
    setChat((c) => [...c.slice(0, -1), { question, ...result }]);
    setBusy(false);
  };

  return (
    <Box sx={{ ...cardSx, p: { xs: 2, sm: 2.5 } }}>
      <Box aria-live="polite" sx={{ display: 'grid', gap: 1.25, mb: chat.length ? 2 : 0 }}>
        {chat.map((c, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <React.Fragment key={i}>
            <Box sx={{ ...bubble, justifySelf: 'end', bgcolor: color, color: '#fff' }}>{c.question}</Box>
            <Box sx={{ ...bubble, justifySelf: 'start', bgcolor: '#EEF1F3', color: TEXT }}>
              {c.answer || <CircularProgress size={16} aria-label="Looking for the answer" sx={{ color: MUTED, display: 'block', my: 0.4 }} />}
              {c.agentTold && <Box sx={{ mt: 0.75, fontSize: 13.5, color: MUTED }}>We have passed your question to the agent.</Box>}
              {c.answer && !c.answered && !c.agentTold && (
                <Button size="small" variant="outlined" onClick={() => onAskAgent(c.question)} sx={{ display: 'block', mt: 1, color: TEXT, borderColor: '#B7C0C8', bgcolor: '#fff' }}>Send this question to the agent</Button>
              )}
            </Box>
          </React.Fragment>
        ))}
      </Box>
      {!chat.length && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 2 }}>
          {suggestionsFor(p).map((s) => (
            <Button key={s} onClick={() => ask(s)} sx={{ color: TEXT, border: `1px solid ${LINE}`, borderRadius: 99, px: 1.75, fontWeight: 500 }}>{s}</Button>
          ))}
        </Box>
      )}
      <Box component="form" onSubmit={(e) => { e.preventDefault(); ask(text); }} sx={{ display: 'flex', gap: 1 }}>
        <TextField fullWidth size="small" value={text} onChange={(e) => setText(e.target.value)} placeholder="Type your question" inputProps={{ maxLength: 300, 'aria-label': 'Your question about this home' }} />
        <Button type="submit" variant="contained" disabled={busy || text.trim().length < 2} sx={{ bgcolor: color, px: 2.5, '&:hover': { bgcolor: color, filter: 'brightness(.9)' } }}>Ask</Button>
      </Box>
      <Typography sx={{ fontSize: 13, color: MUTED, mt: 1.25, lineHeight: 1.5 }}>
        An AI answers from the details on this page and can make mistakes, so check anything important with the agent. Our team can see the questions.
      </Typography>
    </Box>
  );
};

export default AskHome;
