// Save and share. Saved homes stay on this phone only (localStorage), one list per business.
import React, { useCallback, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Box, Button, Drawer, IconButton, ListItemIcon, Menu, MenuItem, Typography } from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import ContentCopyIcon from '@mui/icons-material/ContentCopy';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import IosShareIcon from '@mui/icons-material/IosShare';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import { FONT_DISPLAY, LINE, MUTED, TEXT } from './ui';

const MAX_SAVED = 30;

const read = (key) => {
  try {
    const list = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(list) ? list.filter((h) => h && typeof h.path === 'string' && /^\/[ps]\//.test(h.path)) : [];
  } catch {
    return [];
  }
};

export const useSavedHomes = (businessName) => {
  const key = `saved-homes:${businessName || ''}`;
  const [homes, setHomes] = useState(() => read(key));
  const toggle = useCallback((home) => {
    const now = read(key); // another tab may have changed it
    const next = now.some((h) => h.path === home.path) ? now.filter((h) => h.path !== home.path) : [home, ...now].slice(0, MAX_SAVED);
    try { localStorage.setItem(key, JSON.stringify(next)); } catch { /* private browsing: kept until the page closes */ }
    setHomes(next);
  }, [key]);
  return { homes, toggle };
};

const barButton = { color: TEXT, minWidth: 0, minHeight: 40, px: { xs: 1, sm: 1.5 }, fontWeight: 600, '& .MuiButton-startIcon': { mr: { xs: 0, sm: 0.75 }, ml: 0 } };
const wide = { display: { xs: 'none', sm: 'inline' } };

export const SaveButton = ({ saved, onToggle }) => (
  <Button onClick={onToggle} aria-pressed={saved} aria-label={saved ? 'Remove from saved homes' : 'Save this home'} sx={barButton}
    startIcon={saved ? <FavoriteIcon sx={{ color: '#C62839' }} /> : <FavoriteBorderIcon />}>
    <Box component="span" sx={wide}>{saved ? 'Saved' : 'Save'}</Box>
  </Button>
);

export const SavedList = ({ homes, onRemove }) => {
  const [open, setOpen] = useState(false);
  if (!homes.length) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)} sx={{ ...barButton, whiteSpace: 'nowrap' }}>My list ({homes.length})</Button>
      <Drawer anchor="right" open={open} onClose={() => setOpen(false)} PaperProps={{ sx: { width: { xs: '100%', sm: 380 }, p: 2.5 }, 'aria-label': 'Saved homes' }}>
        <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
          <Typography component="h2" sx={{ fontFamily: FONT_DISPLAY, fontWeight: 800, fontSize: 20, flex: 1 }}>Saved homes</Typography>
          <IconButton aria-label="Close saved homes" onClick={() => setOpen(false)}><CloseIcon /></IconButton>
        </Box>
        <Typography sx={{ fontSize: 13.5, color: MUTED, mb: 1.5 }}>Kept on this device only.</Typography>
        {homes.map((h) => (
          <Box key={h.path} sx={{ display: 'flex', alignItems: 'center', gap: 1, borderTop: `1px solid ${LINE}`, py: 1.5 }}>
            <Box component={RouterLink} to={h.path} onClick={() => setOpen(false)} sx={{ flex: 1, minWidth: 0, color: TEXT, textDecoration: 'none', '&:hover .t': { textDecoration: 'underline' } }}>
              <Typography className="t" sx={{ fontWeight: 600, fontSize: 15, lineHeight: 1.35 }}>{h.title}</Typography>
              <Typography sx={{ fontSize: 13.5, color: MUTED }}>{[h.priceText, h.place].filter(Boolean).join(' · ')}</Typography>
            </Box>
            <IconButton aria-label={`Remove ${h.title}`} onClick={() => onRemove(h)}><DeleteOutlineIcon /></IconButton>
          </Box>
        ))}
      </Drawer>
    </>
  );
};

/** Only on the open page: a private link belongs to one person, so there is nothing to pass on. */
export const ShareButton = ({ url, title, priceText }) => {
  const [anchor, setAnchor] = useState(null);
  const [copied, setCopied] = useState(false);
  if (!url) return null;
  const text = `${title} · ${priceText}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => { setCopied(false); setAnchor(null); }, 1200);
    } catch {
      setAnchor(null);
      window.prompt('Copy this link', url);
    }
  };
  const start = (e) => {
    const el = e.currentTarget;
    // Phones have their own share sheet; elsewhere (or when it fails) show the menu
    if (navigator.share && window.matchMedia('(pointer: coarse)').matches) {
      navigator.share({ title, text, url }).catch((err) => { if (err.name !== 'AbortError') setAnchor(el); });
    } else setAnchor(el);
  };
  return (
    <>
      <Button onClick={start} aria-label="Share this home" startIcon={<IosShareIcon />} sx={barButton}><Box component="span" sx={wide}>Share</Box></Button>
      <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
        <MenuItem component="a" href={`https://wa.me/?text=${encodeURIComponent(`${text}\n${url}`)}`} target="_blank" rel="noreferrer" onClick={() => setAnchor(null)}>
          <ListItemIcon><WhatsAppIcon fontSize="small" /></ListItemIcon>WhatsApp
        </MenuItem>
        <MenuItem onClick={copy}><ListItemIcon><ContentCopyIcon fontSize="small" /></ListItemIcon>{copied ? 'Link copied' : 'Copy link'}</MenuItem>
      </Menu>
    </>
  );
};
