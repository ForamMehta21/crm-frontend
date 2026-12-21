// Scoring tab: points per answer for buyers and sellers (must add up to 100), override rules and a
// "Try it" panel that scores sample answers with the settings on screen (saved or not)
import React, { useMemo, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Checkbox, Chip, CircularProgress, FormControlLabel, Grid, IconButton,
  LinearProgress, MenuItem, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Card, NumberField, Toggle, setIn } from './common';
import { errorText, leadBotApi, statusMeta } from '../../../utils/leadBot';

const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const factorMax = (f) => {
  switch (f.type) {
    case 'option': return Math.max(0, ...Object.values(f.points || {}).map(num));
    case 'clarity': return Math.max(num(f.full), num(f.partial));
    case 'engagement': return Math.max(num(f.full), num(f.most));
    case 'priceRealism': return Math.max(num(f.inRange), num(f.upTo25Above), num(f.over25Above), num(f.noGuide));
    default: return 0;
  }
};

// Options of a question in the saved flow, with budget ranges / areas filled in
const useOptions = (data) => useMemo(() => {
  const flow = data.flow;
  const areaOpts = [
    ...(flow.locations?.areaIds?.length ? flow.locations.areaIds.map((id) => (data.areas || []).find((a) => a._id === id)).filter(Boolean) : (data.areas || []).slice(0, 9))
      .map((a) => ({ id: `AR_${a._id}`, label: a.name })),
    { id: 'OTHER', label: flow.locations?.otherLabel || 'Other area' },
  ];
  return (intent, qid) => {
    const q = (flow[intent] || []).find((x) => x.id === qid);
    if (!q) return [];
    if (q.optionsFrom === 'budgetRanges') return flow.budgetRanges || [];
    if (q.optionsFrom === 'locations') return areaOpts;
    return q.options || [];
  };
}, [data]);

const FactorCard = ({ f, intent, questions, optionsOf, onChange, onDelete }) => {
  const set = (k, v) => onChange({ ...f, [k]: v });
  const qSelect = (k, label) => (
    <TextField fullWidth size="small" select label={label} value={f[k] || ''} onChange={(e) => set(k, e.target.value)}>
      {questions.map((q) => <MenuItem key={q.id} value={q.id}>{q.id}: {q.text}</MenuItem>)}
    </TextField>
  );
  const pts = (k, label) => <NumberField fullWidth label={label} value={f[k]} onChange={(v) => set(k, v)} inputProps={{ min: 0, max: 100 }} />;

  return (
    <Card
      title={<Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>{f.label || f.key}<Chip size="small" label={`max ${factorMax(f)}`} /></Box>}
      action={<IconButton size="small" onClick={onDelete} aria-label="Remove factor"><DeleteOutlineIcon fontSize="small" /></IconButton>}
    >
      <Grid container spacing={2}>
        <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Name" value={f.label || ''} onChange={(e) => set('label', e.target.value)} /></Grid>
        {f.type === 'option' && (
          <>
            <Grid item xs={12} sm={6}>{qSelect('question', 'Question')}</Grid>
            {optionsOf(intent, f.question).map((o) => (
              <Grid item xs={6} sm={3} key={o.id}>
                <NumberField fullWidth label={o.label} value={(f.points || {})[o.id] ?? 0} onChange={(v) => set('points', { ...(f.points || {}), [o.id]: v })} inputProps={{ min: 0, max: 100 }} />
              </Grid>
            ))}
          </>
        )}
        {f.type === 'clarity' && (
          <>
            <Grid item xs={12} sm={6}>
              <Autocomplete multiple size="small" options={questions.map((q) => q.id)} value={f.questions || []} onChange={(_, v) => set('questions', v)}
                renderInput={(p) => <TextField {...p} label="Questions" helperText="Specific = answered and not 'Other'" />} />
            </Grid>
            <Grid item xs={6} sm={3}>{pts('full', 'All specific')}</Grid>
            <Grid item xs={6} sm={3}>{pts('partial', 'Partly / Other')}</Grid>
          </>
        )}
        {f.type === 'engagement' && (
          <>
            <Grid item xs={6} sm={2}>{pts('full', 'All answered')}</Grid>
            <Grid item xs={6} sm={2}>{pts('most', 'Most answered')}</Grid>
            <Grid item xs={12} sm={2}>
              <NumberField fullWidth label="'Most' = at least %" value={Math.round(num(f.mostRatio) * 100)} onChange={(v) => set('mostRatio', num(v) / 100)} inputProps={{ min: 1, max: 99 }} />
            </Grid>
          </>
        )}
        {f.type === 'priceRealism' && (
          <>
            <Grid item xs={12} sm={3}>{qSelect('priceQuestion', 'Price question')}</Grid>
            <Grid item xs={12} sm={3}>{qSelect('areaQuestion', 'Area question')}</Grid>
            <Grid item xs={12} sm={3}>{qSelect('typeQuestion', 'Property type question')}</Grid>
            <Grid item xs={12} sm={3}>{qSelect('configQuestion', 'Configuration question')}</Grid>
            <Grid item xs={6} sm={3}>{pts('inRange', 'Within usual range')}</Grid>
            <Grid item xs={6} sm={3}>{pts('upTo25Above', 'Up to 25% above')}</Grid>
            <Grid item xs={6} sm={3}>{pts('over25Above', 'More than 25% above')}</Grid>
            <Grid item xs={6} sm={3}>{pts('noGuide', 'No price guide for area')}</Grid>
          </>
        )}
      </Grid>
    </Card>
  );
};

const TryIt = ({ data, value, intent, actions, optionsOf }) => {
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState({});
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const questions = (data.flow[intent] || []).filter((q) => q.enabled !== false && (q.options?.length || q.optionsFrom));

  const calc = async () => {
    setBusy(true);
    try {
      setResult(await leadBotApi.scorePreview({ intent: intent === 'seller' ? 'SELLER' : 'BUYER', answers, flags, scoring: value, actions }));
    } catch (err) {
      setResult({ error: errorText(err).join(' ') });
    }
    setBusy(false);
  };
  const meta = result?.status ? statusMeta(result.status, actions.statusLabels) : null;

  return (
    <Card title="Try it" subtitle="Pick sample answers to see the score and status with the points on screen (saved or not).">
      <Grid container spacing={1.5}>
        {questions.map((q) => (
          <Grid item xs={12} sm={6} md={3} key={q.id}>
            <TextField fullWidth size="small" select label={`${q.id}: ${q.text}`} value={answers[q.id] || ''} onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}>
              <MenuItem value="">Not answered</MenuItem>
              {optionsOf(intent, q.id).map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
            </TextField>
          </Grid>
        ))}
      </Grid>
      <Box sx={{ mt: 1 }}>
        <FormControlLabel control={<Checkbox size="small" checked={Boolean(flags.isBroker)} onChange={(e) => setFlags((f) => ({ ...f, isBroker: e.target.checked }))} />} label="AI thinks it's a broker" />
        <FormControlLabel control={<Checkbox size="small" checked={Boolean(flags.isPartial)} onChange={(e) => setFlags((f) => ({ ...f, isPartial: e.target.checked }))} />} label="Stopped halfway" />
        <Button variant="outlined" onClick={calc} disabled={busy}>{busy ? <CircularProgress size={18} /> : 'Calculate'}</Button>
      </Box>
      {result?.error && <Alert severity="error" sx={{ mt: 2 }}>{result.error}</Alert>}
      {result && !result.error && (
        <Box sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', mb: 1 }}>
            <Typography variant="h6">{result.score}/100</Typography>
            {meta && <Chip color={meta.color} label={`${meta.emoji} ${meta.label}`} />}
          </Box>
          {result.reasons?.length > 0 && <Alert severity="warning" sx={{ mb: 1 }}>{result.reasons.join(' · ')}</Alert>}
          {result.breakdown.map((b) => (
            <Box key={b.key} sx={{ mb: 0.75 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}><Typography variant="body2">{b.label}</Typography><Typography variant="body2">{b.points}/{b.max}</Typography></Box>
              <LinearProgress variant="determinate" value={b.max ? (b.points / b.max) * 100 : 0} />
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );
};

const ScoringTab = ({ data, value, onChange, drafts }) => {
  const [intent, setIntent] = useState('buyer');
  const [newType, setNewType] = useState('option');
  const optionsOf = useOptions(data);
  const factors = value[intent] || [];
  const total = factors.reduce((s, f) => s + factorMax(f), 0);
  const questions = (data.flow[intent] || []).filter((q) => q.enabled !== false);
  const actions = drafts.actions || data.actions;
  const o = value.overrides || {};
  const setO = (path, v) => onChange(setIn(value, ['overrides', ...path], v));
  const budgetQ = (data.flow.buyer || []).find((q) => q.id === o.budgetCap?.question);

  const addFactor = () => {
    const base = { key: `f${Date.now().toString(36)}`, type: newType };
    const extra = {
      option: { label: 'New factor', question: questions[0]?.id, points: {} },
      clarity: { label: 'Clarity', questions: [], full: 5, partial: 2 },
      engagement: { label: 'Engagement', full: 10, most: 5, mostRatio: 0.6 },
      priceRealism: { label: 'Price realism', priceQuestion: '', areaQuestion: '', typeQuestion: '', configQuestion: '', inRange: 20, upTo25Above: 10, over25Above: 3, noGuide: 10 },
    }[newType];
    onChange({ ...value, [intent]: [...factors, { ...base, ...extra }] });
  };

  return (
    <>
      {drafts.flow && <Alert severity="warning" sx={{ mb: 2 }}>The Questions tab has unsaved changes. Scoring uses the saved questions: save them first.</Alert>}
      <Tabs value={intent} onChange={(_, v) => setIntent(v)} sx={{ mb: 2 }}>
        <Tab value="buyer" label="Buyer points" />
        <Tab value="seller" label="Seller points" />
      </Tabs>
      <Alert severity={total === 100 ? 'success' : 'error'} sx={{ mb: 2 }}>
        Highest possible {intent} score: <b>{total}</b> {total === 100 ? '✓' : '— it must be exactly 100 before you can save.'}
      </Alert>

      {factors.map((f, i) => (
        <FactorCard key={f.key} f={f} intent={intent} questions={questions} optionsOf={optionsOf}
          onChange={(nf) => onChange(setIn(value, [intent, i], nf))}
          onDelete={() => onChange({ ...value, [intent]: factors.filter((_, j) => j !== i) })} />
      ))}
      <Box sx={{ display: 'flex', gap: 1, mb: 3, alignItems: 'center' }}>
        <TextField size="small" select value={newType} onChange={(e) => setNewType(e.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="option">Points per answer</MenuItem>
          <MenuItem value="clarity">Clarity of requirement</MenuItem>
          <MenuItem value="engagement">Engagement</MenuItem>
          {intent === 'seller' && <MenuItem value="priceRealism">Price realism</MenuItem>}
        </TextField>
        <Button startIcon={<AddIcon />} onClick={addFactor}>Add factor</Button>
      </Box>

      <Card title="Override rules" subtitle="Checked after the points are added up.">
        <Toggle checked={o.budgetCap?.enabled} onChange={(v) => setO(['budgetCap', 'enabled'], v)} label="Cap the score when a buyer's budget is too low" />
        {o.budgetCap?.enabled && (
          <Grid container spacing={2} sx={{ mb: 1, mt: 0 }}>
            <Grid item xs={12} sm={8}>
              <Autocomplete multiple size="small" options={optionsOf('buyer', o.budgetCap.question).map((x) => x.id)}
                getOptionLabel={(id) => optionsOf('buyer', o.budgetCap.question).find((x) => x.id === id)?.label || id}
                value={o.budgetCap.optionIds || []} onChange={(_, v) => setO(['budgetCap', 'optionIds'], v)}
                renderInput={(p) => <TextField {...p} label={`Too-low budgets (${budgetQ?.id || 'budget question'})`} />} />
            </Grid>
            <Grid item xs={12} sm={4}><NumberField fullWidth label="Cap score at" value={o.budgetCap.cap} onChange={(v) => setO(['budgetCap', 'cap'], v)} /></Grid>
          </Grid>
        )}
        <Box><Toggle checked={o.broker?.enabled} onChange={(v) => setO(['broker', 'enabled'], v)} label="Likely broker (AI) → Admin review" /></Box>
        <Box><Toggle checked={o.partial?.enabled} onChange={(v) => setO(['partial', 'enabled'], v)} label="Stopped halfway → Admin review" /></Box>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Toggle checked={o.aiUnsure?.enabled} onChange={(v) => setO(['aiUnsure', 'enabled'], v)} label="Answers not understood → Admin review, when at least" />
          <NumberField value={o.aiUnsure?.count} onChange={(v) => setO(['aiUnsure', 'count'], v)} sx={{ width: 80 }} disabled={!o.aiUnsure?.enabled} />
        </Box>
        <Box><Toggle checked={o.noPriceGuideReview?.enabled} onChange={(v) => setO(['noPriceGuideReview', 'enabled'], v)} label="Seller area has no price guide → Admin review" /></Box>
      </Card>

      <TryIt data={data} value={value} intent={intent} actions={actions} optionsOf={optionsOf} />
    </>
  );
};

export default ScoringTab;
