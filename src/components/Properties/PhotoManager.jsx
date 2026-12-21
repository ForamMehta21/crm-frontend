// Photos, floor plans and private documents of a property: upload, order, cover photo, delete
import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Chip, CircularProgress, IconButton, InputBase, Link, MenuItem, Paper, Select, Tooltip, Typography } from '@mui/material';
import AddPhotoAlternateOutlinedIcon from '@mui/icons-material/AddPhotoAlternateOutlined';
import StarIcon from '@mui/icons-material/Star';
import StarBorderIcon from '@mui/icons-material/StarBorder';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import { errorText, propertyApi, shrinkImage } from '../../utils/properties';

const KINDS = [
  { kind: 'PHOTO', title: 'Photos', hint: 'The starred photo is the cover on the property page. Buyers see the photos grouped by room: choose the room under each photo, or leave it on Auto to use the caption.', accept: 'image/*' },
  { kind: 'FLOOR_PLAN', title: 'Floor plans', hint: 'Shown on the property page.', accept: 'image/*' },
  { kind: 'DOCUMENT', title: 'Private documents', hint: 'Index copy, tax bill, etc. Only your team sees these: never on the public property page.', accept: 'image/*,application/pdf' },
];

// Caption under a photo (shown under it on the property page); saved when the field loses focus
const Caption = ({ m, canEdit, onSave }) => {
  const [text, setText] = useState(m.caption || '');
  useEffect(() => setText(m.caption || ''), [m.caption]);
  if (!canEdit) return m.caption ? <Typography variant="caption" sx={{ display: 'block', px: 1, pt: 0.5 }}>{m.caption}</Typography> : null;
  return (
    <InputBase fullWidth value={text} placeholder="Add caption, e.g. Master bedroom" inputProps={{ maxLength: 80, 'aria-label': 'Caption' }}
      onChange={(e) => setText(e.target.value)}
      onBlur={() => { if (text.trim() !== (m.caption || '')) onSave(text.trim()); }}
      onKeyDown={(e) => { if (e.key === 'Enter') e.target.blur(); }}
      sx={{ px: 1, pt: 0.5, fontSize: 13, borderBottom: 1, borderColor: 'divider' }} />
  );
};

// Room of a photo. Auto = the room named in the caption
const RoomSelect = ({ m, rooms, canEdit, busy, onSave }) => {
  const label = (v) => rooms.find((r) => r.value === v)?.label;
  if (!canEdit) return m.room || m.guessedRoom ? <Typography variant="caption" color="text.secondary" sx={{ display: 'block', px: 1, pb: 0.5 }}>{label(m.room || m.guessedRoom)}</Typography> : null;
  return (
    <Select fullWidth variant="standard" disableUnderline displayEmpty value={m.room || ''} disabled={busy} onChange={(e) => onSave(e.target.value)}
      inputProps={{ 'aria-label': 'Room' }} sx={{ px: 1, fontSize: 13, color: m.room ? 'text.primary' : 'text.secondary' }}>
      <MenuItem value="">Auto{m.guessedRoom ? `: ${label(m.guessedRoom)}` : ''}</MenuItem>
      {rooms.map((r) => <MenuItem key={r.value} value={r.value}>{r.label}</MenuItem>)}
    </Select>
  );
};

const Tile = ({ m, index, count, rooms, canEdit, busy, onCover, onMove, onDelete, onCaption, onRoom }) => (
  <Paper variant="outlined" sx={{ position: 'relative', overflow: 'hidden', borderRadius: 2 }}>
    {m.mimeType === 'application/pdf' ? (
      <Link href={m.url} target="_blank" rel="noopener" underline="none" sx={{ display: 'grid', placeItems: 'center', height: 130, color: 'text.secondary', bgcolor: 'action.hover' }}>
        <Box sx={{ textAlign: 'center', px: 1 }}>
          <DescriptionOutlinedIcon sx={{ fontSize: 40 }} />
          <Typography variant="caption" sx={{ display: 'block', wordBreak: 'break-all' }}>{m.fileName || 'Document.pdf'}</Typography>
        </Box>
      </Link>
    ) : (
      <Link href={m.url} target="_blank" rel="noopener"><Box component="img" src={m.thumbUrl || m.url} alt={m.fileName || ''} loading="lazy" sx={{ display: 'block', width: '100%', height: 130, objectFit: 'cover' }} /></Link>
    )}
    {m.kind !== 'DOCUMENT' && <Caption m={m} canEdit={canEdit} onSave={onCaption} />}
    {m.kind === 'PHOTO' && rooms.length > 0 && <RoomSelect m={m} rooms={rooms} canEdit={canEdit} busy={busy} onSave={onRoom} />}
    {m.uploadedBy === 'OWNER' && <Chip size="small" label="Owner" sx={{ position: 'absolute', top: 6, left: 6, height: 20, fontSize: 11 }} />}
    {canEdit && (
      <Box sx={{ display: 'flex', alignItems: 'center', px: 0.5, bgcolor: 'background.paper' }}>
        {m.kind === 'PHOTO' && (
          <Tooltip title={m.isCover ? 'Cover photo' : 'Make cover photo'}>
            <span><IconButton size="small" disabled={busy || m.isCover} onClick={onCover} color={m.isCover ? 'warning' : 'default'}>{m.isCover ? <StarIcon fontSize="small" /> : <StarBorderIcon fontSize="small" />}</IconButton></span>
          </Tooltip>
        )}
        {m.kind !== 'DOCUMENT' && (
          <>
            <IconButton size="small" aria-label="Move left" disabled={busy || index === 0} onClick={() => onMove(-1)}><ChevronLeftIcon fontSize="small" /></IconButton>
            <IconButton size="small" aria-label="Move right" disabled={busy || index === count - 1} onClick={() => onMove(1)}><ChevronRightIcon fontSize="small" /></IconButton>
          </>
        )}
        <Box sx={{ flex: 1 }} />
        <Tooltip title="Delete"><span><IconButton size="small" color="error" disabled={busy} onClick={onDelete}><DeleteOutlineIcon fontSize="small" /></IconButton></span></Tooltip>
      </Box>
    )}
  </Paper>
);

const PhotoManager = ({ property, rooms = [], canEdit, onChange }) => {
  const [busy, setBusy] = useState('');
  const [message, setMessage] = useState(null);
  const inputs = useRef({});

  const run = async (key, fn) => {
    setBusy(key);
    setMessage(null);
    try {
      await fn();
    } catch (err) {
      setMessage({ severity: 'error', text: errorText(err).join(' ') });
    }
    setBusy('');
  };

  const upload = (kind, fileList) => run(`up-${kind}`, async () => {
    const files = await Promise.all(Array.from(fileList).map((f) => (f.type.startsWith('image/') ? shrinkImage(f) : f)));
    const r = await propertyApi.upload(property._id, files, kind);
    onChange(r.data);
    if (r.errors?.length) setMessage({ severity: 'warning', text: r.errors.join(' ') });
  });

  const list = (kind) => property.media.filter((m) => m.kind === kind);

  const move = (kind, index, dir) => run('move', async () => {
    const ids = list(kind).map((m) => m._id);
    const [x] = ids.splice(index, 1);
    ids.splice(index + dir, 0, x);
    onChange(await propertyApi.arrange(property._id, { order: ids }));
  });

  return (
    <Box>
      {message && <Alert severity={message.severity} sx={{ mb: 2 }} onClose={() => setMessage(null)}>{message.text}</Alert>}
      {KINDS.map(({ kind, title, hint, accept }) => {
        const items = list(kind);
        return (
          <Box key={kind} sx={{ mb: 3 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5, flexWrap: 'wrap' }}>
              {kind === 'DOCUMENT' && <LockOutlinedIcon fontSize="small" color="action" />}
              <Typography variant="subtitle1" fontWeight={600}>{title}</Typography>
              <Typography variant="body2" color="text.secondary">({items.length})</Typography>
              <Box sx={{ flex: 1 }} />
              {canEdit && (
                <>
                  <input hidden multiple type="file" accept={accept} ref={(el) => { inputs.current[kind] = el; }}
                    onChange={(e) => { if (e.target.files.length) upload(kind, e.target.files); e.target.value = ''; }} />
                  <Button size="small" variant="outlined" startIcon={busy === `up-${kind}` ? <CircularProgress size={16} /> : <AddPhotoAlternateOutlinedIcon />}
                    disabled={Boolean(busy)} onClick={() => inputs.current[kind]?.click()}>
                    {busy === `up-${kind}` ? 'Uploading…' : 'Upload'}
                  </Button>
                </>
              )}
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 1 }}>{hint}</Typography>
            {items.length === 0 ? (
              <Paper variant="outlined" sx={{ p: 3, textAlign: 'center', color: 'text.secondary', borderStyle: 'dashed' }}>
                <Typography variant="body2">Nothing yet.</Typography>
              </Paper>
            ) : (
              <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(170px, 1fr))', gap: 1.5 }}>
                {items.map((m, i) => (
                  <Tile key={m._id} m={m} index={i} count={items.length} rooms={rooms} canEdit={canEdit} busy={Boolean(busy)}
                    onCover={() => run('cover', async () => onChange(await propertyApi.arrange(property._id, { coverId: m._id })))}
                    onMove={(dir) => move(kind, i, dir)}
                    onCaption={(text) => run('caption', async () => onChange(await propertyApi.arrange(property._id, { captions: { [m._id]: text } })))}
                    onRoom={(room) => run('room', async () => onChange(await propertyApi.arrange(property._id, { rooms: { [m._id]: room } })))}
                    onDelete={() => { if (window.confirm('Delete this file?')) run('del', async () => onChange(await propertyApi.removeMedia(property._id, m._id))); }} />
                ))}
              </Box>
            )}
          </Box>
        );
      })}
    </Box>
  );
};

export default PhotoManager;
