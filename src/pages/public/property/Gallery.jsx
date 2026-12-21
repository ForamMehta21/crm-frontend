// Photos on the property page: the mosaic at the top (a swipe strip on phones), the photos by room, and the full-screen viewer
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Box, Button, Dialog, IconButton, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { GUTTER, LINE, MUTED, TEXT } from './ui';

const nameOf = (ph) => ph.caption || ph.roomLabel || '';
const openLabel = (ph, i) => (nameOf(ph) ? `Open photo: ${nameOf(ph)}` : `Open photo ${i + 1}`);

const tileSx = {
  position: 'relative', overflow: 'hidden', cursor: 'zoom-in', p: 0, border: 0, bgcolor: '#dfe3e6', display: 'block', width: '100%', height: '100%',
  '&:focus-visible': { outline: '3px solid', outlineColor: TEXT, outlineOffset: -3 },
  '& img': { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
};
const stripSx = { overflowX: 'auto', scrollSnapType: 'x mandatory', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } };

/** photos: the list being looked at; index: which one, -1 = closed */
export const Lightbox = ({ photos, index, onClose, onMove }) => {
  const ref = useRef(null);
  const touchX = useRef(null);
  const open = index >= 0 && Boolean(photos[index]);
  useEffect(() => { if (open) setTimeout(() => ref.current?.focus(), 0); }, [open]);
  const photo = photos[index];
  const arrow = { position: 'absolute', top: '45%', color: '#fff', bgcolor: 'rgba(0,0,0,.4)', '&:hover': { bgcolor: 'rgba(0,0,0,.65)' } };
  return (
    <Dialog open={open} onClose={onClose} fullScreen PaperProps={{ sx: { bgcolor: '#000' }, 'aria-label': 'Photos' }}>
      {photo && (
        <Box ref={ref} tabIndex={-1} sx={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', outline: 'none' }}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft') onMove(-1); if (e.key === 'ArrowRight') onMove(1); }}
          onTouchStart={(e) => { touchX.current = e.touches.length === 1 ? e.touches[0].clientX : null; }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = e.changedTouches[0].clientX - touchX.current;
            touchX.current = null;
            if (Math.abs(dx) > 50 && photos.length > 1) onMove(dx > 0 ? -1 : 1);
          }}>
          <Box sx={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', p: { xs: 0, md: 4 } }}>
            <Box component="img" src={photo.url} alt={nameOf(photo)} sx={{ maxWidth: '100%', maxHeight: '100%', minHeight: 0, objectFit: 'contain' }} />
          </Box>
          <Box sx={{ color: '#fff', textAlign: 'center', px: 2, py: 1.5 }}>
            {nameOf(photo) && <Typography variant="body2">{nameOf(photo)}</Typography>}
            <Typography variant="caption" sx={{ opacity: 0.7 }}>{index + 1} of {photos.length}</Typography>
          </Box>
          <IconButton aria-label="Close photos" onClick={onClose} sx={{ position: 'absolute', top: 8, right: 8, color: '#fff', bgcolor: 'rgba(0,0,0,.4)' }}><CloseIcon /></IconButton>
          {photos.length > 1 && (
            <>
              <IconButton aria-label="Previous photo" onClick={() => onMove(-1)} sx={{ ...arrow, left: 8 }}><ChevronLeftIcon /></IconButton>
              <IconButton aria-label="Next photo" onClick={() => onMove(1)} sx={{ ...arrow, right: 8 }}><ChevronRightIcon /></IconButton>
            </>
          )}
        </Box>
      )}
    </Dialog>
  );
};

/** Top of the page. Desktop: one large photo and up to four small ones. Phone: full-width photos to swipe. */
export const TopPhotos = ({ photos, onOpen }) => {
  const [at, setAt] = useState(0);
  if (!photos.length) return null;
  const small = photos.length >= 5 ? 4 : photos.length >= 3 ? 2 : photos.length - 1; // counts that fill the mosaic exactly
  const columns = small === 4 ? '2fr 1fr 1fr' : small ? '2fr 1fr' : '1fr';
  const rows = small > 1 ? '1fr 1fr' : '1fr';
  return (
    <>
      <Box sx={{ display: { xs: 'none', md: 'block' }, maxWidth: 'lg', mx: 'auto', px: GUTTER, pt: 2.5 }}>
        <Box sx={{ position: 'relative', display: 'grid', gridTemplateColumns: columns, gridTemplateRows: rows, gap: 1, height: 'min(60vh, 500px)', borderRadius: '14px', overflow: 'hidden' }}>
          {photos.slice(0, small + 1).map((ph, i) => (
            <Box component="button" type="button" key={ph.url} onClick={() => onOpen(i)} aria-label={openLabel(ph, i)}
              sx={{ ...tileSx, minHeight: 0, ...(i === 0 ? { gridRow: '1 / -1' } : {}) }}>
              <img src={ph.url} alt="" />
            </Box>
          ))}
          {photos.length > small + 1 && (
            <Button onClick={() => onOpen(0)} startIcon={<PhotoLibraryOutlinedIcon />}
              sx={{ position: 'absolute', right: 14, bottom: 14, bgcolor: '#fff', color: TEXT, fontWeight: 600, px: 2, boxShadow: '0 2px 10px rgba(0,0,0,.25)', '&:hover': { bgcolor: '#f1f3f4' } }}>
              All {photos.length} photos
            </Button>
          )}
        </Box>
      </Box>

      <Box sx={{ display: { xs: 'block', md: 'none' }, position: 'relative' }}>
        <Box sx={{ display: 'flex', ...stripSx }} onScroll={(e) => setAt(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}>
          {photos.map((ph, i) => (
            <Box key={ph.url} sx={{ flex: '0 0 100%', scrollSnapAlign: 'start', aspectRatio: '4 / 3' }}>
              <Box component="button" type="button" onClick={() => onOpen(i)} aria-label={openLabel(ph, i)} sx={tileSx}>
                <img src={ph.url} alt="" loading={i ? 'lazy' : 'eager'} />
              </Box>
            </Box>
          ))}
        </Box>
        {photos.length > 1 && (
          <Box sx={{ position: 'absolute', right: 12, bottom: 12, bgcolor: 'rgba(0,0,0,.6)', color: '#fff', borderRadius: 99, px: 1.25, py: 0.4, fontSize: 13, fontWeight: 600, pointerEvents: 'none' }}>
            {Math.min(at, photos.length - 1) + 1} / {photos.length}
          </Box>
        )}
      </Box>
    </>
  );
};

/** [{ key, label, photos }] in the order the rooms first appear; photos without a room come last. */
const roomsOf = (photos) => {
  const groups = new Map();
  photos.forEach((ph) => {
    const key = ph.room || 'OTHER';
    if (!groups.has(key)) groups.set(key, { key, label: ph.roomLabel || 'More photos', photos: [] });
    groups.get(key).photos.push(ph);
  });
  return [...groups.values()].sort((a, b) => (a.key === 'OTHER') - (b.key === 'OTHER'));
};

export const hasRooms = (photos) => photos.some((ph) => ph.room);

/** Room buttons with their photos. onOpen(list, index) opens the viewer on the photos of that room. */
export const RoomPhotos = ({ photos, color, onOpen, onPick }) => {
  const rooms = useMemo(() => roomsOf(photos), [photos]);
  const [picked, setPicked] = useState('ALL');
  const tabs = rooms.length > 1 ? [{ key: 'ALL', label: 'All', photos: rooms.flatMap((r) => r.photos) }, ...rooms] : rooms;
  const current = tabs.find((t) => t.key === picked) || tabs[0];
  return (
    <>
      {tabs.length > 1 && (
        <Box sx={{ display: 'flex', gap: 1, mb: 2, pb: 0.5, mx: { xs: -2, md: 0 }, px: { xs: 2, md: 0 }, flexWrap: { md: 'wrap' }, ...stripSx, scrollSnapType: 'none' }}>
          {tabs.map((t) => {
            const on = t.key === current.key;
            return (
              <Box component="button" type="button" key={t.key} aria-pressed={on} onClick={() => { setPicked(t.key); onPick?.(); }}
                sx={{
                  flexShrink: 0, font: 'inherit', fontSize: 14.5, fontWeight: 600, cursor: 'pointer', borderRadius: 99, px: 1.75, minHeight: 40, border: '1px solid',
                  borderColor: on ? color : LINE, bgcolor: on ? color : '#fff', color: on ? '#fff' : TEXT,
                  '&:focus-visible': { outline: `3px solid ${TEXT}`, outlineOffset: 2 },
                }}>
                {t.label} <Box component="span" sx={{ opacity: 0.75, fontWeight: 500 }}>{t.photos.length}</Box>
              </Box>
            );
          })}
        </Box>
      )}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr 1fr', sm: 'repeat(3, 1fr)' }, gap: { xs: 1.25, md: 1.5 } }}>
        {current.photos.map((ph, i) => (
          <Box key={ph.url} sx={{ minWidth: 0 }}>
            <Box component="button" type="button" onClick={() => onOpen(current.photos, i)} aria-label={openLabel(ph, i)} sx={{ ...tileSx, height: 'auto', aspectRatio: '4 / 3', borderRadius: '10px' }}>
              <img src={ph.thumbUrl || ph.url} alt="" loading="lazy" />
            </Box>
            {ph.caption && <Typography sx={{ fontSize: 13, color: MUTED, mt: 0.75, lineHeight: 1.35 }}>{ph.caption}</Typography>}
          </Box>
        ))}
      </Box>
    </>
  );
};
