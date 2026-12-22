// Owner's property form: opened from the unique link the agent (or the WhatsApp bot) sent. No login.
// Steps save as the owner goes; the last step sends it to the team for review.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, CircularProgress, Container, FormControlLabel, Grid, IconButton, LinearProgress, Paper,
  Step, StepLabel, Stepper, TextField, Typography, useMediaQuery,
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import AddAPhotoOutlinedIcon from '@mui/icons-material/AddAPhotoOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import PropertyFields, { formatPrice } from '../../components/Properties/PropertyFields';
import { errorText, formatDate, ownerFormApi, shrinkImage } from '../../utils/properties';

const STEPS = [
  { key: 'you', label: 'About you' },
  { key: 'property', label: 'Property', groups: ['deal', 'basics'] },
  { key: 'size', label: 'Size', groups: ['size'] },
  { key: 'location', label: 'Location', groups: ['location'] },
  { key: 'more', label: 'More details', groups: ['amenities', 'inclusions', 'description', 'owner'] },
  { key: 'photos', label: 'Photos' },
  { key: 'review', label: 'Review' },
];

const Brand = ({ business }) => (
  <Box sx={{ bgcolor: business?.color || '#1F4E79', color: '#fff', px: 2, py: 1.5, display: 'flex', alignItems: 'center', gap: 1.5 }}>
    {business?.logoUrl && <Box component="img" src={business.logoUrl} alt="" sx={{ height: 32, maxWidth: 140, objectFit: 'contain' }} />}
    <Typography fontWeight={700}>{business?.name || 'Property details'}</Typography>
  </Box>
);

const Shell = ({ business, children }) => (
  <Box sx={{ minHeight: '100vh', bgcolor: 'grey.100' }}>
    <Brand business={business} />
    <Container maxWidth="sm" sx={{ py: 2, px: { xs: 1.5, sm: 2 } }}>{children}</Container>
  </Box>
);

const PhotoBlock = ({ title, hint, kind, media, uploads, onPick, onDelete }) => {
  const ref = useRef(null);
  const items = media.filter((m) => m.kind === kind);
  return (
    <Box sx={{ mb: 3 }}>
      <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{hint}</Typography>
      <Grid container spacing={1}>
        {items.map((m) => (
          <Grid item xs={4} key={m._id}>
            <Box sx={{ position: 'relative', pt: '75%', borderRadius: 1, overflow: 'hidden', bgcolor: 'grey.200' }}>
              <Box component="img" src={m.thumbUrl || m.url} alt="" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
              {m.canDelete && (
                <IconButton size="small" aria-label="Remove photo" onClick={() => onDelete(m)}
                  sx={{ position: 'absolute', top: 2, right: 2, bgcolor: 'rgba(255,255,255,.85)', '&:hover': { bgcolor: '#fff' } }}>
                  <DeleteOutlineIcon fontSize="small" />
                </IconButton>
              )}
            </Box>
          </Grid>
        ))}
        {uploads.filter((u) => u.kind === kind).map((u) => (
          <Grid item xs={4} key={u.id}>
            <Box sx={{ pt: '75%', position: 'relative', borderRadius: 1, bgcolor: 'grey.200' }}>
              <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', p: 1 }}>
                {u.error ? <Typography variant="caption" color="error" textAlign="center">{u.error}</Typography>
                  : <Box sx={{ width: '80%' }}><LinearProgress variant="determinate" value={u.progress} /></Box>}
              </Box>
            </Box>
          </Grid>
        ))}
        <Grid item xs={4}>
          <Box component="button" type="button" onClick={() => ref.current?.click()}
            sx={{ width: '100%', pt: '75%', position: 'relative', border: 2, borderStyle: 'dashed', borderColor: 'grey.400', borderRadius: 1, bgcolor: '#fff', cursor: 'pointer' }}>
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
              <Box textAlign="center"><AddAPhotoOutlinedIcon /><Typography variant="caption" display="block">Add</Typography></Box>
            </Box>
          </Box>
          <input hidden ref={ref} type="file" accept="image/*" multiple onChange={(e) => { const f = Array.from(e.target.files); e.target.value = ''; onPick(f, kind); }} />
        </Grid>
      </Grid>
    </Box>
  );
};

const OwnerPropertyForm = () => {
  const { token } = useParams();
  const narrow = useMediaQuery('(max-width:600px)');
  const [data, setData] = useState(null);
  const [fatal, setFatal] = useState('');
  const [property, setProperty] = useState({});
  const [owner, setOwner] = useState({ name: '', phone: '', email: '' });
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [done, setDone] = useState(false);
  const dirty = useRef(false);

  const apply = useCallback((d) => {
    setData(d);
    setProperty(d.property || {});
    if (d.owner) setOwner(d.owner);
  }, []);

  useEffect(() => {
    ownerFormApi.get(token).then(apply).catch((err) => setFatal(errorText(err, 'This link could not be opened.').join(' ')));
  }, [token, apply]);

  const patch = (p) => { dirty.current = true; setProperty((cur) => ({ ...cur, ...p })); };
  const setOwnerField = (k) => (e) => { dirty.current = true; setOwner({ ...owner, [k]: e.target.value }); };
  const ownerLocked = Boolean(data?.owner?.phone);

  const save = async () => {
    if (!dirty.current) return true;
    setSaving(true);
    try {
      const d = await ownerFormApi.save(token, { property, owner });
      dirty.current = false;
      setData(d);
      if (d.owner) setOwner(d.owner);
      setSaving(false);
      return true;
    } catch (err) {
      setErrors(errorText(err));
      setSaving(false);
      if (err?.response?.status === 410) setFatal(errorText(err).join(' '));
      return false;
    }
  };

  const go = async (to) => {
    setErrors([]);
    if (STEPS[step].key === 'you' && to > step && !ownerLocked && !/^\+?\d[\d\s-]{8,}$/.test(owner.phone.trim())) {
      setErrors(['Please enter your mobile number.']);
      return;
    }
    if (await save()) {
      setStep(to);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const pick = async (files, kind) => {
    if (dirty.current) await save();
    for (const file of files) {
      const id = `${Date.now()}-${Math.random()}`;
      setUploads((u) => [...u, { id, kind, progress: 0 }]);
      try {
        const small = await shrinkImage(file);
        const m = await ownerFormApi.upload(token, small, kind, (p) => setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress: p } : x))));
        setData((d) => ({ ...d, media: [...d.media, m] }));
        setUploads((u) => u.filter((x) => x.id !== id));
      } catch (err) {
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, error: errorText(err, 'Upload failed').join(' ') } : x)));
        setTimeout(() => setUploads((u) => u.filter((x) => x.id !== id)), 6000);
      }
    }
  };

  const removePhoto = async (m) => {
    try {
      await ownerFormApi.removeMedia(token, m._id);
      setData((d) => ({ ...d, media: d.media.filter((x) => x._id !== m._id) }));
    } catch (err) {
      setErrors(errorText(err));
    }
  };

  const submit = async () => {
    setErrors([]);
    setSaving(true);
    try {
      await ownerFormApi.submit(token, { property, owner });
      setDone(true);
      window.scrollTo({ top: 0 });
    } catch (err) {
      setErrors(errorText(err));
      if (err?.response?.status === 410) setFatal(errorText(err).join(' '));
    }
    setSaving(false);
  };

  if (fatal) {
    return (
      <Shell business={data?.business}>
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <Typography variant="h6" gutterBottom>Link not available</Typography>
          <Typography color="text.secondary">{fatal}</Typography>
          <Typography color="text.secondary" sx={{ mt: 2 }}>Please ask the agent to send you a new link.</Typography>
        </Paper>
      </Shell>
    );
  }
  if (!data) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;

  if (done) {
    return (
      <Shell business={data.business}>
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <CheckCircleOutlineIcon color="success" sx={{ fontSize: 56 }} />
          <Typography variant="h6" gutterBottom>Thank you!</Typography>
          <Typography color="text.secondary">
            We have received the details of your property ({data.code}). Our team will check them and contact you soon.
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }}>
            You can open this link again until {formatDate(data.expiresAt)} to change anything.
          </Typography>
          <Button sx={{ mt: 2 }} onClick={() => { setDone(false); setStep(0); ownerFormApi.get(token).then(apply).catch(() => {}); }}>Edit details</Button>
        </Paper>
      </Shell>
    );
  }

  const current = STEPS[step];
  const photos = data.media.filter((m) => m.kind === 'PHOTO');
  const review = [
    ['Name', owner.name], ['Mobile', owner.phone],
    ['Sale / rent', property.listingType === 'RENT' ? 'For rent' : 'For sale'],
    [property.listingType === 'RENT' ? 'Rent' : 'Price', formatPrice(property.price)],
    ['Type', data.options.labels?.propertyKind?.[property.propertyKind]],
    ['Configuration', property.bhk ? (property.bhk === '1RK' ? '1 RK' : `${property.bhk} BHK`) : ''],
    ['Area', (data.options.areas.find((a) => a._id === property.areaId) || {}).name || property.locality],
    [property.builtUpArea ? 'Built-up area' : property.carpetArea ? 'Carpet area' : 'Plot area', property.builtUpArea || property.carpetArea || property.plotArea ? `${property.builtUpArea || property.carpetArea || property.plotArea} ${data.options.labels?.areaUnit?.[property.areaUnit || 'SQFT'] || ''}` : ''],
    ['Photos', String(photos.length)],
  ];

  return (
    <Shell business={data.business}>
      <Typography variant="h6" sx={{ mt: 1 }}>Your property details</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Takes about 3 minutes. Your answers are saved as you go. Ref. {data.code}
        {data.submitted && ' · Already sent: you can still make changes.'}
      </Typography>

      {narrow ? (
        <Box sx={{ mb: 2 }}>
          <Typography variant="caption" color="text.secondary">Step {step + 1} of {STEPS.length}: {current.label}</Typography>
          <LinearProgress variant="determinate" value={((step + 1) / STEPS.length) * 100} sx={{ mt: 0.5, height: 6, borderRadius: 3 }} />
        </Box>
      ) : (
        <Stepper activeStep={step} alternativeLabel sx={{ mb: 2 }}>
          {STEPS.map((s) => <Step key={s.key}><StepLabel>{s.label}</StepLabel></Step>)}
        </Stepper>
      )}

      <Paper sx={{ p: { xs: 2, sm: 3 } }}>
        {current.key === 'you' && (
          <Grid container spacing={2}>
            <Grid item xs={12}><TextField fullWidth size="small" label="Your name" value={owner.name} onChange={setOwnerField('name')} /></Grid>
            <Grid item xs={12}>
              <TextField fullWidth size="small" label="Mobile number" value={owner.phone} onChange={setOwnerField('phone')} disabled={ownerLocked}
                inputProps={{ inputMode: 'tel' }} required helperText="We will contact you on this number" />
            </Grid>
            <Grid item xs={12}><TextField fullWidth size="small" label="Email (optional)" type="email" value={owner.email} onChange={setOwnerField('email')} /></Grid>
          </Grid>
        )}

        {current.groups && (
          <PropertyFields value={property} onChange={patch} options={data.options} groups={current.groups} forOwner titles={current.groups.length > 1} />
        )}

        {current.key === 'photos' && (
          <>
            <PhotoBlock title="Photos" hint="Living room, bedrooms, kitchen, bathrooms, balcony view and the building. Clear daylight photos get more buyers."
              kind="PHOTO" media={data.media} uploads={uploads} onPick={pick} onDelete={removePhoto} />
            <PhotoBlock title="Floor plan (optional)" hint="A photo of the floor plan, if you have one."
              kind="FLOOR_PLAN" media={data.media} uploads={uploads} onPick={pick} onDelete={removePhoto} />
          </>
        )}

        {current.key === 'review' && (
          <>
            <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: 2, rowGap: 1 }}>
              {review.map(([k, val]) => (
                <React.Fragment key={k}>
                  <Typography component="dt" variant="body2" color="text.secondary">{k}</Typography>
                  <Typography component="dd" variant="body2" sx={{ m: 0 }}>{val || <Box component="span" sx={{ color: 'text.disabled' }}>—</Box>}</Typography>
                </React.Fragment>
              ))}
            </Box>
            {!photos.length && <Alert severity="info" sx={{ mt: 2 }}>Properties with photos get many more enquiries. You can go back and add some.</Alert>}
            <FormControlLabel
              sx={{ mt: 2, alignItems: 'flex-start' }}
              control={<Checkbox checked={Boolean(property.ownerConsent)} onChange={(e) => patch({ ownerConsent: e.target.checked })} sx={{ pt: 0 }} />}
              label={<Typography variant="body2">I am the owner (or allowed by the owner) and I agree that {data.business?.name || 'the agency'} may show these details and photos to buyers. My phone number and address stay private.</Typography>}
            />
          </>
        )}

        {errors.length > 0 && <Alert severity="error" sx={{ mt: 2 }}>{errors.map((e) => <div key={e}>{e}</div>)}</Alert>}

        <Box sx={{ display: 'flex', justifyContent: 'space-between', mt: 3, gap: 1 }}>
          <Button disabled={step === 0 || saving} onClick={() => go(step - 1)}>Back</Button>
          {step < STEPS.length - 1 ? (
            <Button variant="contained" disabled={saving || uploads.some((u) => !u.error)} onClick={() => go(step + 1)}>
              {saving ? <CircularProgress size={20} color="inherit" /> : 'Next'}
            </Button>
          ) : (
            <Button variant="contained" disabled={saving} onClick={submit}>
              {saving ? <CircularProgress size={20} color="inherit" /> : data.submitted ? 'Send changes' : 'Send to agent'}
            </Button>
          )}
        </Box>
      </Paper>
      <Typography variant="caption" color="text.secondary" display="block" textAlign="center" sx={{ mt: 2 }}>
        This link works until {formatDate(data.expiresAt)}.
        {data.business?.phone && <> Questions? Call {data.business.phone}.</>}
      </Typography>
    </Shell>
  );
};

export default OwnerPropertyForm;
