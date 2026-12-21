// The property page buyers see (open and private links): photos, facts, section links, details, ask, similar homes, enquiry
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Alert, Box, Button, CircularProgress, Container, GlobalStyles, Grid, TextField, Typography } from '@mui/material';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import CallIcon from '@mui/icons-material/Call';
import MailOutlineIcon from '@mui/icons-material/MailOutline';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CheckIcon from '@mui/icons-material/Check';
import PlaceOutlinedIcon from '@mui/icons-material/PlaceOutlined';
import { errorText, whatsappLink } from '../../../utils/properties';
import AskHome from './AskHome';
import { Lightbox, RoomPhotos, TopPhotos, hasRooms } from './Gallery';
import { SaveButton, SavedList, ShareButton, useSavedHomes } from './SavedHomes';
import { BRASS, FONT_DISPLAY, GUTTER, LINE, MUTED, NAV_HEIGHT, PAGE, Section, TEXT, cardSx, shade } from './ui';

const VIEWED_MS = 2000; // a section counts as looked at after 2 seconds on screen

const EnquiryForm = ({ onSend, askContact, sent, color, draft }) => {
  const [f, setF] = useState({ name: '', phone: '', email: '', message: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => { if (draft) setF((x) => ({ ...x, message: draft.text })); }, [draft]);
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
          <Button fullWidth type="submit" variant="contained" disabled={busy} sx={{ bgcolor: color, py: 1.1, fontWeight: 600, '&:hover': { bgcolor: color, filter: 'brightness(.9)' } }}>{busy ? <CircularProgress size={20} color="inherit" /> : "I'm interested"}</Button>
        </Grid>
      </Grid>
    </Box>
  );
};

const ContactButtons = ({ agent, waText, dense = false, onEvent }) => (
  <Box sx={{ display: 'flex', gap: 1, flexDirection: dense ? 'row' : { xs: 'column', sm: 'row' } }}>
    {agent.whatsapp && (
      <Button fullWidth variant="contained" startIcon={<WhatsAppIcon />} href={whatsappLink(agent.whatsapp, waText)} target="_blank" rel="noreferrer" onClick={() => onEvent('WHATSAPP')}
        sx={{ bgcolor: '#1E8E4E', '&:hover': { bgcolor: '#17773F' }, py: 1.1, fontWeight: 600 }}>
        WhatsApp
      </Button>
    )}
    {agent.phone && (
      <Button fullWidth variant="outlined" startIcon={<CallIcon />} href={`tel:${agent.phone}`} onClick={() => onEvent('CALL')} sx={{ py: 1.1, fontWeight: 600, color: 'inherit', borderColor: 'currentColor' }}>
        Call
      </Button>
    )}
  </Box>
);

/** Business name on the left; saved homes, share and save on the right. */
const TopBar = ({ p, saved, homes, onToggle, onSave }) => (
  <Box component="header" sx={{ bgcolor: '#fff', borderBottom: `1px solid ${LINE}` }}>
    <Container maxWidth="lg" sx={{ px: GUTTER, py: 1, display: 'flex', alignItems: 'center', gap: 1.25, minHeight: 60 }}>
      {p.business?.logoUrl && <Box component="img" src={p.business.logoUrl} alt="" sx={{ height: 36, maxWidth: { xs: 90, sm: 150 }, objectFit: 'contain' }} />}
      <Box sx={{ minWidth: 0, flex: 1 }}>
        <Typography noWrap sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, lineHeight: 1.25 }}>{p.business?.name}</Typography>
        {p.business?.tagline && <Typography noWrap sx={{ fontSize: 12.5, color: MUTED }}>{p.business.tagline}</Typography>}
      </Box>
      <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <SavedList homes={homes} onRemove={onToggle} />
        <ShareButton url={p.shareUrl} title={p.title} priceText={p.priceText} />
        {p.available && <SaveButton saved={saved} onToggle={onSave} />}
      </Box>
    </Container>
  </Box>
);

/** Title, place, price and the headline facts, on the brand colour. */
const TitleBand = ({ p, color }) => {
  const facts = (p.stats || []).slice(1); // the first one is the price, shown larger
  const place = [p.location?.place, p.location?.city].filter(Boolean).join(', ');
  return (
    <Box sx={{ bgcolor: shade(color, 0.55), color: '#fff', mt: { xs: 0, md: p.photos?.length ? 2.5 : 0 } }}>
      <Container maxWidth="lg" sx={{ px: GUTTER, py: { xs: 2.5, md: 3.5 } }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1fr auto' }, columnGap: 6, rowGap: 2, alignItems: 'end' }}>
          <Box sx={{ minWidth: 0 }}>
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 1.25 }}>
              <Box component="span" sx={{ bgcolor: BRASS, color: '#1d1608', fontWeight: 700, fontSize: 13, px: 1.25, py: 0.4, borderRadius: '6px' }}>{p.listingLabel}</Box>
              {p.isNewScheme && <Box component="span" sx={{ border: '1px solid rgba(255,255,255,.7)', fontWeight: 600, fontSize: 13, px: 1.25, py: 0.3, borderRadius: '6px' }}>New scheme</Box>}
            </Box>
            <Typography component="h1" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, letterSpacing: '-0.025em', lineHeight: 1.12, fontSize: { xs: 26, sm: 32, md: 38 }, textWrap: 'balance' }}>{p.title}</Typography>
            {place && (
              <Typography sx={{ mt: 1, fontSize: { xs: 15.5, md: 17 }, opacity: 0.9, display: 'flex', alignItems: 'center', gap: 0.5 }}>
                <PlaceOutlinedIcon sx={{ fontSize: 20 }} />{place}
              </Typography>
            )}
          </Box>
          {p.stats?.length > 0 && (
            <Box sx={{ textAlign: { md: 'right' } }}>
              <Typography sx={{ fontSize: 13.5, opacity: 0.8 }}>{p.stats[0].label}</Typography>
              <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, letterSpacing: '-0.02em', fontSize: { xs: 30, md: 36 }, lineHeight: 1.1, color: BRASS }}>{p.stats[0].value}</Typography>
            </Box>
          )}
        </Box>
        {facts.length > 0 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', columnGap: { xs: 3.5, md: 6 }, rowGap: 1.5, borderTop: '1px solid rgba(255,255,255,.18)', mt: 2.5, pt: 2 }}>
            {facts.map((s) => (
              <Box key={s.label}>
                <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 700, fontSize: { xs: 17, md: 20 }, lineHeight: 1.2 }}>{s.value}</Typography>
                <Typography sx={{ fontSize: 13.5, opacity: 0.8, mt: 0.25 }}>{s.label}</Typography>
              </Box>
            ))}
          </Box>
        )}
      </Container>
    </Box>
  );
};

/** Links to the sections; stays at the top while scrolling and marks the section on screen. */
const SectionNav = ({ items, active, color }) => {
  const row = useRef(null);
  useEffect(() => {
    const el = row.current?.querySelector('[aria-current]');
    if (el) row.current.scrollTo({ left: el.offsetLeft - 60, behavior: 'smooth' });
  }, [active]);
  if (items.length < 3) return null;
  const go = (e, id) => {
    e.preventDefault();
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    document.getElementById(id)?.scrollIntoView({ behavior: calm ? 'auto' : 'smooth', block: 'start' });
  };
  return (
    <Box component="nav" aria-label="On this page" sx={{ position: 'sticky', top: 0, zIndex: 9, bgcolor: '#fff', borderBottom: `1px solid ${LINE}` }}>
      <Container maxWidth="lg" sx={{ px: GUTTER }}>
        <Box ref={row} sx={{ position: 'relative', display: 'flex', gap: { xs: 2.5, md: 3.5 }, overflowX: 'auto', scrollbarWidth: 'none', '&::-webkit-scrollbar': { display: 'none' } }}>
          {items.map(({ id, label }) => {
            const on = active === id;
            return (
              <Box component="a" key={id} href={`#${id}`} onClick={(e) => go(e, id)} aria-current={on ? 'true' : undefined}
                sx={{
                  flexShrink: 0, display: 'flex', alignItems: 'center', height: NAV_HEIGHT, fontSize: 15, fontWeight: 600, textDecoration: 'none', color: on ? color : MUTED,
                  borderBottom: '3px solid', borderColor: on ? color : 'transparent', '&:hover': { color: TEXT },
                  '&:focus-visible': { outline: `2px solid ${color}`, outlineOffset: -4 },
                }}>
                {label}
              </Box>
            );
          })}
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

const Rera = ({ rera, color }) => {
  const link = rera.url || rera.website;
  return (
    <Box sx={{ ...cardSx, p: 2.5, display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 2.5, alignItems: { sm: 'center' } }}>
      {rera.qr && <Box component="img" src={rera.qr} alt="QR code of the project page on the RERA website" sx={{ width: 128, height: 128, flexShrink: 0 }} />}
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ color: MUTED, fontSize: 14 }}>RERA registration number</Typography>
        <Typography sx={{ fontWeight: 700, fontSize: 16.5, overflowWrap: 'anywhere', lineHeight: 1.4 }}>{rera.number}</Typography>
        {link && (
          <Typography sx={{ fontSize: 15, mt: 1, lineHeight: 1.5 }}>
            {rera.qr ? 'Scan the code or check the project on ' : 'Check the project with this number on '}
            <Box component="a" href={link} target="_blank" rel="noreferrer" sx={{ color, fontWeight: 600, overflowWrap: 'anywhere' }}>{new URL(link).hostname}</Box>
          </Typography>
        )}
      </Box>
    </Box>
  );
};

const SimilarHomes = ({ homes, onEvent }) => (
  <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
    {homes.map((h) => (
      <Box key={h.slug} component={RouterLink} to={`/p/${h.slug}`} onClick={() => onEvent('SIMILAR')}
        sx={{ ...cardSx, overflow: 'hidden', color: TEXT, textDecoration: 'none', '&:hover': { borderColor: '#A9B4BE' }, '&:focus-visible': { outline: `3px solid ${TEXT}`, outlineOffset: 2 } }}>
        {h.photoUrl && <Box component="img" src={h.photoUrl} alt="" loading="lazy" sx={{ width: '100%', aspectRatio: '16 / 10', objectFit: 'cover', display: 'block' }} />}
        <Box sx={{ p: 2 }}>
          <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 18 }}>{h.priceText}</Typography>
          <Typography sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.4, mt: 0.25 }}>{h.title}</Typography>
          <Typography sx={{ color: MUTED, fontSize: 14, mt: 0.5 }}>{[...h.facts, h.place].filter(Boolean).join(' · ')}</Typography>
        </Box>
      </Box>
    ))}
  </Box>
);

const noop = () => {};

/**
 * onEvent(name): private links only, what the buyer looked at. onAsk({ question, history }) answers a question.
 */
const PropertyView = ({ p, onEnquiry, onAsk, onEvent: report = noop, askContact, notice }) => {
  const [sent, setSent] = useState(false);
  const [viewer, setViewer] = useState({ photos: [], index: -1 });
  const [active, setActive] = useState('');
  const [draft, setDraft] = useState(null);
  const color = /^#[0-9a-fA-F]{6}$/.test(p.business?.color || '') ? p.business.color : '#1F4E79';
  const { homes, toggle } = useSavedHomes(p.business?.name);
  const agent = p.agent || {};
  const photos = p.photos || [];
  const waText = `Hi, I am interested in ${p.title} (${p.code}).`;
  const showBar = Boolean(agent.phone) || p.available;
  const [lead, ...rest] = String(p.description || '').split(/\n\s*\n/);
  const details = (p.details || []).filter((d) => d.label !== 'Price' && !(p.rera && d.label === 'RERA no.'));
  const unitPlans = p.scheme?.unitPlans || [];

  const path = window.location.pathname;
  const saved = homes.some((h) => h.path === path);
  const home = { path, title: p.title, priceText: p.priceText, place: p.location?.place || p.location?.city || '' };

  // Each thing is reported once per page open
  const told = useRef(new Set());
  const reportRef = useRef(report);
  reportRef.current = report;
  const onEvent = useCallback((name) => {
    if (told.current.has(name)) return;
    told.current.add(name);
    reportRef.current(name);
  }, []);

  const sections = [
    (lead || p.scheme?.offer) && { id: 'overview', label: 'Overview' },
    photos.length > 1 && { id: 'photos', label: 'Photos' },
    unitPlans.length > 0 && { id: 'unit-plans', label: 'Unit plans', event: 'UNIT_PLANS' },
    p.floorPlans?.length > 0 && { id: 'floor-plan', label: 'Floor plan', event: 'FLOOR_PLAN' },
    details.length > 0 && { id: 'details', label: 'Details', event: 'DETAILS' },
    p.nearby?.length > 0 && { id: 'nearby', label: 'Neighbourhood', event: 'NEARBY' },
    p.rera && { id: 'rera', label: 'RERA', event: 'RERA' },
    p.canAsk && { id: 'ask', label: 'Ask' },
    p.similar?.length > 0 && { id: 'similar', label: 'Similar homes' },
  ].filter(Boolean);
  const sectionKey = sections.map((s) => s.id).join();

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const timers = {};
    const onScreen = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        const s = sections.find((x) => x.id === e.target.id);
        clearTimeout(timers[s.id]);
        if (e.isIntersecting) {
          onScreen.add(s.id);
          if (s.event) timers[s.id] = setTimeout(() => onEvent(s.event), VIEWED_MS);
        } else onScreen.delete(s.id);
      });
      const first = sections.find((s) => onScreen.has(s.id));
      if (first) setActive(first.id);
    }, { rootMargin: `-${NAV_HEIGHT + 24}px 0px -55% 0px` });
    sections.forEach((s) => { const el = document.getElementById(s.id); if (el) observer.observe(el); });
    return () => { observer.disconnect(); Object.values(timers).forEach(clearTimeout); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sectionKey, onEvent]);

  const openPhotos = (list, index) => { setViewer({ photos: list, index }); onEvent('PHOTOS'); };
  const movePhoto = (d) => setViewer((v) => ({ ...v, index: (v.index + d + v.photos.length) % v.photos.length }));
  const toForm = () => document.getElementById('enquire')?.scrollIntoView({ behavior: 'smooth', block: 'center' });

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: PAGE, color: TEXT, pb: { xs: showBar ? 10 : 0, md: 0 } }}>
      {/* index.css hides overflow on body, which stops position: sticky from working */}
      <GlobalStyles styles={{ body: { overflowX: 'clip' } }} />
      <TopBar p={p} homes={homes} saved={saved} onToggle={toggle} onSave={() => { if (!saved) onEvent('SAVED'); toggle(home); }} />
      <TopPhotos photos={photos} onOpen={(i) => openPhotos(photos, i)} />
      <TitleBand p={p} color={color} />
      <SectionNav items={sections} active={active} color={color} />

      <Container maxWidth="lg" sx={{ px: GUTTER, pt: { xs: 3, md: 5 }, pb: { xs: 5, md: 8 } }}>
        {notice && <Alert severity="info" sx={{ mb: 3 }}>{notice}</Alert>}
        {!p.available && (
          <Alert severity="warning" sx={{ mb: 3 }}>
            This property is {p.status === 'RENTED' ? 'rented out' : p.status === 'SOLD' ? 'sold' : 'no longer available'}. Contact us for similar properties.
          </Alert>
        )}

        <Grid container spacing={{ xs: 0, md: 6 }}>
          <Grid item xs={12} md={8} sx={{ minWidth: 0 }}>
            {(lead || p.scheme?.offer) && (
              <Section id="overview">
                {p.scheme?.offer && (
                  <Box sx={{ ...cardSx, borderColor: BRASS, bgcolor: '#FFFBF2', px: 2.5, py: 1.75, mb: 3 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 15 }}>Launch offer</Typography>
                    <Typography sx={{ fontSize: 15, color: MUTED }}>{p.scheme.offer}</Typography>
                  </Box>
                )}
                {lead && <Typography sx={{ fontSize: { xs: 17, md: 19 }, lineHeight: 1.6, maxWidth: '64ch', whiteSpace: 'pre-line' }}>{lead}</Typography>}
                {rest.map((para) => (
                  <Typography key={para.slice(0, 40)} sx={{ mt: 2, fontSize: 15.5, lineHeight: 1.7, color: MUTED, maxWidth: '68ch', whiteSpace: 'pre-line' }}>{para}</Typography>
                ))}
              </Section>
            )}

            {photos.length > 1 && (
              <Section id="photos" title={hasRooms(photos) ? 'Photos by room' : 'All photos'}>
                <RoomPhotos photos={photos} color={color} onOpen={openPhotos} onPick={() => onEvent('PHOTOS')} />
              </Section>
            )}

            {unitPlans.length > 0 && (
              <Section id="unit-plans" title="Unit plans">
                <Box sx={{ ...cardSx, overflow: 'hidden' }}>
                  {unitPlans.map((u, i) => (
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

            {p.floorPlans?.length > 0 && (
              <Section id="floor-plan" title="Floor plan">
                <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', sm: p.floorPlans.length > 1 ? '1fr 1fr' : '1fr' } }}>
                  {p.floorPlans.map((f, i) => (
                    <Box key={f.url} component="button" type="button" aria-label={`Enlarge ${f.caption || 'floor plan'}`}
                      onClick={() => { setViewer({ photos: p.floorPlans, index: i }); onEvent('FLOOR_PLAN'); }}
                      sx={{ ...cardSx, display: 'block', width: '100%', p: 1.5, cursor: 'zoom-in', font: 'inherit', color: MUTED, fontSize: 14 }}>
                      <Box component="img" src={f.url} alt={f.caption || 'Floor plan'} loading="lazy" sx={{ width: '100%', display: 'block' }} />
                      {f.caption && <Box component="span" sx={{ display: 'block', mt: 1 }}>{f.caption}</Box>}
                    </Box>
                  ))}
                </Box>
              </Section>
            )}

            {details.length > 0 && (
              <Section id="details" title="Home details">
                <Box component="dl" sx={{ m: 0, display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, columnGap: 5 }}>
                  {details.map((d) => (
                    <Box key={d.label} sx={{ display: 'flex', justifyContent: 'space-between', gap: 2, py: 1.25, borderBottom: `1px solid ${LINE}` }}>
                      <Typography component="dt" sx={{ color: MUTED, fontSize: 15, flexShrink: 0 }}>{d.label}</Typography>
                      <Typography component="dd" sx={{ m: 0, fontWeight: 600, fontSize: 15, textAlign: 'right', overflowWrap: 'anywhere' }}>{d.value}</Typography>
                    </Box>
                  ))}
                </Box>
              </Section>
            )}

            {p.inclusions?.length > 0 && <Section title="What comes with the home"><CheckList items={p.inclusions} color={color} /></Section>}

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
              <Section id="nearby" title="In the neighbourhood">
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

            {p.rera && <Section id="rera" title="RERA registration"><Rera rera={p.rera} color={color} /></Section>}

            {p.canAsk && (
              <Section id="ask" title="Ask about this home">
                <AskHome p={p} color={color} onAsk={onAsk} onAskAgent={(q) => { setDraft({ text: q }); toForm(); }} />
              </Section>
            )}

            {p.similar?.length > 0 && <Section id="similar" title="Similar homes"><SimilarHomes homes={p.similar} onEvent={onEvent} /></Section>}
          </Grid>

          <Grid item xs={12} md={4} sx={{ minWidth: 0 }}>
            <Box sx={{ position: { md: 'sticky' }, top: NAV_HEIGHT + 20, mt: { xs: 5, md: 0 } }}>
              <Box id="enquire" sx={{ ...cardSx, borderRadius: '14px', boxShadow: '0 18px 40px -24px rgba(23,33,43,.35)', overflow: 'hidden', scrollMarginTop: NAV_HEIGHT + 16 }}>
                <Box sx={{ px: 2.75, pt: 2.5, pb: 2.25, borderBottom: `1px solid ${LINE}` }}>
                  <Typography sx={{ color: MUTED, fontSize: 14 }}>{p.isNewScheme ? 'Starting price' : p.listingType === 'RENT' ? 'Rent' : 'Asking price'}</Typography>
                  <Typography sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 28, letterSpacing: '-0.02em', lineHeight: 1.15 }}>{p.priceText}</Typography>
                  <Typography sx={{ color: MUTED, fontSize: 13, mt: 0.25 }}>Ref. {p.code}</Typography>
                  {(agent.phone || agent.whatsapp) && (
                    <Box sx={{ display: { xs: 'none', md: 'block' }, mt: 2 }}>
                      <ContactButtons agent={agent} waText={waText} dense onEvent={onEvent} />
                    </Box>
                  )}
                </Box>
                {p.available && (
                  <Box sx={{ px: 2.75, py: 2.5 }}>
                    <Typography sx={{ fontWeight: 700, fontSize: 16 }}>Book a visit</Typography>
                    <Typography sx={{ color: MUTED, fontSize: 14, mb: 1.75 }}>{askContact ? 'Leave your number and' : 'Send a message and'} {agent.name || 'we'} will call you back.</Typography>
                    <EnquiryForm askContact={askContact} sent={sent} color={color} draft={draft} onSend={async (f) => { await onEnquiry(f); setSent(true); }} />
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
              <Typography sx={{ opacity: 0.85, mt: 0.75, fontSize: 15.5 }}>{p.business?.name}{agent.phone ? `, ${agent.phone}` : ''}</Typography>
              {p.business?.address && <Typography sx={{ opacity: 0.75, mt: 0.25, fontSize: 14 }}>{p.business.address}</Typography>}
            </Box>
            {(agent.phone || agent.whatsapp) && <ContactButtons agent={agent} waText={waText} onEvent={onEvent} />}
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
          {agent.whatsapp && <Button fullWidth variant="contained" startIcon={<WhatsAppIcon />} href={whatsappLink(agent.whatsapp, waText)} target="_blank" rel="noreferrer" onClick={() => onEvent('WHATSAPP')} sx={{ bgcolor: '#1E8E4E', '&:hover': { bgcolor: '#17773F' } }}>WhatsApp</Button>}
          {agent.phone && <Button fullWidth variant="outlined" startIcon={<CallIcon />} href={`tel:${agent.phone}`} onClick={() => onEvent('CALL')} sx={{ color: TEXT, borderColor: LINE }}>Call</Button>}
        </Box>
      )}

      <Lightbox photos={viewer.photos} index={viewer.index} onClose={() => setViewer((v) => ({ ...v, index: -1 }))} onMove={movePhoto} />
    </Box>
  );
};

export default PropertyView;
