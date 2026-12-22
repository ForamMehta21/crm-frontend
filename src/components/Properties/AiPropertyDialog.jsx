// Reads pasted text, PDFs and images with AI. Without `property` it adds drafts; with it, it suggests changes
// to that property, and only the ticked ones are saved.
import React, { useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import {
  Alert, Box, Button, Checkbox, Chip, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, Divider, FormControlLabel,
  Link, TextField, Typography,
} from '@mui/material';
import UploadFileOutlinedIcon from '@mui/icons-material/UploadFileOutlined';
import { errorText, propertyApi, shrinkImage } from '../../utils/properties';

const MAX_FILES = 10;
const ACCEPT = '.pdf,image/jpeg,image/png,image/webp,image/heic,image/heif';

const FIELD_LABELS = {
  listingType: 'Sale or rent', listingCategory: 'Resale or new scheme', title: 'Title', description: 'Description', price: 'Price',
  priceNegotiable: 'Price negotiable', priceOnRequest: 'Price on request', maintenance: 'Maintenance per month', deposit: 'Deposit', propertyKind: 'Type', bhk: 'BHK',
  projectName: 'Society or project', carpetArea: 'Carpet area', builtUpArea: 'Built-up area', plotArea: 'Plot area', areaUnit: 'Area unit',
  floor: 'Floor', totalFloors: 'Total floors', facing: 'Facing', furnishing: 'Furnishing', possession: 'Possession', ageYears: 'Age in years',
  parking: 'Parking', areaId: 'Area', locality: 'Locality', city: 'City', address: 'Address (private)', unitNumber: 'Unit number (private)',
  amenities: 'Amenities', inclusions: 'Included with the home', nearby: 'Nearby places', ownership: 'Ownership', developer: 'Developer',
  reraNumber: 'RERA number', possessionDate: 'Possession date', totalTowers: 'Towers', totalUnits: 'Total units', schemeOffer: 'Launch offer',
  unitPlans: 'Unit plans',
};
const MONEY = ['price', 'maintenance', 'deposit'];
const rupees = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const showValue = (field, v, options, areaNames) => {
  if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) return 'Empty';
  if (typeof v === 'boolean') return v ? 'Yes' : 'No';
  if (MONEY.includes(field)) return rupees(v);
  if (field === 'areaId') return areaNames?.[v] || 'Selected area';
  if (field === 'unitPlans') return v.map((u) => [u.config, u.builtUpArea ? `${u.builtUpArea} built-up` : u.carpetArea && `${u.carpetArea} carpet`, u.price && rupees(u.price)].filter(Boolean).join(', ')).join('\n');
  if (field === 'nearby') return v.map((n) => [n.name, n.distance].filter(Boolean).join(', ')).join('\n');
  if (Array.isArray(v)) return v.join(', ');
  return options?.labels?.[field]?.[v] || String(v);
};

const Notes = ({ notes }) => (notes.length > 0 ? (
  <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>
    {notes.map((n) => <Typography component="li" variant="body2" color="text.secondary" key={n}>{n}</Typography>)}
  </Box>
) : null);

const AiPropertyDialog = ({ property = null, options, onClose, onDone }) => {
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState(null);
  const [created, setCreated] = useState(null); // new properties: { created, skipped }
  const [found, setFound] = useState(null); // update: { changes, notes, photoFiles, areaNames }
  const [picked, setPicked] = useState([]);
  const [withPhotos, setWithPhotos] = useState(true);
  const input = useRef(null);

  const addFiles = (chosen) => {
    const next = [...files, ...chosen];
    setError(next.length > MAX_FILES ? `At most ${MAX_FILES} files at a time. The rest were left out.` : null);
    setFiles(next.slice(0, MAX_FILES));
  };

  const run = async (label, fn) => {
    setBusy(label);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(errorText(err).join(' '));
    }
    setBusy('');
  };

  const read = (allowDuplicates = false) => run('read', async () => {
    const small = await Promise.all(files.map((f) => shrinkImage(f)));
    if (property) {
      const result = await propertyApi.aiRead(property._id, text, small);
      setFound(result);
      setPicked(result.changes.map((c) => c.field));
    } else {
      const result = await propertyApi.aiImport(text, small, allowDuplicates);
      setCreated(result);
      if (result.created.length) onDone();
    }
  });

  const photoCount = (found?.photoFiles || []).reduce((n, f) => n + f.count, 0);
  const addPhotos = withPhotos && photoCount > 0;

  const save = () => run('save', async () => {
    let updated = null;
    const done = [];
    if (picked.length) {
      updated = await propertyApi.update(property._id, Object.fromEntries(found.changes.filter((c) => picked.includes(c.field)).map((c) => [c.field, c.to])));
      done.push(`${picked.length} detail${picked.length === 1 ? '' : 's'} updated.`);
    }
    if (addPhotos) {
      try {
        const small = await Promise.all(found.photoFiles.map((f) => shrinkImage(files[f.file])));
        const res = await propertyApi.aiPhotos(property._id, small, found.photoFiles.map((f) => f.caption));
        updated = res.data;
        done.push(`${res.added} photo${res.added === 1 ? '' : 's'} added.`, ...res.errors);
      } catch (err) {
        if (!updated) throw err;
        done.push(`Photos were not added: ${errorText(err).join(' ')}`); // the details are already saved
      }
    }
    onDone(updated, done.join(' '));
    onClose();
  });

  const notReady = options && options.aiReady === false;
  const step = created ? 'created' : found ? 'review' : 'input';

  return (
    <Dialog open onClose={busy ? undefined : onClose} maxWidth="md" fullWidth>
      <DialogTitle>{property ? `Update ${property.code} with AI` : 'Add property with AI'}</DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {step === 'input' && (
          <>
            {notReady && <Alert severity="warning" sx={{ mb: 2 }}>AI is not set up for this business. An admin needs to choose Gemini or Claude in Lead Bot settings, AI tab, with an API key.</Alert>}
            <Typography variant="body2" sx={{ mb: 2 }}>
              {property
                ? 'Paste the new details, or upload a PDF or images. You will see every change before it is saved.'
                : 'Paste the details, or upload a PDF or images. Each property found is saved as a draft for you to check.'}
            </Typography>
            <TextField fullWidth multiline minRows={6} maxRows={16} label="Property details" value={text} onChange={(e) => setText(e.target.value)} disabled={Boolean(busy)}
              placeholder={property ? 'e.g. Price is now 82 lakh, possession after Diwali' : 'e.g. 3 BHK flat in Paldi, 1450 sq ft built-up, 7th floor, 85 lakh, semi furnished'} />
            <Box sx={{ mt: 2, p: 2, border: '1px dashed', borderColor: 'divider', borderRadius: 1 }}
              onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); if (!busy) addFiles(Array.from(e.dataTransfer.files)); }}>
              <input ref={input} type="file" hidden multiple accept={ACCEPT} onChange={(e) => { addFiles(Array.from(e.target.files)); e.target.value = ''; }} />
              <Button startIcon={<UploadFileOutlinedIcon />} disabled={Boolean(busy)} onClick={() => input.current.click()}>Choose PDF or images</Button>
              <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>Up to {MAX_FILES} files, 14 MB in total. Property photos are added to the property too.</Typography>
              {files.length > 0 && (
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1 }}>
                  {/* eslint-disable-next-line react/no-array-index-key */}
                  {files.map((f, i) => <Chip key={`${f.name}-${i}`} label={f.name} disabled={Boolean(busy)} onDelete={() => setFiles(files.filter((_, j) => j !== i))} sx={{ maxWidth: '100%' }} />)}
                </Box>
              )}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 1.5 }}>
              The text and files are sent to your AI provider (Gemini or Claude). Do not upload ID proofs or bank papers.
            </Typography>
          </>
        )}

        {step === 'created' && (
          <>
            {created.created.length > 0 && <Typography variant="subtitle1" sx={{ mb: 1 }}>{created.created.length} draft{created.created.length === 1 ? '' : 's'} added</Typography>}
            {created.created.map((p, i) => (
              <Box key={p._id}>
                {i > 0 && <Divider />}
                <Box sx={{ py: 1.5 }}>
                  <Link component={RouterLink} to={`/properties/${p._id}`} variant="subtitle2">{p.code}: {p.title}</Link>
                  <Typography variant="body2">{p.priceText}, {p.photoCount} photo{p.photoCount === 1 ? '' : 's'}</Typography>
                  {p.missing.length > 0 && <Typography variant="body2" color="warning.main">Before publishing: {p.missing.join(' ')}</Typography>}
                  <Notes notes={p.notes} />
                </Box>
              </Box>
            ))}
            {created.skipped.length > 0 && (
              <Alert severity="info" sx={{ mt: 1 }}>
                Already in your properties, so not added again:
                {created.skipped.map((s) => (
                  <Box key={`${s.code}-${s.title}`}>
                    {s._id ? <Link component={RouterLink} to={`/properties/${s._id}`}>{s.code}: {s.title}</Link> : `${s.code}: ${s.title}`}
                  </Box>
                ))}
                {created.created.length === 0 && 'To change one of them, open it and use Update with AI.'}
              </Alert>
            )}
          </>
        )}

        {step === 'review' && (
          <>
            {found.changes.length === 0 && photoCount === 0 && <Alert severity="info">Nothing new was found. The property already has these details.</Alert>}
            {found.notes.length > 0 && <Alert severity="warning" sx={{ mb: 2 }}>Please check<Notes notes={found.notes} /></Alert>}
            {found.changes.map((c) => (
              <Box key={c.field} sx={{ display: 'flex', gap: 1, py: 1, borderBottom: 1, borderColor: 'divider', alignItems: 'flex-start' }}>
                <Checkbox size="small" sx={{ mt: -0.5 }} checked={picked.includes(c.field)} disabled={Boolean(busy)}
                  inputProps={{ 'aria-label': `Change ${FIELD_LABELS[c.field] || c.field}` }}
                  onChange={(e) => setPicked(e.target.checked ? [...picked, c.field] : picked.filter((f) => f !== c.field))} />
                <Box sx={{ flex: 1, minWidth: 0, display: 'grid', gap: { xs: 0.5, sm: 2 }, gridTemplateColumns: { xs: '1fr', sm: '160px 1fr 1fr' } }}>
                  <Typography variant="subtitle2">{FIELD_LABELS[c.field] || c.field}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>Now: {showValue(c.field, c.from, options, found.areaNames)}</Typography>
                  <Typography variant="body2" sx={{ whiteSpace: 'pre-line', overflowWrap: 'anywhere' }}>New: {showValue(c.field, c.to, options, found.areaNames)}</Typography>
                </Box>
              </Box>
            ))}
            {photoCount > 0 && (
              <FormControlLabel sx={{ mt: 1 }} control={<Checkbox size="small" checked={withPhotos} disabled={Boolean(busy)} onChange={(e) => setWithPhotos(e.target.checked)} />}
                label={`Add ${photoCount} photo${photoCount === 1 ? '' : 's'} from the files`} />
            )}
          </>
        )}
        {busy === 'read' && <Typography variant="body2" color="text.secondary" sx={{ mt: 2 }} role="status">Reading the details. A long brochure can take a minute or two.</Typography>}
      </DialogContent>
      <DialogActions>
        {step === 'input' && (
          <>
            <Button onClick={onClose} disabled={Boolean(busy)}>Cancel</Button>
            <Button variant="contained" onClick={() => read()} disabled={Boolean(busy) || notReady || (!text.trim() && !files.length)}>
              {busy ? <CircularProgress size={20} color="inherit" /> : property ? 'Find changes' : 'Create drafts'}
            </Button>
          </>
        )}
        {step === 'created' && (
          <>
            {created.created.length === 0 && <Button onClick={() => read(true)} disabled={Boolean(busy)}>Add anyway</Button>}
            <Button variant="contained" onClick={onClose} disabled={Boolean(busy)}>Done</Button>
          </>
        )}
        {step === 'review' && (
          <>
            <Button onClick={() => setFound(null)} disabled={Boolean(busy)}>Back</Button>
            <Button variant="contained" onClick={save} disabled={Boolean(busy) || (!picked.length && !addPhotos)}>
              {busy ? <CircularProgress size={20} color="inherit" /> : 'Save changes'}
            </Button>
          </>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default AiPropertyDialog;
