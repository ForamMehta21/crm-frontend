// Questions tab: budget ranges, areas, and the buyer / seller questions (text, answer type, options,
// which lead field the answer fills, "skip if" rule, order, on/off)
import React, { useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, Chip, Grid, IconButton, Link, MenuItem, Switch, Tab, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { Link as RouterLink } from 'react-router-dom';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ArrowUpwardIcon from '@mui/icons-material/ArrowUpward';
import ArrowDownwardIcon from '@mui/icons-material/ArrowDownward';
import { Card, NumberField, setIn } from './common';
import { formatRupees } from '../../../utils/leadBot';

const TIMELINE_VALUES = ['0-15 days', '15-25 days', '25-30 days', '30-60 days', '90+ days'];
const PURPOSE_VALUES = ['Personal Use', 'Investment', 'Second Home', 'Gift'];
const LEAD_FIELDS = [
  { value: '', label: 'Nothing (kept in the answers only)' },
  { value: 'budget', label: 'Budget' },
  { value: 'location', label: 'Preferred location (area)' },
  { value: 'timelineToBuy', label: 'Timeline to buy' },
  { value: 'purposeOfBuying', label: 'Purpose of buying' },
];

// Seller questions: which property field the answer fills (a draft property is made from them)
const PROPERTY_FIELDS = [
  { value: '', label: 'Nothing' },
  { value: 'listingType', label: 'Sale or rent' },
  { value: 'propertyKind', label: 'Property type' },
  { value: 'bhk', label: 'BHK' },
  { value: 'location', label: 'Area' },
  { value: 'expectedPrice', label: 'Expected price' },
  { value: 'builtUpArea', label: 'Built-up area' },
  { value: 'carpetArea', label: 'Carpet area' },
  { value: 'plotArea', label: 'Plot area' },
  { value: 'floor', label: 'Floor' },
  { value: 'projectName', label: 'Project / society name' },
  { value: 'possession', label: 'Current status (vacant / rented)' },
  { value: 'ownership', label: 'Ownership' },
  { value: 'sellTimeline', label: 'Selling timeline' },
  { value: 'description', label: 'Description' },
];
// Questions saved before this setting existed fill these by default
const DEFAULT_PROPERTY_FIELD = { S1: 'propertyKind', S2: 'bhk', S3: 'location', S4: 'expectedPrice', S5: 'sellTimeline', S6: 'ownership', S7: 'possession' };
const propertyFieldOf = (q) => (Object.prototype.hasOwnProperty.call(q, 'propertyField') ? q.propertyField || '' : DEFAULT_PROPERTY_FIELD[q.id] || '');

const newId =(prefix) => `${prefix}${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

const OptionRows = ({ q, onChange }) => {
  const max = q.type === 'buttons' ? 20 : 24;
  const limit = q.type === 'buttons' ? 3 : 10;
  const values = q.leadField === 'timelineToBuy' ? TIMELINE_VALUES : q.leadField === 'purposeOfBuying' ? PURPOSE_VALUES : null;
  const opts = q.options || [];
  const setOpt = (i, k, v) => onChange({ ...q, options: setIn(opts, [i, k], v) });

  return (
    <Box>
      {opts.map((o, i) => (
        <Grid container spacing={1} key={o.id} sx={{ mb: 1 }} alignItems="center">
          <Grid item xs={12} sm={2}><Chip size="small" label={o.id} variant="outlined" sx={{ maxWidth: '100%' }} /></Grid>
          <Grid item xs={12} sm={values ? 3 : 4}>
            <TextField fullWidth size="small" label="Label" value={o.label} onChange={(e) => setOpt(i, 'label', e.target.value)}
              error={!o.label || o.label.length > max} helperText={`${o.label.length}/${max}`} />
          </Grid>
          {q.type === 'list' && (
            <Grid item xs={12} sm={values ? 3 : 5}>
              <TextField fullWidth size="small" label="Description (optional)" value={o.description || ''} onChange={(e) => setOpt(i, 'description', e.target.value)}
                helperText={`${(o.description || '').length}/72`} error={(o.description || '').length > 72} />
            </Grid>
          )}
          {values && (
            <Grid item xs={12} sm={3}>
              <TextField fullWidth size="small" select label="Saved on the lead as" value={o.leadValue || ''} onChange={(e) => setOpt(i, 'leadValue', e.target.value)}>
                <MenuItem value="">—</MenuItem>
                {values.map((v) => <MenuItem key={v} value={v}>{v}</MenuItem>)}
              </TextField>
            </Grid>
          )}
          <Grid item xs={12} sm={1}>
            <IconButton size="small" onClick={() => onChange({ ...q, options: opts.filter((_, j) => j !== i) })} aria-label="Remove option"><DeleteOutlineIcon fontSize="small" /></IconButton>
          </Grid>
        </Grid>
      ))}
      <Button size="small" startIcon={<AddIcon />} disabled={opts.length >= limit}
        onClick={() => onChange({ ...q, options: [...opts, { id: newId('O_'), label: '' }] })}>
        Add option {opts.length >= limit ? `(max ${limit} for ${q.type})` : ''}
      </Button>
    </Box>
  );
};

const QuestionCard = ({ q, index, all, count, onChange, onMove, onDelete, usedBy, intent }) => {
  const earlier = all.slice(0, index).filter((x) => (x.options || []).length);
  const skipQ = earlier.find((x) => x.id === q.skipIf?.question);
  const set = (k, v) => onChange({ ...q, [k]: v });

  return (
    <Card
      title={`${q.id}${q.enabled === false ? ' (off)' : ''}`}
      action={(
        <Box sx={{ display: 'flex', alignItems: 'center' }}>
          <Tooltip title={q.enabled === false ? 'Switched off: not asked' : 'Asked'}><Switch size="small" checked={q.enabled !== false} onChange={(e) => set('enabled', e.target.checked)} /></Tooltip>
          <IconButton size="small" disabled={index === 0} onClick={() => onMove(-1)} aria-label="Move up"><ArrowUpwardIcon fontSize="small" /></IconButton>
          <IconButton size="small" disabled={index === count - 1} onClick={() => onMove(1)} aria-label="Move down"><ArrowDownwardIcon fontSize="small" /></IconButton>
          <IconButton size="small" onClick={onDelete} aria-label="Delete question"><DeleteOutlineIcon fontSize="small" /></IconButton>
        </Box>
      )}
    >
      {usedBy.length > 0 && <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>Used by scoring: {usedBy.join(', ')}</Typography>}
      <Grid container spacing={2}>
        <Grid item xs={12}>
          <TextField fullWidth size="small" multiline label="Question" value={q.text} onChange={(e) => set('text', e.target.value)} />
        </Grid>
        <Grid item xs={12} sm={4}>
          <TextField fullWidth size="small" select label="Options come from" value={q.optionsFrom || ''}
            onChange={(e) => onChange({ ...q, optionsFrom: e.target.value || undefined, type: e.target.value ? 'list' : q.type })}>
            <MenuItem value="">Options below</MenuItem>
            <MenuItem value="budgetRanges">Budget ranges</MenuItem>
            <MenuItem value="locations">Areas (from the Areas page)</MenuItem>
          </TextField>
        </Grid>
        <Grid item xs={12} sm={4}>
          <TextField fullWidth size="small" select label="Answer type" value={q.type} disabled={Boolean(q.optionsFrom)} onChange={(e) => set('type', e.target.value)}>
            <MenuItem value="buttons">Buttons (up to 3)</MenuItem>
            <MenuItem value="list">List (up to 10)</MenuItem>
            <MenuItem value="text">Typed text</MenuItem>
          </TextField>
        </Grid>
        <Grid item xs={12} sm={4}>
          <TextField fullWidth size="small" select label="Fills lead field" value={q.leadField || ''} onChange={(e) => set('leadField', e.target.value || undefined)}>
            {LEAD_FIELDS.map((f) => <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>)}
          </TextField>
        </Grid>
        {intent === 'seller' && (
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" select label="Fills property field" value={propertyFieldOf(q)} onChange={(e) => set('propertyField', e.target.value)}
              helperText="For the draft property made for sellers">
              {PROPERTY_FIELDS.map((f) => <MenuItem key={f.value} value={f.value}>{f.label}</MenuItem>)}
            </TextField>
          </Grid>
        )}
        {q.type === 'list' && (
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" label="List button text" value={q.buttonText || ''} onChange={(e) => set('buttonText', e.target.value)} inputProps={{ maxLength: 20 }} />
          </Grid>
        )}
        <Grid item xs={12} sm={q.type === 'list' ? 4 : 6}>
          <TextField fullWidth size="small" select label="Skip this question if" value={q.skipIf?.question || ''}
            onChange={(e) => set('skipIf', e.target.value ? { question: e.target.value, optionIds: [] } : undefined)}>
            <MenuItem value="">Never skip</MenuItem>
            {earlier.map((x) => <MenuItem key={x.id} value={x.id}>{x.id}: {x.text}</MenuItem>)}
          </TextField>
        </Grid>
        {skipQ && (
          <Grid item xs={12} sm={q.type === 'list' ? 4 : 6}>
            <Autocomplete multiple size="small" options={(skipQ.options || []).map((o) => o.id)}
              getOptionLabel={(id) => (skipQ.options || []).find((o) => o.id === id)?.label || id}
              value={q.skipIf.optionIds || []} onChange={(_, v) => set('skipIf', { ...q.skipIf, optionIds: v })}
              renderInput={(p) => <TextField {...p} label="…answered with" />} />
          </Grid>
        )}
        {!q.optionsFrom && q.type !== 'text' && (
          <Grid item xs={12}><OptionRows q={q} onChange={onChange} /></Grid>
        )}
        {q.optionsFrom && (
          <Grid item xs={12}>
            <Typography variant="caption" color="text.secondary">
              Options are the {q.optionsFrom === 'budgetRanges' ? 'budget ranges' : 'areas'} set at the top of this tab.
            </Typography>
          </Grid>
        )}
      </Grid>
    </Card>
  );
};

const QuestionsTab = ({ data, value, onChange }) => {
  const [intent, setIntent] = useState('buyer');
  const questions = value[intent] || [];
  const prefix = intent === 'buyer' ? 'B' : 'S';
  const factors = data.scoring?.[intent] || [];
  const usedBy = (id) => factors
    .filter((f) => f.question === id || (f.questions || []).includes(id) || [f.priceQuestion, f.areaQuestion, f.typeQuestion, f.configQuestion].includes(id))
    .map((f) => f.label);

  const setQuestions = (list) => onChange({ ...value, [intent]: list });
  const move = (i, dir) => {
    const list = [...questions];
    [list[i], list[i + dir]] = [list[i + dir], list[i]];
    setQuestions(list);
  };
  const addQuestion = () => {
    const taken = new Set(questions.map((q) => q.id));
    let n = questions.length + 1;
    while (taken.has(`${prefix}${n}`)) n += 1;
    setQuestions([...questions, { id: `${prefix}${n}`, enabled: true, type: 'buttons', text: '', options: [{ id: newId('O_'), label: '' }, { id: newId('O_'), label: '' }] }]);
  };
  const ranges = value.budgetRanges || [];
  const loc = value.locations || {};
  const areas = data.areas || [];
  const areaById = Object.fromEntries(areas.map((a) => [a._id, a]));

  return (
    <>
      <Card title="Budget / price ranges" subtitle="Used by the budget question (buyers) and the expected price question (sellers). Amounts in rupees; leave the maximum empty for 'and above'.">
        {ranges.map((r, i) => (
          <Grid container spacing={1} key={r.id} sx={{ mb: 1 }} alignItems="center">
            <Grid item xs={12} sm={2}><Chip size="small" variant="outlined" label={r.id} /></Grid>
            <Grid item xs={12} sm={3}>
              <TextField fullWidth size="small" label="Label" value={r.label} onChange={(e) => onChange(setIn(value, ['budgetRanges', i, 'label'], e.target.value))}
                error={!r.label || r.label.length > 24} helperText={`${r.label.length}/24`} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <NumberField fullWidth label="From ₹" value={r.min} onChange={(v) => onChange(setIn(value, ['budgetRanges', i, 'min'], v))} helperText={formatRupees(r.min)} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <NumberField fullWidth label="To ₹" value={r.max ?? ''} onChange={(v) => onChange(setIn(value, ['budgetRanges', i, 'max'], v === '' ? null : v))}
                helperText={r.max === null || r.max === '' ? 'and above' : formatRupees(r.max)} />
            </Grid>
            <Grid item xs={12} sm={1}>
              <IconButton size="small" onClick={() => onChange({ ...value, budgetRanges: ranges.filter((_, j) => j !== i) })} aria-label="Remove range"><DeleteOutlineIcon fontSize="small" /></IconButton>
            </Grid>
          </Grid>
        ))}
        <Button size="small" startIcon={<AddIcon />} disabled={ranges.length >= 10}
          onClick={() => onChange({ ...value, budgetRanges: [...ranges, { id: newId('B_'), label: '', min: 0, max: null }] })}>Add range</Button>
        <Alert severity="info" sx={{ mt: 1 }}>After adding or removing a range, set its points on the Scoring tab.</Alert>
      </Card>

      <Card title="Areas" subtitle="Shown as a list in the area question. Choose up to 9 areas (none = the first 9 active areas by sort order on the Areas page); the last row is always 'Other', which asks the lead to type the area. A typed area name or spelling from the Areas page is recognised without AI.">
        {areas.length === 0 && (
          <Alert severity="warning" sx={{ mb: 1 }}>No active areas yet. Add them on the <Link component={RouterLink} to="/areas">Areas page</Link> (or run npm run seed:areas).</Alert>
        )}
        <Autocomplete multiple size="small" options={areas.map((a) => a._id)}
          getOptionLabel={(id) => (areaById[id] ? `${areaById[id].name}${areaById[id].zone ? ` (${areaById[id].zone})` : ''}` : 'Removed area')}
          value={(loc.areaIds || []).filter((id) => areaById[id])} getOptionDisabled={() => (loc.areaIds || []).length >= 9}
          onChange={(_, v) => onChange(setIn(value, ['locations', 'areaIds'], v.slice(0, 9)))}
          renderInput={(p) => <TextField {...p} label="Areas to show" placeholder={(loc.areaIds || []).length ? '' : 'First 9 by sort order'} />} />
        <Grid container spacing={2} sx={{ mt: 0.5 }}>
          <Grid item xs={12} sm={4}>
            <TextField fullWidth size="small" label="'Other' row label" value={loc.otherLabel || ''} onChange={(e) => onChange(setIn(value, ['locations', 'otherLabel'], e.target.value))} inputProps={{ maxLength: 24 }} />
          </Grid>
          <Grid item xs={12} sm={8}>
            <TextField fullWidth size="small" label="Message asking them to type the area" value={loc.otherPrompt || ''} onChange={(e) => onChange(setIn(value, ['locations', 'otherPrompt'], e.target.value))} />
          </Grid>
        </Grid>
      </Card>

      <Tabs value={intent} onChange={(_, v) => setIntent(v)} sx={{ mb: 2 }}>
        <Tab value="buyer" label={`Buyer questions (${(value.buyer || []).filter((q) => q.enabled !== false).length})`} />
        <Tab value="seller" label={`Seller questions (${(value.seller || []).filter((q) => q.enabled !== false).length})`} />
      </Tabs>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Asked one at a time, in this order. Buttons allow 3 options of max 20 characters; lists allow 10 options of max 24 characters.
      </Typography>
      {questions.map((q, i) => (
        <QuestionCard
          key={q.id}
          q={q}
          index={i}
          all={questions}
          count={questions.length}
          usedBy={usedBy(q.id)}
          intent={intent}
          onChange={(nq) => setQuestions(setIn(questions, [i], nq))}
          onMove={(dir) => move(i, dir)}
          onDelete={() => {
            const used = usedBy(q.id);
            if (window.confirm(`Delete question ${q.id}?${used.length ? ` It is used by scoring (${used.join(', ')}); update the Scoring tab afterwards.` : ''}`)) {
              setQuestions(questions.filter((_, j) => j !== i));
            }
          }}
        />
      ))}
      <Button startIcon={<AddIcon />} disabled={questions.length >= 20} onClick={addQuestion}>Add {intent} question</Button>
    </>
  );
};

export default QuestionsTab;
