// AI tab: provider (Gemini / Claude / none), model, API key (super admin), what the AI is used for
import React, { useEffect, useState } from 'react';
import { Alert, Autocomplete, Box, Button, CircularProgress, Grid, LinearProgress, Link, MenuItem, TextField, Typography } from '@mui/material';
import { Card, NumberField, Toggle } from './common';
import { errorText, leadBotApi } from '../../../utils/leadBot';

const MODELS = { gemini: 'gemini-3.6-flash', claude: 'claude-haiku-5-5' };

// Suggestions only: any other model name can be typed
const MODEL_CHOICES = {
  gemini: [
    { id: 'gemini-3.5-flash-lite', note: 'Best for a free key: more free requests per day' },
    { id: 'gemini-3.6-flash', note: 'Reads brochures better, few free requests per day' },
  ],
  claude: [
    { id: 'claude-haiku-5-5', note: 'Fast and low cost' },
    { id: 'claude-opus-5-5', note: 'Reads difficult brochures better, costs more' },
  ],
};
const KEY_LINKS = {
  gemini: { url: 'https://aistudio.google.com/apikey', label: 'Get a free Gemini key' },
  claude: { url: 'https://platform.claude.com/settings/keys', label: 'Get a Claude key (paid)' },
};

const AiTab = ({ data, value, onChange, merge }) => {
  const [provider, setProvider] = useState({ aiProvider: data.aiProvider, aiModel: data.aiModel, aiApiKey: '' });
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState(null);
  useEffect(() => setProvider({ aiProvider: data.aiProvider, aiModel: data.aiModel, aiApiKey: '' }), [data.aiProvider, data.aiModel]);
  const set = (k) => (v) => onChange({ ...value, [k]: v });
  const providerDirty = provider.aiProvider !== data.aiProvider || provider.aiModel !== data.aiModel || provider.aiApiKey;

  const saveProvider = async (body) => {
    setBusy('save');
    setMsg(null);
    try {
      merge(await leadBotApi.saveAiProvider(body));
      setProvider((p) => ({ ...p, aiApiKey: '' }));
      setMsg({ severity: 'success', text: 'Saved.' });
    } catch (err) {
      setMsg({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const test = async () => {
    setBusy('test');
    setMsg(null);
    try {
      const r = await leadBotApi.testAi({ aiProvider: provider.aiProvider, aiModel: provider.aiModel, aiApiKey: provider.aiApiKey || undefined });
      setMsg(r.ok ? { severity: 'success', text: 'The key works.' } : { severity: 'error', text: r.error });
    } catch (err) {
      setMsg({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const used = data.aiUsage?.calls || 0;
  const limit = Number(value.monthlyCallLimit) || 0;

  return (
    <>
      <Card
        title="Provider and key"
        subtitle="Used by the Lead Bot and by Add with AI / Update with AI in Properties. The bot sends only the question and the lead's typed words, never saved phone numbers or names. Properties sends the text and files you upload."
      >
        <Grid container spacing={2}>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" select label="Provider" value={provider.aiProvider}
              onChange={(e) => setProvider((p) => ({ ...p, aiProvider: e.target.value, aiModel: MODELS[e.target.value] || '' }))}>
              <MenuItem value="none">None (typed answers go to Admin review)</MenuItem>
              <MenuItem value="gemini">Google Gemini</MenuItem>
              <MenuItem value="claude">Anthropic Claude</MenuItem>
            </TextField>
          </Grid>
          <Grid item xs={12} sm={4}>
            <Autocomplete freeSolo size="small" options={(MODEL_CHOICES[provider.aiProvider] || []).map((m) => m.id)} filterOptions={(o) => o}
              inputValue={provider.aiModel || ''} value={provider.aiModel || ''} disabled={provider.aiProvider === 'none'}
              onInputChange={(e, v) => setProvider((p) => (p.aiModel === v || (!p.aiModel && !v) ? p : { ...p, aiModel: v }))}
              renderOption={(props, id) => (
                <Box component="li" {...props} key={id}>
                  <Box>
                    <Typography variant="body2">{id}</Typography>
                    <Typography variant="caption" color="text.secondary">{MODEL_CHOICES[provider.aiProvider].find((m) => m.id === id)?.note}</Typography>
                  </Box>
                </Box>
              )}
              renderInput={(params) => <TextField {...params} label="Model" helperText={provider.aiProvider === 'none' ? ' ' : 'Choose one or type a model name'} />} />
          </Grid>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" type="password" label="API key" autoComplete="new-password" value={provider.aiApiKey}
              disabled={!data.canEditKeys || provider.aiProvider === 'none'}
              onChange={(e) => setProvider((p) => ({ ...p, aiApiKey: e.target.value }))}
              helperText={data.hasAiApiKey ? 'Saved (hidden). Type a new key to replace it.' : data.canEditKeys ? 'Not set' : 'Only the super admin can enter keys'} />
          </Grid>
        </Grid>
        <Box sx={{ mt: 2, display: 'flex', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="contained" disabled={!providerDirty || busy === 'save'} onClick={() => saveProvider({ aiProvider: provider.aiProvider, aiModel: provider.aiModel, ...(provider.aiApiKey ? { aiApiKey: provider.aiApiKey } : {}) })}>
            {busy === 'save' ? <CircularProgress size={18} color="inherit" /> : 'Save provider'}
          </Button>
          <Button variant="outlined" disabled={provider.aiProvider === 'none' || busy === 'test' || (!data.hasAiApiKey && !provider.aiApiKey)} onClick={test}>
            {busy === 'test' ? <CircularProgress size={18} /> : 'Test key'}
          </Button>
          {data.canEditKeys && data.hasAiApiKey && (
            <Button color="error" disabled={Boolean(busy)} onClick={() => window.confirm('Remove the saved API key?') && saveProvider({ aiApiKey: null })}>Remove key</Button>
          )}
        </Box>
        {KEY_LINKS[provider.aiProvider] && (
          <Typography variant="body2" sx={{ mt: 2 }}>
            <Link href={KEY_LINKS[provider.aiProvider].url} target="_blank" rel="noopener noreferrer">{KEY_LINKS[provider.aiProvider].label}</Link>
          </Typography>
        )}
        {msg && <Alert severity={msg.severity} sx={{ mt: 2 }}>{msg.text}</Alert>}
        {provider.aiProvider === 'gemini' && (
          <Alert severity="info" sx={{ mt: 2 }}>
            A free key has a small daily limit, and Google may use what you send (lead replies, brochures) to improve its products. It is fine for trying things out.
            For daily work, switch on billing for the key&apos;s Google Cloud project.
          </Alert>
        )}
      </Card>

      <Card title="What the AI is used for">
        <Box><Toggle checked={value.readTypedAnswers} onChange={set('readTypedAnswers')} label="Read typed answers (match them to an option)" /></Box>
        <Box><Toggle checked={value.brokerCheck} onChange={set('brokerCheck')} label="Flag likely brokers or agents" /></Box>
        <Box><Toggle checked={value.summary} onChange={set('summary')} label="Write a 2-line summary for the salesperson" /></Box>
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Minimum confidence (0–1)" value={value.minConfidence} onChange={set('minConfidence')} inputProps={{ min: 0, max: 1, step: 0.05 }}
              helperText="Below this, the answer counts as not understood" />
          </Grid>
          <Grid item xs={12} sm={6}>
            <NumberField fullWidth label="Monthly AI call limit" value={value.monthlyCallLimit} onChange={set('monthlyCallLimit')} inputProps={{ min: 0 }}
              helperText="After the limit, the bot carries on without AI" />
          </Grid>
        </Grid>
        <Typography variant="body2" sx={{ mt: 2 }}>This month: {used} of {limit} calls</Typography>
        <LinearProgress variant="determinate" value={limit ? Math.min(100, (used / limit) * 100) : 0} sx={{ mt: 0.5, height: 6, borderRadius: 3 }} />
      </Card>
    </>
  );
};

export default AiTab;
