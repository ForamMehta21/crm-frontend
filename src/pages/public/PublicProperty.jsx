// Property page buyers open. No login.
//   mode "open":  /p/:slug   published page anyone with the link can see
//   mode "share": /s/:token  private link for one person: password first, expires
// No PDF: the page itself is what we share, and its enquiry form creates a buyer lead in the CRM.
import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import {
  Alert, Box, Button, CircularProgress, Container, Dialog, Grid, IconButton, Paper, TextField, Typography,
} from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import CallIcon from '@mui/icons-material/Call';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import LockOutlinedIcon from '@mui/icons-material/LockOutlined';
import CloseIcon from '@mui/icons-material/Close';
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
import ChevronRightIcon from '@mui/icons-material/ChevronRight';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CheckIcon from '@mui/icons-material/Check';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import { errorText, formatDate, publicPropertyApi, whatsappLink } from '../../utils/properties';

const Header = ({ business }) => (
  <Box sx={{ bgcolor: business?.color || '#1F4E79', color: '#fff', px: 2, py: 1.5 }}>
    <Container maxWidth="md" disableGutters sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
      {business?.logoUrl && <Box component="img" src={business.logoUrl} alt="" sx={{ height: 32, maxWidth: 140, objectFit: 'contain' }} />}
      <Box>
        <Typography fontWeight={700} lineHeight={1.2}>{business?.name || ''}</Typography>
        {business?.tagline && <Typography variant="caption" sx={{ opacity: 0.85 }}>{business.tagline}</Typography>}
      </Box>
    </Container>
  </Box>
);

const Centered = ({ business, children }) => (
  <Box sx={{ minHeight: '100vh', bgcolor: 'grey.100' }}>
    <Header business={business} />
    <Container maxWidth="xs" sx={{ py: 4 }}>{children}</Container>
  </Box>
);

// ---------------------------------------------------------------- look

const FONT_DISPLAY = '"Plus Jakarta Sans", "Inter", system-ui, sans-serif';
const PAGE = '#F3F5F6';
const TEXT = '#17212B';
const MUTED = '#5A6573';
const LINE = '#E2E6EA';
const BRASS = '#C9A04F'; // the price, and nothing else
const GUTTER = { xs: 2, sm: 3, lg: 4 }; // the app theme turns container gutters off

/** The brand colour mixed towards black (amount 0–1), for bands and gradients. */
const shade = (hex, amount) => {
  const n = parseInt(String(hex || '#1F4E79').replace('#', ''), 16);
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => Math.round(v * (1 - amount)));
  return `rgb(${c.join(',')})`;
};

const SectionTitle = ({ children }) => (
  <Typography component="h2" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: { xs: 20, md: 23 }, letterSpacing: '-0.015em', color: TEXT, mb: 2 }}>
    {children}
  </Typography>
);

const Section = ({ title, children, id }) => (
  <Box component="section" id={id} sx={{ mt: { xs: 5, md: 7 }, scrollMarginTop: 16 }}>
    {title && <SectionTitle>{title}</SectionTitle>}
    {children}
  </Box>
);

// ---------------------------------------------------------------- photos

const Lightbox = ({ photos, index, onClose, onMove }) => {
  const ref = React.useRef(null);
  useEffect(() => { if (index >= 0) setTimeout(() => ref.current?.focus(), 0); }, [index]);
  const photo = photos[index];
  return (
    <Dialog open={index >= 0} onClose={onClose} fullScreen PaperProps={{ sx: { bgcolor: '#000' } }}>
      {photo && (
        <Box ref={ref} tabIndex={-1} sx={{ position: 'relative', height: '100%', display: 'flex', flexDirection: 'column', outline: 'none' }}
          onKeyDown={(e) => { if (e.key === 'ArrowLeft') onMove(-1); if (e.key === 'ArrowRight') onMove(1); }}>
          <Box sx={{ flex: 1, minHeight: 0, display: 'grid', placeItems: 'center', p: { xs: 0, md: 4 } }}>
            <Box component="img" src={photo.url} alt={photo.caption || ''} sx={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
          </Box>
          <Box sx={{ color: '#fff', textAlign: 'center', px: 2, py: 1.5 }}>
            {photo.caption && <Typography variant="body2">{photo.caption}</Typography>}
            <Typography variant="caption" sx={{ opacity: 0.6 }}>{index + 1} of {photos.length}</Typography>
          </Box>
          <IconButton aria-label="Close photos" onClick={onClose} sx={{ position: 'absolute', top: 8, right: 8, color: '#fff' }}><CloseIcon /></IconButton>
          {photos.length > 1 && (
            <>
              <IconButton aria-label="Previous photo" onClick={() => onMove(-1)} sx={{ position: 'absolute', left: 8, top: '45%', color: '#fff', bgcolor: 'rgba(255,255,255,.14)', '&:hover': { bgcolor: 'rgba(255,255,255,.25)' } }}><ChevronLeftIcon /></IconButton>
              <IconButton aria-label="Next photo" onClick={() => onMove(1)} sx={{ position: 'absolute', right: 8, top: '45%', color: '#fff', bgcolor: 'rgba(255,255,255,.14)', '&:hover': { bgcolor: 'rgba(255,255,255,.25)' } }}><ChevronRightIcon /></IconButton>
            </>
          )}
        </Box>
      )}
    </Dialog>
  );
};

const tileSx = {
  position: 'relative', overflow: 'hidden', borderRadius: '10px', cursor: 'zoom-in', p: 0, border: 0, bgcolor: '#dfe3e6', display: 'block', width: '100%',
  '&:focus-visible': { outline: '3px solid', outlineColor: TEXT, outlineOffset: 2 },
  '& img': { width: '100%', height: '100%', objectFit: 'cover', display: 'block' },
};

/**
 * Desktop: a mosaic, first photo large. Phone: a swipeable strip with captions.
 * The cover is already the hero, so the gallery starts at the second photo (onOpen gets the index in `photos`).
 */
const PhotoGallery = ({ photos: all, onOpen: openAt }) => {
  const photos = all.slice(1);
  if (!photos.length) return null;
  const onOpen = (i) => openAt(i + 1);
  const shown = photos.slice(0, 5); // one large + four small fills the mosaic exactly
  const more = photos.length - shown.length;
  return (
    <>
      <Box sx={{ display: { xs: 'none', md: 'grid' }, gridTemplateColumns: 'repeat(4, 1fr)', gridAutoRows: 170, gap: 1.25 }}>
        {shown.map((ph, i) => (
          <Box component="button" type="button" key={ph.url} onClick={() => onOpen(i)} aria-label={ph.caption ? `Open photo: ${ph.caption}` : `Open photo ${i + 1}`}
            sx={{ ...tileSx, ...(i === 0 ? { gridColumn: 'span 2', gridRow: 'span 2' } : {}) }}>
            <img src={i === 0 ? ph.url : ph.thumbUrl || ph.url} alt="" loading="lazy" />
            {ph.caption && (
              <Typography component="span" sx={{ position: 'absolute', left: 0, right: 0, bottom: 0, px: 1.25, pt: 3, pb: 0.9, fontSize: 12.5, lineHeight: 1.3, color: '#fff', textAlign: 'left', background: 'linear-gradient(to top, rgba(0,0,0,.62), transparent)' }}>
                {ph.caption}
              </Typography>
            )}
            {i === shown.length - 1 && more > 0 && (
              <Box component="span" sx={{ position: 'absolute', inset: 0, bgcolor: 'rgba(15,22,30,.58)', color: '#fff', display: 'grid', placeItems: 'center', fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 18 }}>
                {more} more
              </Box>
            )}
          </Box>
        ))}
      </Box>
      <Box sx={{ display: { xs: 'flex', md: 'none' }, gap: 1.25, overflowX: 'auto', scrollSnapType: 'x mandatory', scrollPaddingInline: '16px', mx: -2, px: 2, pb: 1, scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
        {photos.map((ph, i) => (
          <Box key={ph.url} sx={{ flex: '0 0 78%', scrollSnapAlign: 'start' }}>
            <Box component="button" type="button" onClick={() => onOpen(i)} aria-label={ph.caption ? `Open photo: ${ph.caption}` : `Open photo ${i + 1}`} sx={{ ...tileSx, aspectRatio: '4 / 3' }}>
              <img src={ph.thumbUrl || ph.url} alt="" loading="lazy" />
            </Box>
            {ph.caption && <Typography sx={{ fontSize: 13, color: MUTED, mt: 0.75 }}>{ph.caption}</Typography>}
          </Box>
        ))}
      </Box>
    </>
  );
};

const EnquiryForm = ({ onSend, askContact, sent, color }) => {
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (sent) {
    return <Alert icon={<CheckCircleOutlineIcon />} severity="success">Thank you! We will contact you soon.</Alert>;
  }
  const send = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onSend(f);
    } catch (err) {
      setError(errorText(err).join(' '));
    }
    setBusy(false);
  };
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Box component="form" onSubmit={send}>
      <Grid container spacing={1.5}>
        {askContact && (
          <>
            <Grid item xs={12}><TextField fullWidth size="small" required label="Your name" value={f.name} onChange={set('name')} /></Grid>
            <Grid item xs={12}><TextField fullWidth size="small" required label="Mobile number" value={f.phone} onChange={set('phone')} inputProps={{ inputMode: 'tel' }} /></Grid>
            <Grid item xs={12}><TextField fullWidth size="small" label="Email (optional)" type="email" value={f.email} onChange={set('email')} /></Grid>
          </>
        )}
        <Grid item xs={12}>
          <TextField fullWidth size="small" multiline minRows={2} label="Message (optional)" value={f.message} onChange={set('message')} placeholder="I would like to visit this weekend" />
        </Grid>
        {error && <Grid item xs={12}><Alert severity="error">{error}</Alert></Grid>}
        <Grid item xs={12}>
          <Button fullWidth type="submit" variant="contained" disabled={busy} sx={color ? { bgcolor: color, py: 1.1, fontWeight: 600, '&:hover': { bgcolor: color, filter: 'brightness(.9)' } } : undefined}>{busy ? <CircularProgress size={20} color="inherit" /> : "I'm interested"}</Button>
        </Grid>
      </Grid>
    </Box>
  );
};

const ContactButtons = ({ agent, waText, dense = false }) => (
  <Box sx={{ display: 'flex', gap: 1, flexDirection: dense ? 'row' : { xs: 'column', sm: 'row' } }}>
    {agent.whatsapp && (
      <Button fullWidth variant="contained" startIcon={<WhatsAppIcon />} href={whatsappLink(agent.whatsapp, waText)} target="_blank" rel="noreferrer"
        sx={{ bgcolor: '#1E8E4E', '&:hover': { bgcolor: '#17773F' }, py: 1.1, fontWeight: 600 }}>
        WhatsApp
      </Button>
    )}
    {agent.phone && (
      <Button fullWidth variant="outlined" startIcon={<CallIcon />} href={`tel:${agent.phone}`} sx={{ py: 1.1, fontWeight: 600, color: 'inherit', borderColor: 'currentColor' }}>
        Call
      </Button>
    )}
  </Box>
);

const Hero = ({ p, cover, color, onOpenPhotos }) => {
  const deep = shade(color, 0.55);
  return (
    <Box component="header" sx={{ position: 'relative', color: '#fff', bgcolor: deep, overflow: 'hidden', height: cover ? { xs: 'min(64vh, 560px)', md: 'min(78vh, 720px)' } : 'auto', minHeight: { xs: 340, md: 420 }, display: 'flex' }}>
      {cover && (
        <Box component="img" src={cover.url} alt={cover.caption || ''}
          sx={{
            position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover',
            animation: 'heroSettle 1.6s cubic-bezier(.2,.7,.2,1) both',
            '@keyframes heroSettle': { from: { transform: 'scale(1.06)' }, to: { transform: 'scale(1)' } },
            '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
          }} />
      )}
      <Box sx={{ position: 'absolute', inset: 0, background: `linear-gradient(to bottom, rgba(0,0,0,.45) 0%, rgba(0,0,0,0) 22%), linear-gradient(to top, ${deep} 0%, rgba(0,0,0,.35) 38%, rgba(0,0,0,0) 62%)` }} />

      <Container maxWidth="lg" sx={{ px: GUTTER, position: 'relative', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', py: { xs: 2, md: 3 } }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
          {p.business?.logoUrl && <Box component="img" src={p.business.logoUrl} alt="" sx={{ height: 36, maxWidth: 150, objectFit: 'contain', bgcolor: 'rgba(255,255,255,.92)', borderRadius: 1, p: 0.5 }} />}
          <Box sx={{ minWidth: 0 }}>
            <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, lineHeight: 1.2 }}>{p.business?.name}</Typography>
            {p.business?.tagline && <Typography sx={{ fontSize: 12.5, opacity: 0.85 }}>{p.business.tagline}</Typography>}
          </Box>
          {(p.photos || []).length > 1 && (
            <Button size="small" onClick={onOpenPhotos} startIcon={<PhotoLibraryOutlinedIcon />}
              sx={{ ml: 'auto', color: '#fff', bgcolor: 'rgba(0,0,0,.38)', backdropFilter: 'blur(6px)', borderRadius: 99, px: 1.75, '&:hover': { bgcolor: 'rgba(0,0,0,.55)' } }}>
              {p.photos.length} photos
            </Button>
          )}
        </Box>

        <Box sx={{ pb: { xs: 3, md: 5 }, maxWidth: 860 }}>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.5 }}>
            <Box component="span" sx={{ bgcolor: BRASS, color: '#1d1608', fontWeight: 700, fontSize: 13, px: 1.25, py: 0.4, borderRadius: '6px' }}>{p.listingLabel}</Box>
            {p.isNewScheme && <Box component="span" sx={{ border: '1px solid rgba(255,255,255,.7)', fontWeight: 600, fontSize: 13, px: 1.25, py: 0.3, borderRadius: '6px' }}>New scheme</Box>}
          </Box>
          <Typography component="h1" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1.04, fontSize: { xs: 'clamp(30px, 8.5vw, 40px)', md: 'clamp(42px, 4.6vw, 60px)' }, textWrap: 'balance', textShadow: '0 2px 24px rgba(0,0,0,.25)' }}>
            {p.title}
          </Typography>
          {(p.location?.place || p.location?.city) && (
            <Typography sx={{ mt: 1.25, fontSize: { xs: 16, md: 18 }, opacity: 0.92, display: 'flex', alignItems: 'center', gap: 0.5 }}>
              <PlaceOutlinedIcon sx={{ fontSize: 20 }} />
              {[p.location.place, p.location.city].filter(Boolean).join(', ')}
            </Typography>
          )}
        </Box>
      </Container>
    </Box>
  );
};

/** The brochure's facts band: price, size, furnishing, age. */
const StatsBand = ({ stats, color }) => {
  if (!stats?.length) return null;
  const xsCols = stats.length === 3 ? 3 : 2; // three facts fit one row on a phone
  return (
    <Box sx={{ bgcolor: shade(color, 0.55), color: '#fff' }}>
      <Container maxWidth="lg" sx={{ px: GUTTER }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: `repeat(${xsCols}, 1fr)`, md: `repeat(${stats.length}, 1fr)` }, borderTop: '1px solid rgba(255,255,255,.16)' }}>
          {stats.map((s, i) => (
            <Box key={s.label} sx={{
              py: { xs: 2, md: 2.75 }, pl: { xs: i % xsCols ? (xsCols === 3 ? 1.5 : 2) : 0, md: i ? 3 : 0 }, pr: { xs: 1, md: 2 },
              borderLeft: { xs: i % xsCols ? '1px solid rgba(255,255,255,.16)' : 0, md: i ? '1px solid rgba(255,255,255,.16)' : 0 },
              borderTop: { xs: i >= xsCols ? '1px solid rgba(255,255,255,.16)' : 0, md: 0 },
            }}>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, letterSpacing: '-0.02em', fontSize: { xs: stats.length === 3 ? 19 : 22, md: 30 }, lineHeight: 1.1, color: i === 0 ? BRASS : '#fff', whiteSpace: 'nowrap' }}>{s.value}</Typography>
              <Typography sx={{ fontSize: 13.5, opacity: 0.75, mt: 0.5 }}>{s.label}</Typography>
            </Box>
          ))}
        </Box>
      </Container>
    </Box>
  );
};

const CheckList = ({ items, color }) => (
  <Box component="ul" sx={{ listStyle: 'none', m: 0, p: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 4, rowGap: 1.5 }}>
    {items.map((x) => (
      <Box component="li" key={x} sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start' }}>
        <CheckIcon sx={{ fontSize: 18, color, mt: '2px', flexShrink: 0 }} />
        <Typography sx={{ fontSize: 15, color: TEXT, lineHeight: 1.5 }}>{x}</Typography>
      </Box>
    ))}
  </Box>
);

const PropertyView = ({ p, onEnquiry, askContact, notice }) => {
  const [sent, setSent] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(-1);
  const color = /^#[0-9a-fA-F]{6}$/.test(p.business?.color || '') ? p.business.color : '#1F4E79';
  const agent = p.agent || {};
  const photos = p.photos || [];
  const waText = `Hi, I am interested in ${p.title} (${p.code}).`;
  const showBar = Boolean(agent.phone) || p.available;
  const toForm = () => document.getElementById('enquire')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  const movePhoto = (d) => setPhotoIndex((i) => (i + d + photos.length) % photos.length);
  const [lead, ...rest] = String(p.description || '').split(/\n\s*\n/);

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: PAGE, color: TEXT, pb: { xs: showBar ? 10 : 0, md: 0 } }}>
      <Hero p={p} cover={photos[0]} color={color} onOpenPhotos={() => setPhotoIndex(0)} />
      <StatsBand stats={p.stats} color={color} />

      <Container maxWidth="lg" sx={{ px: GUTTER, pt: { xs: 3, md: 5 }, pb: { xs: 5, md: 8 } }}>
        {notice && <Alert severity="info" sx={{ mb: 2 }}>{notice}</Alert>}
        {!p.available && (
          <Alert severity="warning" sx={{ mb: 2 }}>
            This property is {p.status === 'RENTED' ? 'rented out' : p.status === 'SOLD' ? 'sold' : 'no longer available'}. Contact us for similar properties.
          </Alert>
        )}

        <Grid container spacing={{ xs: 0, md: 6 }}>
          <Grid item xs={12} md={8} sx={{ minWidth: 0 }}>
            {p.scheme?.offer && (
              <Box sx={{ borderLeft: `4px solid ${BRASS}`, bgcolor: '#fff', borderRadius: '0 10px 10px 0', px: 2.5, py: 1.75, mb: 4 }}>
                <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Launch offer</Typography>
                <Typography sx={{ fontSize: 15, color: MUTED }}>{p.scheme.offer}</Typography>
              </Box>
            )}

            {lead && (
              <Box component="section">
                <Typography sx={{ fontSize: { xs: 18, md: 21 }, lineHeight: 1.55, color: TEXT, maxWidth: '62ch', fontWeight: 400 }}>{lead}</Typography>
                {rest.map((para) => (
                  <Typography key={para.slice(0, 40)} sx={{ mt: 2, fontSize: 15.5, lineHeight: 1.7, color: MUTED, maxWidth: '68ch', whiteSpace: 'pre-line' }}>{para}</Typography>
                ))}
              </Box>
            )}

            {photos.length > 1 && (
              <Section title="Inside the home">
                <PhotoGallery photos={photos} onOpen={setPhotoIndex} />
              </Section>
            )}

            {p.scheme?.unitPlans?.length > 0 && (
              <Section title="Unit plans">
                <Box sx={{ bgcolor: '#fff', borderRadius: '12px', border: `1px solid ${LINE}`, overflow: 'hidden' }}>
                  {p.scheme.unitPlans.map((u, i) => (
                    // eslint-disable-next-line react/no-array-index-key
                    <Box key={i} sx={{ display: 'grid', gridTemplateColumns: '1.2fr 1fr 1fr', alignItems: 'baseline', gap: 2, px: 2.5, py: 1.75, borderTop: i ? `1px solid ${LINE}` : 0 }}>
                      <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: 17 }}>{u.config}</Typography>
                      <Typography sx={{ color: MUTED, fontSize: 15 }}>{u.area || 'Area on request'}</Typography>
                      <Typography sx={{ fontWeight: 700, fontSize: 16, textAlign: 'right', color }}>{u.priceText}</Typography>
                    </Box>
                  ))}
                </Box>
              </Section>
            )}

            {p.details?.length > 0 && (
              <Section title="Home details">
                <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 5 }}>
                  {p.details.filter((d) => d.label !== 'Price').map((d) => (
                    <Box key={d.label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.25, borderBottom: `1px solid ${LINE}` }}>
                      <Typography component="dt" sx={{ color: MUTED, fontSize: 15 }}>{d.label}</Typography>
                      <Typography component="dd" sx={{ m: 0, fontWeight: 600, fontSize: 15, textAlign: 'right' }}>{d.value}</Typography>
                    </Box>
                  ))}
                </Box>
              </Section>
            )}

            {p.inclusions?.length > 0 && (
              <Section title="What comes with the home">
                <CheckList items={p.inclusions} color={color} />
              </Section>
            )}

            {p.amenities?.length > 0 && (
              <Section title="Building and amenities">
                <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                  {p.amenities.map((a) => (
                    <Box key={a} component="span" sx={{ bgcolor: '#fff', border: `1px solid ${LINE}`, borderRadius: 99, px: 1.75, py: 0.75, fontSize: 14.5 }}>{a}</Box>
                  ))}
                </Box>
              </Section>
            )}

            {p.nearby?.length > 0 && (
              <Section title="In the neighbourhood">
                <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: { xs: 3, sm: 4 } }}>
                  {p.nearby.map((g) => (
                    <Box key={g.category}>
                      <Typography sx={{ fontWeight: 700, fontSize: 15, color, mb: 0.75 }}>{g.label}</Typography>
                      {g.places.map((pl) => (
                        <Box key={`${pl.name}-${pl.distance}`} sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 2, py: 0.9, borderBottom: `1px solid ${LINE}` }}>
                          <Typography sx={{ fontSize: 15 }}>
                            {pl.name}
                            {pl.tag && <Box component="span" sx={{ ml: 1, fontSize: 12, color: MUTED, border: `1px solid ${LINE}`, borderRadius: '4px', px: 0.6, py: 0.1, whiteSpace: 'nowrap' }}>{pl.tag}</Box>}
                          </Typography>
                          {pl.distance && <Typography sx={{ fontSize: 14.5, fontWeight: 600, whiteSpace: 'nowrap' }}>{pl.distance}</Typography>}
                        </Box>
                      ))}
                    </Box>
                  ))}
                </Box>
              </Section>
            )}

            {p.floorPlans?.length > 0 && (
              <Section title="Floor plan">
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: p.floorPlans.length > 1 ? '1fr 1fr' : '1fr' } }}>
                  {p.floorPlans.map((f) => (
                    <Box key={f.url} component="a" href={f.url} target="_blank" rel="noreferrer" sx={{ display: 'block', bgcolor: '#fff', border: `1px solid ${LINE}`, borderRadius: '12px', p: 1.5 }}>
                      <Box component="img" src={f.url} alt={f.caption || 'Floor plan'} sx={{ width: '100%', display: 'block' }} />
                    </Box>
                  ))}
                </Box>
              </Section>
            )}
          </Grid>

          <Grid item xs={12} md={4} sx={{ minWidth: 0 }}>
            <Box sx={{ position: { md: 'sticky' }, top: 24, mt: { xs: 5, md: 0 } }}>
              <Box id="enquire" sx={{ bgcolor: '#fff', borderRadius: '14px', border: `1px solid ${LINE}`, boxShadow: '0 18px 40px -24px rgba(23,33,43,.35)', overflow: 'hidden', scrollMarginTop: 16 }}>
                <Box sx={{ px: 2.75, pt: 2.5, pb: 2.25, borderBottom: `1px solid ${LINE}` }}>
                  <Typography sx={{ color: MUTED, fontSize: 14 }}>{p.isNewScheme ? 'Starting price' : p.listingType === 'RENT' ? 'Rent' : 'Asking price'}</Typography>
                  <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 32, letterSpacing: '-0.02em', lineHeight: 1.15 }}>{p.priceText}</Typography>
                  <Typography sx={{ color: MUTED, fontSize: 13, mt: 0.25 }}>Ref. {p.code}</Typography>
                  {(agent.phone || agent.whatsapp) && (
                    <Box sx={{ display: { xs: 'none', md: 'block' }, mt: 2, color: TEXT }}>
                      <ContactButtons agent={agent} waText={waText} dense />
                    </Box>
                  )}
                </Box>
                {p.available && (
                  <Box sx={{ px: 2.75, py: 2.5 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Book a visit</Typography>
                    <Typography sx={{ color: MUTED, fontSize: 14, mb: 1.75 }}>Leave your number and {agent.name || 'we'} will call you back.</Typography>
                    <EnquiryForm askContact={askContact} sent={sent} color={color} onSend={async (f) => { await onEnquiry(f); setSent(true); }} />
                  </Box>
                )}
              </Box>
            </Box>
          </Grid>
        </Grid>
      </Container>

      {(agent.phone || p.business?.address) && (
        <Box sx={{ bgcolor: shade(color, 0.55), color: '#fff' }}>
          <Container maxWidth="lg" sx={{ px: GUTTER, py: { xs: 4, md: 5 }, display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.3fr 1fr' }, gap: 3, alignItems: 'center' }}>
            <Box>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: { xs: 24, md: 30 }, letterSpacing: '-0.02em', lineHeight: 1.15 }}>See it in person</Typography>
              <Typography sx={{ opacity: 0.8, mt: 0.75, fontSize: 15.5 }}>
                {p.business?.name}{agent.phone ? `, ${agent.phone}` : ''}
              </Typography>
              {p.business?.address && <Typography sx={{ opacity: 0.65, mt: 0.25, fontSize: 14 }}>{p.business.address}</Typography>}
            </Box>
            {(agent.phone || agent.whatsapp) && <Box sx={{ color: '#fff' }}><ContactButtons agent={agent} waText={waText} /></Box>}
          </Container>
        </Box>
      )}

      <Container maxWidth="lg" sx={{ px: GUTTER, py: 3 }}>
        <Typography sx={{ fontSize: 12.5, color: MUTED, maxWidth: '90ch', lineHeight: 1.6 }}>
          {p.business?.footer || 'Details as provided by the owner. The exact address is shared on enquiry. Buyers should verify title, documents, area and dues independently.'}
          {p.business?.email ? ` ${p.business.email}` : ''}
        </Typography>
      </Container>

      {showBar && (
        <Box sx={{ position: 'fixed', left: 0, right: 0, bottom: 0, p: 1.25, display: { xs: 'flex', md: 'none' }, gap: 1, zIndex: 10, bgcolor: 'rgba(255,255,255,.96)', backdropFilter: 'blur(8px)', borderTop: `1px solid ${LINE}` }}>
          {p.available && !sent && <Button fullWidth variant="contained" startIcon={<MailOutlineIcon />} onClick={toForm} sx={{ bgcolor: color, '&:hover': { bgcolor: shade(color, 0.2) } }}>Enquire</Button>}
          {agent.whatsapp && <Button fullWidth variant="contained" startIcon={<WhatsAppIcon />} href={whatsappLink(agent.whatsapp, waText)} target="_blank" rel="noreferrer" sx={{ bgcolor: '#1E8E4E', '&:hover': { bgcolor: '#17773F' } }}>WhatsApp</Button>}
          {agent.phone && <Button fullWidth variant="outlined" startIcon={<CallIcon />} href={`tel:${agent.phone}`} sx={{ color: TEXT, borderColor: LINE }}>Call</Button>}
        </Box>
      )}

      <Lightbox photos={photos} index={photoIndex} onClose={() => setPhotoIndex(-1)} onMove={movePhoto} />
    </Box>
  );
};

// ---------------------------------------------------------------- open link

const OpenProperty = ({ slug }) => {
  const [p, setP] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    publicPropertyApi.get(slug).then((d) => { setP(d); document.title = d.title; }).catch((err) => setError(errorText(err, 'This property is not available.').join(' ')));
  }, [slug]);
  if (error) return <Centered><Paper sx={{ p: 3, textAlign: 'center' }}><Typography>{error}</Typography></Paper></Centered>;
  if (!p) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;
  return (
    <PropertyView
      p={p}
      askContact
      onEnquiry={(f) => publicPropertyApi.enquiry(slug, f)}
    />
  );
};

// ---------------------------------------------------------------- private share

const SharedProperty = ({ token }) => {
  const [teaser, setTeaser] = useState(null);
  const [error, setError] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [wrong, setWrong] = useState('');
  const [unlocked, setUnlocked] = useState(null);

  const unlock = async (e, typed = password) => {
    e?.preventDefault();
    setBusy(true);
    setWrong('');
    try {
      const d = await publicPropertyApi.unlock(token, typed.trim());
      setUnlocked(d);
      document.title = d.property.title;
    } catch (err) {
      const status = err?.response?.status;
      const msg = errorText(err).join(' ');
      if (status === 410 || /locked/i.test(msg)) setTeaser((t) => ({ ...t, state: 'BLOCKED', message: msg }));
      else setWrong(msg);
    }
    setBusy(false);
  };

  useEffect(() => {
    publicPropertyApi.teaser(token).then((t) => {
      setTeaser(t);
      if (t.state === 'OK' && t.needsPassword === false) unlock(null, ''); // no password: open the page straight away
    }).catch((err) => setError(errorText(err, 'This link is not valid.').join(' ')));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  if (error) return <Centered><Paper sx={{ p: 3, textAlign: 'center' }}><Typography>{error}</Typography></Paper></Centered>;
  const opening = teaser?.state === 'OK' && teaser.needsPassword === false && !wrong;
  if (!teaser || (opening && !unlocked)) return <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}><CircularProgress /></Box>;

  if (unlocked) {
    return (
      <PropertyView
        p={unlocked.property}
        askContact={false}
        notice={`Shared privately with ${unlocked.recipientName}. This link works until ${formatDate(unlocked.expiresAt)}.`}
        onEnquiry={(f) => publicPropertyApi.shareEnquiry(token, { pass: unlocked.pass, message: f.message })}
      />
    );
  }

  if (teaser.state === 'OK' && teaser.needsPassword === false && wrong) {
    return <Centered business={teaser.business}><Paper sx={{ p: 3, textAlign: 'center' }}><Typography>{wrong}</Typography></Paper></Centered>;
  }

  if (teaser.state !== 'OK') {
    return (
      <Centered business={teaser.business}>
        <Paper sx={{ p: 3, textAlign: 'center' }}>
          <LockOutlinedIcon color="disabled" sx={{ fontSize: 48 }} />
          <Typography variant="h6" gutterBottom>Link not available</Typography>
          <Typography color="text.secondary">{teaser.message}</Typography>
          {teaser.agent?.phone && (
            <Button sx={{ mt: 2 }} variant="outlined" startIcon={<WhatsAppIcon />} href={whatsappLink(teaser.agent.whatsapp || teaser.agent.phone, 'Hi, the property link you sent me is not working. Could you send a new one?')} target="_blank" rel="noreferrer">
              Ask for a new link
            </Button>
          )}
        </Paper>
      </Centered>
    );
  }

  return (
    <Centered business={teaser.business}>
      <Paper sx={{ overflow: 'hidden' }}>
        {teaser.coverThumbUrl && <Box component="img" src={teaser.coverThumbUrl} alt="" sx={{ width: '100%', height: 180, objectFit: 'cover', display: 'block', filter: 'blur(2px)' }} />}
        <Box component="form" onSubmit={unlock} sx={{ p: 3 }}>
          <Typography variant="h6">{teaser.recipientFirstName ? `Hi ${teaser.recipientFirstName},` : 'Hello,'}</Typography>
          <Typography color="text.secondary" sx={{ mb: 2 }}>
            {teaser.business?.name || 'We'} shared <b>{teaser.title}</b> with you. Enter the password you received on WhatsApp to see the details.
          </Typography>
          <TextField fullWidth autoFocus label="Password" value={password} onChange={(e) => setPassword(e.target.value)}
            inputProps={{ inputMode: 'numeric', autoComplete: 'one-time-code' }} error={Boolean(wrong)} helperText={wrong || ' '} />
          <Button fullWidth type="submit" variant="contained" disabled={busy || !password.trim()} sx={{ mt: 1 }}>
            {busy ? <CircularProgress size={20} color="inherit" /> : 'Open'}
          </Button>
          <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 2 }}>
            This link is only for you and works until {formatDate(teaser.expiresAt)}.
          </Typography>
        </Box>
      </Paper>
    </Centered>
  );
};

const PublicProperty = ({ mode }) => {
  const { slug, token } = useParams();
  return mode === 'share' ? <SharedProperty token={token} /> : <OpenProperty slug={slug} />;
};

export default PublicProperty;
