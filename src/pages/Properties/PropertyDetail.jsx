// One property: details, photos, owner + owner form link, sharing, activity. /properties/new adds one.
// Only admins publish, unpublish, close (sold / rented / archived) and delete.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useSelector } from 'react-redux';
import {
  Alert, Box, Button, Chip, CircularProgress, Container, Divider, FormControlLabel, Grid, ListItemText, Menu, MenuItem,
  Paper, Switch, Tab, Tabs, TextField, Typography,
} from '@mui/material';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import PublishIcon from '@mui/icons-material/Publish';
import SendOutlinedIcon from '@mui/icons-material/SendOutlined';
import Layout from '../../components/Layout';
import AiPropertyDialog from '../../components/Properties/AiPropertyDialog';
import PropertyFields from '../../components/Properties/PropertyFields';
import PhotoManager from '../../components/Properties/PhotoManager';
import OwnerPanel from '../../components/Properties/OwnerPanel';
import SharePanel from '../../components/Properties/SharePanel';
import { isAdminLike } from '../../utils/roles';
import { STATUS_META, SOURCE_LABELS, errorText, formatDateTime, propertyApi } from '../../utils/properties';

const EDIT_FIELDS = [
  'listingType', 'title', 'description', 'price', 'priceNegotiable', 'priceOnRequest', 'maintenance', 'deposit', 'propertyTypeId', 'propertyKind', 'bhk',
  'carpetArea', 'builtUpArea', 'plotArea', 'areaUnit', 'floor', 'totalFloors', 'facing', 'furnishing', 'propertyConditionId', 'ageYears',
  'possession', 'parking', 'amenities', 'areaId', 'locality', 'projectName', 'city', 'address', 'unitNumber',
  'ownership', 'sellTimeline', 'assignedToId', 'publicLinkEnabled', 'inclusions', 'developer', 'reraNumber', 'reraUrl', 'nearby',
  'listingCategory', 'possessionDate', 'totalTowers', 'totalUnits', 'unitPlans', 'schemeOffer',
];
const LIST_FIELDS = ['amenities', 'inclusions', 'nearby', 'unitPlans'];
const DEFAULTS = { listingType: 'SALE', listingCategory: 'RESALE' };

const pickForm = (p) => Object.fromEntries(EDIT_FIELDS.map((k) => [k, p?.[k] ?? (LIST_FIELDS.includes(k) ? [] : DEFAULTS[k] ?? null)]));
const sameForm = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Status actions: [action, label, admin only, from statuses]
const ACTIONS = [
  ['send-for-review', 'Send for review', false, ['DRAFT', 'AWAITING_OWNER']],
  ['publish', 'Publish', true, ['DRAFT', 'AWAITING_OWNER', 'SUBMITTED']],
  ['unpublish', 'Unpublish', true, ['PUBLISHED']],
  ['sold', 'Mark as sold', true, ['PUBLISHED', 'SUBMITTED', 'DRAFT', 'AWAITING_OWNER']],
  ['rented', 'Mark as rented', true, ['PUBLISHED', 'SUBMITTED', 'DRAFT', 'AWAITING_OWNER']],
  ['archive', 'Archive', true, ['DRAFT', 'AWAITING_OWNER', 'SUBMITTED', 'PUBLISHED', 'SOLD', 'RENTED']],
  ['reopen', 'Reopen as draft', true, ['SOLD', 'RENTED', 'ARCHIVED']],
];

const ActivityList = ({ id }) => {
  const [rows, setRows] = useState(null);
  useEffect(() => { propertyApi.activity(id).then(setRows).catch(() => setRows([])); }, [id]);
  if (!rows) return <CircularProgress size={24} />;
  if (!rows.length) return <Typography variant="body2" color="text.secondary">No activity yet.</Typography>;
  return (
    <Paper variant="outlined">
      {rows.map((a, i) => (
        <Box key={a._id}>
          {i > 0 && <Divider />}
          <Box sx={{ px: 2, py: 1.25, display: 'flex', gap: 2, flexWrap: 'wrap' }}>
            <Typography variant="body2" color="text.secondary" sx={{ minWidth: 150 }}>{formatDateTime(a.createdAt)}</Typography>
            <Typography variant="body2" sx={{ flex: 1 }}>{a.message}</Typography>
            <Typography variant="caption" color="text.secondary">{a.actorName || 'System'}</Typography>
          </Box>
        </Box>
      ))}
    </Paper>
  );
};

const PropertyDetail = () => {
  const { id } = useParams();
  const isNew = !id || id === 'new';
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const admin = useSelector((s) => s.auth.admin);
  const isAdmin = isAdminLike(admin);

  const [options, setOptions] = useState(null);
  const [property, setProperty] = useState(null);
  const [form, setForm] = useState(() => ({ ...pickForm(null), ...(isNew && params.get('category') === 'NEW_SCHEME' ? { listingCategory: 'NEW_SCHEME' } : {}) }));
  const [owner, setOwner] = useState({ name: '', phone: '', email: '' });
  const [loadError, setLoadError] = useState(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState(null);
  const [menu, setMenu] = useState(null);
  const [busy, setBusy] = useState('');
  const [aiOpen, setAiOpen] = useState(false);
  const tab = params.get('tab') || 'details';
  const fromLead = isNew ? params.get('ownerLeadId') : null;

  useEffect(() => { propertyApi.options().then(setOptions).catch((err) => setLoadError(errorText(err).join(' '))); }, []);

  const apply = useCallback((p) => {
    setProperty(p);
    setForm(pickForm(p));
  }, []);

  useEffect(() => {
    if (isNew) return;
    setProperty(null);
    propertyApi.get(id).then(apply).catch((err) => setLoadError(errorText(err).join(' ')));
  }, [id, isNew, apply]);

  const saved = useMemo(() => pickForm(property), [property]);
  const dirty = !isNew && !sameForm(form, saved);
  const locked = property && !isAdmin && ['PUBLISHED', 'SOLD', 'RENTED', 'ARCHIVED'].includes(property.status);

  const onFields = (patch) => setForm((f) => ({ ...f, ...patch }));

  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      if (isNew) {
        const body = { ...form, ...(owner.phone ? { owner } : fromLead ? { ownerLeadId: fromLead } : {}) };
        if (!isAdmin) delete body.assignedToId;
        const p = await propertyApi.create(body);
        navigate(`/properties/${p._id}?tab=photos`, { replace: true });
      } else {
        const changes = Object.fromEntries(Object.entries(form).filter(([k, v]) => JSON.stringify(v) !== JSON.stringify(saved[k])));
        apply(await propertyApi.update(property._id, changes));
        setMessage({ severity: 'success', text: 'Saved.' });
      }
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
    setSaving(false);
  };

  const doAction = async (action) => {
    setMenu(null);
    if (['archive', 'sold', 'rented'].includes(action) && !window.confirm('Are you sure? Shared links will show the property as no longer available.')) return;
    setBusy(action);
    setMessage(null);
    try {
      apply(await propertyApi.status(property._id, action));
      setMessage({ severity: 'success', text: action === 'publish' ? 'Published. You can now share it from the Share tab.' : 'Status updated.' });
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const remove = async () => {
    setMenu(null);
    if (!window.confirm(`Delete ${property.code} with all its photos and links? This cannot be undone.`)) return;
    try {
      await propertyApi.remove(property._id);
      navigate('/properties');
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
  };

  if (loadError) {
    return <Layout><Container maxWidth="lg"><Alert severity="error">{loadError}</Alert><Button sx={{ mt: 2 }} onClick={() => navigate('/properties')}>Back to properties</Button></Container></Layout>;
  }
  if (!options || (!isNew && !property)) {
    return <Layout><Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress /></Box></Layout>;
  }

  const meta = property ? STATUS_META[property.status] || { label: property.status } : null;
  const available = property ? ACTIONS.filter(([, , adminOnly, from]) => from.includes(property.status) && (!adminOnly || isAdmin)) : [];
  const primary = available.find(([a]) => a === 'publish') || available.find(([a]) => a === 'send-for-review');
  const others = available.filter((a) => a !== primary);

  const detailsForm = (
    <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 } }}>
      {locked && <Alert severity="info" sx={{ mb: 2 }}>This property is {meta.label.toLowerCase()}. Only an admin can change it.</Alert>}
      <Grid container spacing={2} sx={{ mb: 1 }}>
        <Grid item xs={12} md={8}>
          <TextField fullWidth size="small" label="Title" value={form.title || ''} onChange={(e) => onFields({ title: e.target.value })} disabled={locked}
            placeholder={property?.suggestedTitle || 'e.g. 3 BHK Flat for Sale in Bopal'} helperText={!form.title ? `Empty = "${property?.suggestedTitle || 'made from the details'}"` : ' '} />
        </Grid>
        {isAdmin && (
          <Grid item xs={12} md={4}>
            <TextField select fullWidth size="small" label="Assigned agent" value={form.assignedToId || ''} onChange={(e) => onFields({ assignedToId: e.target.value || null })}>
              <MenuItem value=""><em>Nobody</em></MenuItem>
              {options.users.map((u) => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
            </TextField>
          </Grid>
        )}
      </Grid>
      <PropertyFields value={form} onChange={onFields} options={options} groups={['deal', 'scheme', 'basics', 'size', 'location', 'amenities', 'inclusions', 'brochure', 'description', 'owner']} disabled={locked} />
      {isNew && fromLead && <Alert severity="info" sx={{ mt: 3 }}>The owner is the lead you came from.</Alert>}
      {isNew && !fromLead && (
        <Box sx={{ mt: 3 }}>
          <Typography variant="subtitle2" color="text.secondary" gutterBottom>Owner (optional)</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Owner name" value={owner.name} onChange={(e) => setOwner({ ...owner, name: e.target.value })} /></Grid>
            <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Owner mobile" value={owner.phone} onChange={(e) => setOwner({ ...owner, phone: e.target.value })} inputProps={{ inputMode: 'tel' }} helperText="Existing lead with this number is linked, or a new seller lead is made" /></Grid>
            <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Owner email" value={owner.email} onChange={(e) => setOwner({ ...owner, email: e.target.value })} /></Grid>
          </Grid>
        </Box>
      )}
      {isAdmin && !isNew && (
        <FormControlLabel sx={{ mt: 2 }} control={<Switch checked={form.publicLinkEnabled !== false} onChange={(e) => onFields({ publicLinkEnabled: e.target.checked })} />}
          label="Public link works (anyone with the link can see the published property, no password)" />
      )}
      {!locked && (
        <Box sx={{ position: 'sticky', bottom: 0, bgcolor: 'background.paper', pt: 2, mt: 2, display: 'flex', gap: 1, alignItems: 'center', borderTop: 1, borderColor: 'divider' }}>
          <Button variant="contained" onClick={save} disabled={saving || (!isNew && !dirty)}>{saving ? <CircularProgress size={20} color="inherit" /> : isNew ? 'Create property' : 'Save'}</Button>
          {dirty && <Button onClick={() => setForm(saved)} disabled={saving}>Discard</Button>}
          {dirty && <Typography variant="caption" color="warning.main">Unsaved changes</Typography>}
          {isNew && <Typography variant="caption" color="text.secondary">Next: add photos, or send the owner a form link to fill the rest.</Typography>}
        </Box>
      )}
    </Paper>
  );

  return (
    <Layout>
      <Container maxWidth="lg" disableGutters>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate('/properties')} sx={{ mb: 1 }}>Properties</Button>

        {isNew ? (
          <Typography variant="h5" sx={{ mb: 2 }}>{form.listingCategory === 'NEW_SCHEME' ? 'New scheme' : 'New property'}</Typography>
        ) : (
          <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start', flexWrap: 'wrap', mb: 2 }}>
            <Box sx={{ flex: 1, minWidth: 260 }}>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 0.5 }}>
                <Typography variant="body2" color="text.secondary">{property.code}</Typography>
                <Chip size="small" color={meta.color} label={meta.label} />
                <Chip size="small" variant="outlined" label={SOURCE_LABELS[property.source] || property.source} />
                {property.isTest && <Chip size="small" color="info" label="Test (bot test conversation)" />}
              </Box>
              <Typography variant="h5">{property.title || property.suggestedTitle}</Typography>
              <Typography variant="h6" color="primary">{property.priceText}</Typography>
              {property.priceOnRequest && property.priceText !== property.publicPriceText && <Typography variant="body2" color="text.secondary">Buyers see &quot;Price on request&quot;</Typography>}
              <Typography variant="caption" color="text.secondary">
                Added {formatDateTime(property.createdAt)}{property.createdBy ? ` by ${property.createdBy.name}` : ''}
                {property.publishedAt && property.status === 'PUBLISHED' ? ` · published ${formatDateTime(property.publishedAt)}` : ''}
                {property.assignedTo ? ` · agent ${property.assignedTo.name}` : ''}
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap' }}>
              {!locked && <Button variant="outlined" startIcon={<AutoAwesomeOutlinedIcon />} disabled={dirty} onClick={() => setAiOpen(true)}>Update with AI</Button>}
              {primary && (
                <Button variant="contained" color={primary[0] === 'publish' ? 'success' : 'primary'} disabled={Boolean(busy) || dirty}
                  startIcon={busy === primary[0] ? <CircularProgress size={16} color="inherit" /> : primary[0] === 'publish' ? <PublishIcon /> : <SendOutlinedIcon />}
                  onClick={() => doAction(primary[0])}>
                  {primary[1]}
                </Button>
              )}
              {(others.length > 0 || isAdmin) && (
                <>
                  <Button variant="outlined" onClick={(e) => setMenu(e.currentTarget)} aria-label="More actions"><MoreVertIcon /></Button>
                  <Menu anchorEl={menu} open={Boolean(menu)} onClose={() => setMenu(null)}>
                    {others.map(([action, label]) => <MenuItem key={action} disabled={dirty} onClick={() => doAction(action)}><ListItemText>{label}</ListItemText></MenuItem>)}
                    {isAdmin && <Divider />}
                    {isAdmin && <MenuItem onClick={remove} sx={{ color: 'error.main' }}>Delete property</MenuItem>}
                  </Menu>
                </>
              )}
            </Box>
          </Box>
        )}

        {message && <Alert severity={message.severity} sx={{ mb: 2, whiteSpace: 'pre-line' }} onClose={() => setMessage(null)}>{message.text}</Alert>}
        {property?.status === 'SUBMITTED' && isAdmin && (
          <Alert severity="warning" sx={{ mb: 2 }}>This property is waiting for your review. Check the details and photos, then publish it.</Alert>
        )}
        {dirty && primary && <Alert severity="info" sx={{ mb: 2 }}>Save your changes before changing the status.</Alert>}

        {isNew ? detailsForm : (
          <>
            <Tabs value={tab} onChange={(e, t) => setParams({ tab: t }, { replace: true })} variant="scrollable" allowScrollButtonsMobile sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}>
              <Tab value="details" label="Details" />
              <Tab value="photos" label={`Photos (${property.media.filter((m) => m.kind !== 'DOCUMENT').length})`} />
              <Tab value="owner" label="Owner" />
              <Tab value="share" label="Share" />
              <Tab value="activity" label="Activity" />
            </Tabs>
            {tab === 'details' && detailsForm}
            {tab === 'photos' && <PhotoManager property={property} rooms={options.rooms} canEdit={!locked} onChange={apply} />}
            {tab === 'owner' && <OwnerPanel property={property} canEdit={!locked} onChange={apply} />}
            {tab === 'share' && <SharePanel property={property} isAdmin={isAdmin} />}
            {tab === 'activity' && <ActivityList id={property._id} />}
          </>
        )}
        {aiOpen && (
          <AiPropertyDialog property={property} options={options} onClose={() => setAiOpen(false)}
            onDone={(p, text) => { apply(p); setMessage({ severity: 'success', text }); }} />
        )}
      </Container>
    </Layout>
  );
};

export default PropertyDetail;
