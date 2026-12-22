// Property form fields, in groups, shared by the CRM property page and the owner's public form.
// value: the property fields; onChange(patch); options: enums, labels, amenities, propertyTypes, areas, ...
import React from 'react';
import {
  Autocomplete, Box, Button, Checkbox, Chip, FormControlLabel, Grid, IconButton, InputAdornment, MenuItem, TextField, ToggleButton,
  ToggleButtonGroup, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';

// Suggestions for "what comes with the home" (anything else can be typed)
const INCLUSION_SUGGESTIONS = [
  'Sofa set', 'Dining table with chairs', 'Beds with mattresses', 'Wardrobes', 'Modular kitchen', 'Chimney and hob', 'Split ACs',
  'Fridge', 'Washing machine', 'TV unit', 'Geysers', 'False ceiling with LED lights', 'Curtains', 'Pooja unit', 'Study desk', 'Water purifier',
];

const DEFAULT_NEARBY_CATEGORIES = [
  { value: 'TRANSPORT', label: 'Public transport & roads' }, { value: 'SCHOOL', label: 'Schools' },
  { value: 'HOSPITAL', label: 'Hospitals' }, { value: 'SHOPPING', label: 'Shopping & lifestyle' }, { value: 'OTHER', label: 'Other places' },
];

// Nearby places for the property page: category, place, distance, optional tag (e.g. "Metro", "Janmarg")
const NearbyEditor = ({ rows, onChange, categories, disabled }) => {
  const list = Array.isArray(rows) ? rows : [];
  const setRow = (i, k, val) => onChange(list.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  return (
    <Box>
      {list.map((r, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <Grid container spacing={1} key={i} sx={{ mb: 1 }} alignItems="center">
          <Grid item xs={12} sm={3}>
            <TextField select fullWidth size="small" label="Category" value={r.category || 'OTHER'} onChange={(e) => setRow(i, 'category', e.target.value)}>
              {categories.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
            </TextField>
          </Grid>
          <Grid item xs={12} sm={4}><TextField fullWidth size="small" label="Place" value={r.name || ''} onChange={(e) => setRow(i, 'name', e.target.value)} inputProps={{ maxLength: 100 }} /></Grid>
          <Grid item xs={5} sm={2}><TextField fullWidth size="small" label="Distance" value={r.distance || ''} onChange={(e) => setRow(i, 'distance', e.target.value)} placeholder="1.2 km" inputProps={{ maxLength: 20 }} /></Grid>
          <Grid item xs={5} sm={2}><TextField fullWidth size="small" label="Tag (optional)" value={r.tag || ''} onChange={(e) => setRow(i, 'tag', e.target.value)} placeholder="Metro" inputProps={{ maxLength: 20 }} /></Grid>
          <Grid item xs={2} sm={1}>
            <IconButton size="small" aria-label="Remove place" disabled={disabled} onClick={() => onChange(list.filter((_, j) => j !== i))}><DeleteOutlineIcon fontSize="small" /></IconButton>
          </Grid>
        </Grid>
      ))}
      <Button size="small" startIcon={<AddIcon />} disabled={disabled || list.length >= 30}
        onClick={() => onChange([...list, { category: list[list.length - 1]?.category || 'SCHOOL', name: '', distance: '', tag: '' }])}>
        Add nearby place
      </Button>
    </Box>
  );
};

// Unit plans of a new scheme: configuration, built-up area, price
const UnitPlansEditor = ({ rows, onChange, unit, areaUnit, disabled }) => {
  const list = Array.isArray(rows) ? rows : [];
  const setRow = (i, k, val) => onChange(list.map((r, j) => (j === i ? { ...r, [k]: val } : r)));
  const digits = (x) => x.replace(/[^\d.]/g, '') || null;
  return (
    <Box>
      {list.map((r, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <Grid container spacing={1} key={i} sx={{ mb: 1 }} alignItems="flex-start">
          <Grid item xs={12} sm={3}><TextField fullWidth size="small" label="Configuration" value={r.config || ''} onChange={(e) => setRow(i, 'config', e.target.value)} placeholder="3 BHK" inputProps={{ maxLength: 40 }} /></Grid>
          <Grid item xs={6} sm={4}>
            <TextField fullWidth size="small" label="Built-up area" value={r.builtUpArea ?? ''} onChange={(e) => setRow(i, 'builtUpArea', digits(e.target.value))}
              helperText={otherUnit(r.builtUpArea, areaUnit) || (r.carpetArea ? `Buyers see carpet ${r.carpetArea} ${unit} until you fill this` : ' ')}
              inputProps={{ inputMode: 'decimal' }} InputProps={{ endAdornment: <InputAdornment position="end">{unit}</InputAdornment> }} />
          </Grid>
          <Grid item xs={5} sm={4}>
            <TextField fullWidth size="small" label="Price" value={r.price ?? ''} onChange={(e) => setRow(i, 'price', digits(e.target.value))}
              inputProps={{ inputMode: 'decimal' }} InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} helperText={formatPrice(r.price) || ' '} />
          </Grid>
          <Grid item xs={1} sm={1}>
            <IconButton size="small" aria-label="Remove unit plan" disabled={disabled} onClick={() => onChange(list.filter((_, j) => j !== i))}><DeleteOutlineIcon fontSize="small" /></IconButton>
          </Grid>
        </Grid>
      ))}
      <Button size="small" startIcon={<AddIcon />} disabled={disabled || list.length >= 20} onClick={() => onChange([...list, { config: '', builtUpArea: null, price: null }])}>
        Add unit plan
      </Button>
    </Box>
  );
};

/** The same size in the other unit: sq ft <-> sq yd (1 sq yd = 9 sq ft); sq m -> sq yd. */
const otherUnit = (value, unit) => {
  const n = Number(value);
  if (!n || !Number.isFinite(n)) return '';
  const [x, label] = unit === 'SQYD' ? [n * 9, 'sq ft'] : [unit === 'SQM' ? n * 1.19599 : n / 9, 'sq yd'];
  return `= ${Math.round(x).toLocaleString('en-IN')} ${label}`;
};

export const formatPrice = (n) => {
  const v = Number(n);
  if (!n || !Number.isFinite(v)) return '';
  const trim = (x) => String(Number(x.toFixed(2)));
  if (v >= 1e7) return `₹${trim(v / 1e7)} Cr`;
  if (v >= 1e5) return `₹${trim(v / 1e5)} Lakh`;
  return `₹${v.toLocaleString('en-IN')}`;
};

const BHK_OPTIONS = { '1RK': '1 RK', 1: '1 BHK', 2: '2 BHK', 3: '3 BHK', 4: '4 BHK', '5+': '5+ BHK' };
const AGE_HELP = '0 for new construction';

const Select = ({ label, value, onChange, items, emptyLabel = '—', ...props }) => (
  <TextField select fullWidth size="small" label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} {...props}>
    <MenuItem value=""><em>{emptyLabel}</em></MenuItem>
    {items.map(([v, l]) => <MenuItem key={v} value={v}>{l}</MenuItem>)}
  </TextField>
);

const Num = ({ label, value, onChange, unit, helperText, ...props }) => (
  <TextField
    fullWidth
    size="small"
    label={label}
    value={value ?? ''}
    onChange={(e) => {
      const raw = e.target.value.replace(/[^\d.]/g, '');
      onChange(raw === '' ? null : raw);
    }}
    inputProps={{ inputMode: 'decimal' }}
    InputProps={unit ? { endAdornment: <InputAdornment position="end">{unit}</InputAdornment> } : undefined}
    helperText={helperText}
    {...props}
  />
);

const Text = ({ label, value, onChange, ...props }) => (
  <TextField fullWidth size="small" label={label} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
);

const GroupTitle = ({ children }) => (
  <Grid item xs={12}><Typography variant="subtitle2" color="text.secondary" sx={{ mt: 1 }}>{children}</Typography></Grid>
);

/**
 * groups: which groups to show: deal, scheme (team only, new schemes), basics, size, location, amenities, inclusions, brochure (team only), description, owner
 * forOwner: wording for the owner (and hides team-only fields)
 */
const PropertyFields = ({ value, onChange, options, groups, forOwner = false, titles = true, disabled = false }) => {
  const v = value || {};
  const set = (k) => (x) => onChange({ [k]: x });
  const L = options?.labels || {};
  const E = options?.enums || {};
  const pairs = (field) => (E[field] || []).map((k) => [k, L[field]?.[k] || k]);
  const isRent = v.listingType === 'RENT';
  const isScheme = !forOwner && v.listingCategory === 'NEW_SCHEME';
  const noBhk = ['PLOT', 'COMMERCIAL'].includes(v.propertyKind);
  const unit = L.areaUnit?.[v.areaUnit || 'SQFT'] || 'sq ft';
  const areas = options?.areas || [];
  const selectedArea = areas.find((a) => a._id === v.areaId) || null;
  const show = (g) => groups.includes(g);

  return (
    <Box component="fieldset" disabled={disabled} sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}>
      <Grid container spacing={2}>
        {show('deal') && (
          <>
            {titles && <GroupTitle>Sale or rent, and price</GroupTitle>}
            <Grid item xs={12} sx={{ display: 'flex', gap: 2, flexWrap: 'wrap' }}>
              <ToggleButtonGroup exclusive size="small" color="primary" value={v.listingType || 'SALE'} onChange={(e, x) => x && set('listingType')(x)}>
                <ToggleButton value="SALE">For sale</ToggleButton>
                <ToggleButton value="RENT">For rent</ToggleButton>
              </ToggleButtonGroup>
              {!forOwner && (
                <ToggleButtonGroup exclusive size="small" color="secondary" value={v.listingCategory || 'RESALE'} onChange={(e, x) => x && set('listingCategory')(x)}>
                  <ToggleButton value="RESALE">Resale</ToggleButton>
                  <ToggleButton value="NEW_SCHEME">New scheme</ToggleButton>
                </ToggleButtonGroup>
              )}
            </Grid>
            {!forOwner && (
              <Grid item xs={12}>
                <ToggleButtonGroup exclusive size="small" color="primary" aria-label="What buyers see for the price" value={v.priceOnRequest ? 'REQUEST' : 'SHOW'}
                  onChange={(e, x) => x && set('priceOnRequest')(x === 'REQUEST')}>
                  <ToggleButton value="SHOW">Show price</ToggleButton>
                  <ToggleButton value="REQUEST">Price on request</ToggleButton>
                </ToggleButtonGroup>
                <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 0.5 }}>
                  {v.priceOnRequest
                    ? 'Buyers see "Price on request". The price below is only for your team. Do not write it in the title or description.'
                    : 'Buyers see the price on the shared page.'}
                </Typography>
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Num
                label={isScheme ? (isRent ? 'Rent starting from' : 'Starting price') : isRent ? (forOwner ? 'Expected rent per month' : 'Rent per month') : (forOwner ? 'Expected price' : 'Price')}
                value={v.price}
                onChange={set('price')}
                InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }}
                helperText={formatPrice(v.price) || (isScheme ? 'Optional: the lowest unit plan price is used when empty' : isRent ? 'e.g. 25000' : 'e.g. 8500000 for ₹85 Lakh')}
              />
            </Grid>
            <Grid item xs={12} sm={6} sx={{ display: 'flex', alignItems: 'center' }}>
              <FormControlLabel control={<Checkbox checked={Boolean(v.priceNegotiable)} onChange={(e) => set('priceNegotiable')(e.target.checked)} />} label="Price is negotiable" />
            </Grid>
            <Grid item xs={12} sm={6}>
              <Num label="Maintenance per month" value={v.maintenance} onChange={set('maintenance')} InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} />
            </Grid>
            {isRent && (
              <Grid item xs={12} sm={6}>
                <Num label="Security deposit" value={v.deposit} onChange={set('deposit')} InputProps={{ startAdornment: <InputAdornment position="start">₹</InputAdornment> }} helperText={formatPrice(v.deposit)} />
              </Grid>
            )}
            {!forOwner && (v.expectedPriceMin || v.expectedPriceMax) && (
              <Grid item xs={12}>
                <Typography variant="caption" color="text.secondary">
                  Owner's expected range (from WhatsApp): {formatPrice(v.expectedPriceMin) || '…'} – {formatPrice(v.expectedPriceMax) || '…'}
                </Typography>
              </Grid>
            )}
          </>
        )}

        {show('scheme') && isScheme && (
          <>
            {titles && <GroupTitle>New scheme details</GroupTitle>}
            <Grid item xs={12} sm={6}><Text label="Developer / builder" value={v.developer} onChange={set('developer')} /></Grid>
            <Grid item xs={12} sm={6}><Text label="RERA number" value={v.reraNumber} onChange={set('reraNumber')} /></Grid>
            <Grid item xs={12}><Text label="RERA page link (optional)" value={v.reraUrl} onChange={set('reraUrl')} placeholder="https://gujrera.gujarat.gov.in/…" helperText="The project's own page on the official RERA website. Buyers see it as a QR code." inputProps={{ maxLength: 500, inputMode: 'url' }} /></Grid>
            <Grid item xs={12} sm={4}><Text label="Possession" value={v.possessionDate} onChange={set('possessionDate')} placeholder="e.g. Dec 2028" inputProps={{ maxLength: 40 }} /></Grid>
            <Grid item xs={6} sm={4}><Num label="Towers / blocks" value={v.totalTowers} onChange={set('totalTowers')} /></Grid>
            <Grid item xs={6} sm={4}><Num label="Total units" value={v.totalUnits} onChange={set('totalUnits')} /></Grid>
            <Grid item xs={12}>
              <Text label="Launch offer (optional)" value={v.schemeOffer} onChange={set('schemeOffer')} placeholder="e.g. No floor rise and free parking for bookings this month" inputProps={{ maxLength: 300 }} />
            </Grid>
            <Grid item xs={12}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Unit plans on offer</Typography>
              <UnitPlansEditor rows={v.unitPlans} onChange={set('unitPlans')} unit={unit} areaUnit={v.areaUnit} disabled={disabled} />
            </Grid>
          </>
        )}

        {show('basics') && (
          <>
            {titles && <GroupTitle>Property</GroupTitle>}
            <Grid item xs={12} sm={6}>
              <Select label="Type" value={v.propertyKind} onChange={set('propertyKind')} items={pairs('propertyKind')} />
            </Grid>
            {(options?.propertyTypes || []).length > 0 && (
              <Grid item xs={12} sm={6}>
                <Select label={forOwner ? 'Category (optional)' : 'Property type (CRM list)'} value={v.propertyTypeId} onChange={set('propertyTypeId')}
                  items={options.propertyTypes.map((t) => [t._id, t.name])} />
              </Grid>
            )}
            {!noBhk && (
              <Grid item xs={12} sm={6}>
                <Select label="Configuration" value={v.bhk} onChange={set('bhk')} items={(E.bhk || []).map((b) => [b, BHK_OPTIONS[b] || b])} />
              </Grid>
            )}
            <Grid item xs={12} sm={6}>
              <Text label="Project / society / building name" value={v.projectName} onChange={set('projectName')} />
            </Grid>
          </>
        )}

        {show('size') && (
          <>
            {titles && <GroupTitle>Size and building</GroupTitle>}
            <Grid item xs={12} sm={4}>
              <Select label="Area unit" value={v.areaUnit || 'SQFT'} onChange={(x) => set('areaUnit')(x || 'SQFT')} items={pairs('areaUnit')} emptyLabel="sq ft" />
            </Grid>
            {v.propertyKind === 'PLOT' ? (
              <Grid item xs={12} sm={8}><Num label="Plot area" value={v.plotArea} onChange={set('plotArea')} unit={unit} helperText={otherUnit(v.plotArea, v.areaUnit)} /></Grid>
            ) : (
              <>
                <Grid item xs={12} sm={4}>
                  <Num label="Built-up area" value={v.builtUpArea} onChange={set('builtUpArea')} unit={unit}
                    helperText={otherUnit(v.builtUpArea, v.areaUnit) || (v.carpetArea ? `Buyers see carpet ${v.carpetArea} ${unit} until you fill this` : '')} />
                </Grid>
                {v.propertyKind === 'BUNGALOW' && <Grid item xs={6} sm={4}><Num label="Plot area" value={v.plotArea} onChange={set('plotArea')} unit={unit} helperText={otherUnit(v.plotArea, v.areaUnit)} /></Grid>}
                <Grid item xs={6} sm={4}><Text label="Floor" value={v.floor} onChange={set('floor')} placeholder="e.g. 7 or Ground" /></Grid>
                <Grid item xs={6} sm={4}><Num label="Total floors" value={v.totalFloors} onChange={set('totalFloors')} /></Grid>
                <Grid item xs={6} sm={4}><Select label="Furnishing" value={v.furnishing} onChange={set('furnishing')} items={pairs('furnishing')} /></Grid>
              </>
            )}
            <Grid item xs={6} sm={4}><Select label="Facing" value={v.facing} onChange={set('facing')} items={pairs('facing')} /></Grid>
            <Grid item xs={6} sm={4}><Num label="Age (years)" value={v.ageYears} onChange={set('ageYears')} helperText={AGE_HELP} /></Grid>
            <Grid item xs={12} sm={4}><Select label="Current status" value={v.possession} onChange={set('possession')} items={pairs('possession')} /></Grid>
            {(options?.propertyConditions || []).length > 0 && (
              <Grid item xs={12} sm={6}>
                <Select label="Condition" value={v.propertyConditionId} onChange={set('propertyConditionId')} items={options.propertyConditions.map((c) => [c._id, c.name])} />
              </Grid>
            )}
            <Grid item xs={12} sm={6}><Text label="Parking" value={v.parking} onChange={set('parking')} placeholder="e.g. 1 covered, 1 open" /></Grid>
          </>
        )}

        {show('location') && (
          <>
            {titles && <GroupTitle>Location</GroupTitle>}
            <Grid item xs={12} sm={6}>
              <Autocomplete
                options={areas}
                value={selectedArea}
                onChange={(e, a) => onChange({ areaId: a ? a._id : null, ...(a ? { locality: null, city: v.city || a.city } : {}) })}
                getOptionLabel={(a) => `${a.name}${a.city ? `, ${a.city}` : ''}`}
                isOptionEqualToValue={(a, b) => a._id === b._id}
                renderInput={(params) => <TextField {...params} size="small" label="Area" helperText="Type to search" />}
              />
            </Grid>
            {!v.areaId && (
              <Grid item xs={12} sm={6}>
                <Text label="Area not in the list? Type it" value={v.locality} onChange={set('locality')} />
              </Grid>
            )}
            <Grid item xs={12} sm={6}><Text label="City" value={v.city} onChange={set('city')} /></Grid>
            <Grid item xs={12} sm={4}><Text label="Flat / unit number" value={v.unitNumber} onChange={set('unitNumber')} helperText="Private" /></Grid>
            <Grid item xs={12} sm={8}>
              <Text label="Full address" value={v.address} onChange={set('address')} multiline minRows={2}
                helperText={forOwner ? 'Only our team sees this. Buyers see the area only.' : 'Private: never shown to buyers'} />
            </Grid>
          </>
        )}

        {show('amenities') && (
          <>
            {titles && <GroupTitle>Amenities</GroupTitle>}
            <Grid item xs={12}>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
                {(options?.amenities || []).concat((v.amenities || []).filter((a) => !(options?.amenities || []).includes(a))).map((a) => {
                  const on = (v.amenities || []).includes(a);
                  return (
                    <Chip
                      key={a}
                      label={a}
                      color={on ? 'primary' : 'default'}
                      variant={on ? 'filled' : 'outlined'}
                      onClick={disabled ? undefined : () => set('amenities')(on ? v.amenities.filter((x) => x !== a) : [...(v.amenities || []), a])}
                    />
                  );
                })}
              </Box>
            </Grid>
          </>
        )}

        {show('inclusions') && (
          <>
            {titles && <GroupTitle>What comes with the home</GroupTitle>}
            <Grid item xs={12}>
              <Autocomplete
                multiple
                freeSolo
                disabled={disabled}
                options={INCLUSION_SUGGESTIONS.filter((s) => !(v.inclusions || []).includes(s))}
                value={v.inclusions || []}
                onChange={(e, list) => set('inclusions')(list.map((x) => String(x).trim()).filter(Boolean).slice(0, 30))}
                renderTags={(list, getTagProps) => list.map((x, i) => <Chip size="small" label={x} {...getTagProps({ index: i })} key={x} />)}
                renderInput={(params) => (
                  <TextField {...params} size="small" label={forOwner ? 'Furniture and fittings included (optional)' : 'Included with the home'}
                    placeholder="Pick or type, then press Enter" helperText="e.g. Sofa set, Modular kitchen with chimney, Split ACs in all bedrooms" />
                )}
              />
            </Grid>
          </>
        )}

        {show('brochure') && (
          <>
            {titles && <GroupTitle>Extras shown on the property page</GroupTitle>}
            {!(isScheme && show('scheme')) && (
              <>
                <Grid item xs={12} sm={6}><Text label="Developer / builder" value={v.developer} onChange={set('developer')} /></Grid>
                <Grid item xs={12} sm={6}><Text label="RERA number" value={v.reraNumber} onChange={set('reraNumber')} /></Grid>
              </>
            )}
            <Grid item xs={12}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>Nearby places: schools, hospitals, metro, malls (approximate distance)</Typography>
              <NearbyEditor rows={v.nearby} onChange={set('nearby')} categories={options?.nearbyCategories || DEFAULT_NEARBY_CATEGORIES} disabled={disabled} />
            </Grid>
          </>
        )}

        {show('description') && (
          <>
            {titles && <GroupTitle>Description</GroupTitle>}
            <Grid item xs={12}>
              <Text label={forOwner ? 'Anything else buyers should know?' : 'Description'} value={v.description} onChange={set('description')} multiline minRows={4}
                helperText={`${(v.description || '').length}/4000`} inputProps={{ maxLength: 4000 }} />
            </Grid>
          </>
        )}

        {show('owner') && (
          <>
            {titles && <GroupTitle>Ownership</GroupTitle>}
            <Grid item xs={12} sm={6}><Select label="Ownership" value={v.ownership} onChange={set('ownership')} items={pairs('ownership')} /></Grid>
            <Grid item xs={12} sm={6}><Text label={forOwner ? 'When do you want to sell / rent out?' : 'Owner timeline'} value={v.sellTimeline} onChange={set('sellTimeline')} /></Grid>
          </>
        )}
      </Grid>
    </Box>
  );
};

export default PropertyFields;
