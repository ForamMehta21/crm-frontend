// Properties: list with filters, "needs review" count and a button to add one
import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Alert, Avatar, Box, Button, Card, CardActionArea, Chip, CircularProgress, Container, Grid, InputAdornment,
  MenuItem, Pagination, TextField, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import SearchIcon from '@mui/icons-material/Search';
import HomeWorkOutlinedIcon from '@mui/icons-material/HomeWorkOutlined';
import PhotoLibraryOutlinedIcon from '@mui/icons-material/PhotoLibraryOutlined';
import VisibilityOutlinedIcon from '@mui/icons-material/VisibilityOutlined';
import Layout from '../../components/Layout';
import AiPropertyDialog from '../../components/Properties/AiPropertyDialog';
import { STATUS_META, SOURCE_LABELS, errorText, formatDate, propertyApi } from '../../utils/properties';

const FILTER_KEYS = ['status', 'listingType', 'listingCategory', 'propertyKind', 'bhk', 'areaId', 'source', 'assignedTo', 'minPrice', 'maxPrice', 'search'];

const PropertyCard = ({ p, onOpen }) => {
  const meta = STATUS_META[p.status] || { label: p.status, color: 'default' };
  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardActionArea onClick={onOpen} sx={{ height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'stretch' }}>
        <Box sx={{ position: 'relative', pt: '62%', bgcolor: 'action.hover' }}>
          {p.coverUrl ? (
            <Box component="img" src={p.coverUrl} alt="" loading="lazy" sx={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
          ) : (
            <Box sx={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', color: 'text.disabled' }}>
              <HomeWorkOutlinedIcon sx={{ fontSize: 48 }} />
            </Box>
          )}
          <Chip size="small" color={meta.color} label={meta.label} sx={{ position: 'absolute', top: 8, left: 8 }} />
          {(p.isTest || p.listingCategory === 'NEW_SCHEME') && (
            <Box sx={{ position: 'absolute', top: 8, right: 8, display: 'flex', gap: 0.5 }}>
              {p.listingCategory === 'NEW_SCHEME' && <Chip size="small" color="secondary" label="New scheme" />}
              {p.isTest && <Chip size="small" color="info" label="Test" />}
            </Box>
          )}
        </Box>
        <Box sx={{ p: 1.5, flex: 1, display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Typography variant="caption" color="text.secondary">{p.code} · {p.listingType === 'RENT' ? 'Rent' : 'Sale'}{p.listingCategory === 'NEW_SCHEME' ? ' · New scheme' : ''}</Typography>
          <Typography variant="subtitle2" sx={{ lineHeight: 1.3 }}>{p.title}</Typography>
          <Typography variant="subtitle1" color="primary" fontWeight={700}>{p.priceText}</Typography>
          {p.priceOnRequest && p.priceText !== 'Price on request' && <Typography variant="caption" color="text.secondary">Buyers see &quot;Price on request&quot;</Typography>}
          <Box sx={{ mt: 'auto', display: 'flex', gap: 1.5, alignItems: 'center', color: 'text.secondary', flexWrap: 'wrap' }}>
            <Typography variant="caption">{p.ownerLead?.fullName || p.ownerLead?.phoneNumber || 'No owner'}</Typography>
            {p.assignedTo && <Typography variant="caption">· {p.assignedTo.name}</Typography>}
            <Box sx={{ ml: 'auto', display: 'flex', gap: 1, alignItems: 'center' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3 }}><PhotoLibraryOutlinedIcon sx={{ fontSize: 15 }} /><Typography variant="caption">{p.photoCount ?? 0}</Typography></Box>
              {p.status === 'PUBLISHED' && <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.3 }}><VisibilityOutlinedIcon sx={{ fontSize: 15 }} /><Typography variant="caption">{p.viewCount}</Typography></Box>}
            </Box>
          </Box>
          <Typography variant="caption" color="text.disabled">{SOURCE_LABELS[p.source] || p.source} · updated {formatDate(p.updatedAt)}</Typography>
        </Box>
      </CardActionArea>
    </Card>
  );
};

const Properties = () => {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [options, setOptions] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [aiOpen, setAiOpen] = useState(false);
  const [search, setSearch] = useState(params.get('search') || '');
  const page = Number(params.get('page') || 1);

  const filters = Object.fromEntries(FILTER_KEYS.map((k) => [k, params.get(k) || '']));
  const setFilter = (k, v) => {
    const next = new URLSearchParams(params);
    if (v) next.set(k, v);
    else next.delete(k);
    next.delete('page');
    setParams(next, { replace: true });
  };

  useEffect(() => { propertyApi.options().then(setOptions).catch(() => setOptions(null)); }, []);

  const load = useCallback(() => {
    setData(null);
    setError(null);
    const query = Object.fromEntries([...params.entries()].filter(([, v]) => v));
    propertyApi.list({ ...query, limit: 24 }).then(setData).catch((err) => setError(errorText(err).join(' ')));
  }, [params]);
  useEffect(() => { load(); }, [load]);

  // Search as you type, after a short pause
  useEffect(() => {
    const t = setTimeout(() => { if ((params.get('search') || '') !== search) setFilter('search', search.trim()); }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search]);

  const L = options?.labels || {};

  return (
    <Layout>
      <Container maxWidth="xl" disableGutters>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
          <Box>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.875rem' } }}>Properties</Typography>
            <Typography variant="body2" color="text.secondary">Properties you sell or rent out: from your team, owner forms and the WhatsApp bot.</Typography>
          </Box>
          <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
            {data?.needsReview > 0 && (
              <Button color="warning" variant={filters.status === 'SUBMITTED' ? 'contained' : 'outlined'} onClick={() => setFilter('status', filters.status === 'SUBMITTED' ? '' : 'SUBMITTED')}>
                Needs review ({data.needsReview})
              </Button>
            )}
            <Button variant="outlined" startIcon={<AutoAwesomeOutlinedIcon />} disabled={!options} onClick={() => setAiOpen(true)}>Add with AI</Button>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => navigate('/properties/new?category=NEW_SCHEME')}>Add new scheme</Button>
            <Button variant="contained" startIcon={<AddIcon />} onClick={() => navigate('/properties/new')}>Add property</Button>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 2, alignItems: 'center' }}>
          <TextField size="small" placeholder="Search code, title, society, area, owner name or phone" value={search} onChange={(e) => setSearch(e.target.value)}
            sx={{ minWidth: { xs: '100%', md: 340 } }} InputProps={{ startAdornment: <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment> }} />
          <ToggleButtonGroup size="small" exclusive value={filters.listingType} onChange={(e, v) => setFilter('listingType', v || '')}>
            <ToggleButton value="SALE">Sale</ToggleButton>
            <ToggleButton value="RENT">Rent</ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup size="small" exclusive value={filters.listingCategory} onChange={(e, v) => setFilter('listingCategory', v || '')}>
            <ToggleButton value="RESALE">Resale</ToggleButton>
            <ToggleButton value="NEW_SCHEME">New scheme</ToggleButton>
          </ToggleButtonGroup>
          <TextField select size="small" label="Status" value={filters.status} onChange={(e) => setFilter('status', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All (not archived)</MenuItem>
            {Object.entries(STATUS_META).map(([k, m]) => <MenuItem key={k} value={k}>{m.label}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Type" value={filters.propertyKind} onChange={(e) => setFilter('propertyKind', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All types</MenuItem>
            {(options?.enums?.propertyKind || []).map((k) => <MenuItem key={k} value={k}>{L.propertyKind?.[k] || k}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="BHK" value={filters.bhk} onChange={(e) => setFilter('bhk', e.target.value)} sx={{ minWidth: 100 }}>
            <MenuItem value="">Any</MenuItem>
            {(options?.enums?.bhk || []).map((b) => <MenuItem key={b} value={b}>{b === '1RK' ? '1 RK' : `${b} BHK`}</MenuItem>)}
          </TextField>
          <TextField select size="small" label="Area" value={filters.areaId} onChange={(e) => setFilter('areaId', e.target.value)} sx={{ minWidth: 150 }}>
            <MenuItem value="">All areas</MenuItem>
            {(options?.areas || []).map((a) => <MenuItem key={a._id} value={a._id}>{a.name}</MenuItem>)}
          </TextField>
          <TextField size="small" label="Min ₹" value={filters.minPrice} onChange={(e) => setFilter('minPrice', e.target.value.replace(/\D/g, ''))} sx={{ width: 120 }} inputProps={{ inputMode: 'numeric' }} />
          <TextField size="small" label="Max ₹" value={filters.maxPrice} onChange={(e) => setFilter('maxPrice', e.target.value.replace(/\D/g, ''))} sx={{ width: 120 }} inputProps={{ inputMode: 'numeric' }} />
          <TextField select size="small" label="Source" value={filters.source} onChange={(e) => setFilter('source', e.target.value)} sx={{ minWidth: 140 }}>
            <MenuItem value="">All sources</MenuItem>
            {Object.entries(SOURCE_LABELS).map(([k, l]) => <MenuItem key={k} value={k}>{l}</MenuItem>)}
          </TextField>
          {(options?.users || []).length > 1 && (
            <TextField select size="small" label="Agent" value={filters.assignedTo} onChange={(e) => setFilter('assignedTo', e.target.value)} sx={{ minWidth: 140 }}>
              <MenuItem value="">Everyone</MenuItem>
              {options.users.map((u) => <MenuItem key={u._id} value={u._id}>{u.name}</MenuItem>)}
            </TextField>
          )}
          {FILTER_KEYS.some((k) => filters[k]) && <Button size="small" onClick={() => { setSearch(''); setParams({}, { replace: true }); }}>Clear filters</Button>}
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {!data && !error && <Box sx={{ display: 'flex', justifyContent: 'center', py: 6 }}><CircularProgress /></Box>}
        {data && data.data.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 8, color: 'text.secondary' }}>
            <Avatar sx={{ mx: 'auto', mb: 2, width: 56, height: 56, bgcolor: 'action.hover', color: 'text.secondary' }}><HomeWorkOutlinedIcon /></Avatar>
            <Typography variant="subtitle1">No properties {FILTER_KEYS.some((k) => filters[k]) ? 'match these filters' : 'yet'}</Typography>
            <Typography variant="body2" sx={{ mb: 2 }}>Add one yourself, send an owner form link, or let the WhatsApp bot create drafts from sellers.</Typography>
            <Button variant="outlined" startIcon={<AddIcon />} onClick={() => navigate('/properties/new')}>Add property</Button>
          </Box>
        )}
        {data && data.data.length > 0 && (
          <>
            <Grid container spacing={2}>
              {data.data.map((p) => (
                <Grid item xs={12} sm={6} md={4} lg={3} key={p._id}>
                  <PropertyCard p={p} onOpen={() => navigate(`/properties/${p._id}`)} />
                </Grid>
              ))}
            </Grid>
            {data.total > data.limit && (
              <Box sx={{ display: 'flex', justifyContent: 'center', mt: 3 }}>
                <Pagination count={Math.ceil(data.total / data.limit)} page={page} onChange={(e, n) => { const next = new URLSearchParams(params); next.set('page', String(n)); setParams(next); }} />
              </Box>
            )}
          </>
        )}
        {aiOpen && <AiPropertyDialog options={options} onClose={() => setAiOpen(false)} onDone={load} />}
      </Container>
    </Layout>
  );
};

export default Properties;
