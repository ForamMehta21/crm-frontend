// Price guide tab: usual price range per area / property type / configuration, used to score how
// realistic a seller's expected price is. Editable in the table or by CSV export / import.
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert, Autocomplete, Box, Button, CircularProgress, IconButton, MenuItem, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import { Card, NumberField, SectionBar } from './common';
import { errorText, formatRupees, leadBotApi } from '../../../utils/leadBot';

const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;

const parseCsv = (text) => {
  const rows = [];
  for (const line of text.split(/\r?\n/).filter((l) => l.trim())) {
    const cells = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (quoted) {
        if (ch === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (ch === '"') quoted = false; else cur += ch;
      } else if (ch === '"') quoted = true;
      else if (ch === ',') { cells.push(cur); cur = ''; } else cur += ch;
    }
    cells.push(cur);
    rows.push(cells.map((c) => c.trim()));
  }
  return rows;
};

const PriceGuideTab = ({ data }) => {
  const [rows, setRows] = useState(null);
  const [original, setOriginal] = useState('[]');
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState([]);
  const [saved, setSaved] = useState(false);
  const fileRef = useRef(null);

  const seller = data.flow.seller || [];
  const typeQ = seller.find((q) => q.id === (data.scoring.seller || []).find((f) => f.type === 'priceRealism')?.typeQuestion) || seller[0];
  const configQ = seller.find((q) => q.id === (data.scoring.seller || []).find((f) => f.type === 'priceRealism')?.configQuestion);
  // Price guide areas are stored as the area name in lower case (that is what the bot compares)
  const areaName = (key) => (data.areas || []).find((a) => a.name.toLowerCase() === String(key).toLowerCase())?.name;

  const load = async () => {
    const r = await leadBotApi.priceGuide();
    setRows(r);
    setOriginal(JSON.stringify(r));
  };
  useEffect(() => { load().catch((err) => setErrors(errorText(err))); }, []);

  const set = (i, k, v) => { setSaved(false); setRows((rs) => rs.map((r, j) => (j === i ? { ...r, [k]: v } : r))); };
  const dirty = rows && JSON.stringify(rows) !== original;

  const save = async () => {
    setSaving(true);
    setErrors([]);
    try {
      await leadBotApi.savePriceGuide(rows);
      await load();
      setSaved(true);
    } catch (err) {
      setErrors(errorText(err));
    }
    setSaving(false);
  };

  const exportCsv = () => {
    const lines = [['area', 'area_name', 'property_type', 'config', 'min_price', 'max_price'].join(',')];
    rows.forEach((r) => lines.push([r.area, areaName(r.area) || r.area, r.propertyType, r.config, r.minPrice, r.maxPrice].map(csvCell).join(',')));
    const url = URL.createObjectURL(new Blob([lines.join('\n')], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'lead-bot-price-guide.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async (file) => {
    const parsed = parseCsv(await file.text());
    const [header, ...body] = parsed;
    const idx = (name) => header.findIndex((h) => h.toLowerCase() === name);
    if (idx('area') < 0 || idx('property_type') < 0 || idx('min_price') < 0 || idx('max_price') < 0) {
      setErrors(['The CSV needs the columns area, property_type, config, min_price, max_price (export once to get the format).']);
      return;
    }
    setSaved(false);
    setRows(body.map((c) => ({
      area: c[idx('area')],
      propertyType: c[idx('property_type')],
      config: idx('config') >= 0 ? c[idx('config')] : '',
      minPrice: Number(c[idx('min_price')]),
      maxPrice: Number(c[idx('max_price')]),
    })));
  };

  if (!rows) return <CircularProgress />;

  return (
    <>
      <Card
        title="Seller price guide"
        subtitle="The usual price range for each area and property type. A seller's expected price is compared with it (Scoring tab → Price realism). Areas without a row get the 'no price guide' points."
        action={(
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button size="small" onClick={exportCsv}>Export CSV</Button>
            <Button size="small" onClick={() => fileRef.current?.click()}>Import CSV</Button>
            <input ref={fileRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => { if (e.target.files[0]) importCsv(e.target.files[0]); e.target.value = ''; }} />
          </Box>
        )}
      >
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell sx={{ minWidth: 200 }}>Area</TableCell>
              <TableCell>Property type</TableCell>
              <TableCell>Configuration</TableCell>
              <TableCell>Usual from ₹</TableCell>
              <TableCell>Usual up to ₹</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i}>
                <TableCell>
                  <Autocomplete freeSolo size="small" options={(data.areas || []).map((a) => a.name.toLowerCase())}
                    getOptionLabel={(key) => areaName(key) || key}
                    value={r.area || ''} onChange={(_, v) => set(i, 'area', v || '')} onInputChange={(_, v, reason) => reason === 'input' && set(i, 'area', v)}
                    renderInput={(p) => <TextField {...p} placeholder="Area" />} />
                </TableCell>
                <TableCell>
                  <TextField size="small" select value={r.propertyType || ''} onChange={(e) => set(i, 'propertyType', e.target.value)} sx={{ minWidth: 150 }}>
                    {(typeQ?.options || []).map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell>
                  <TextField size="small" select value={r.config || ''} onChange={(e) => set(i, 'config', e.target.value)} sx={{ minWidth: 130 }}>
                    <MenuItem value="">Any</MenuItem>
                    {(configQ?.options || []).map((o) => <MenuItem key={o.id} value={o.id}>{o.label}</MenuItem>)}
                  </TextField>
                </TableCell>
                <TableCell><NumberField value={r.minPrice} onChange={(v) => set(i, 'minPrice', v)} helperText={formatRupees(r.minPrice)} /></TableCell>
                <TableCell><NumberField value={r.maxPrice} onChange={(v) => set(i, 'maxPrice', v)} helperText={formatRupees(r.maxPrice)} /></TableCell>
                <TableCell>
                  <IconButton size="small" onClick={() => { setSaved(false); setRows((rs) => rs.filter((_, j) => j !== i)); }} aria-label="Remove row"><DeleteOutlineIcon fontSize="small" /></IconButton>
                </TableCell>
              </TableRow>
            ))}
            {rows.length === 0 && (
              <TableRow><TableCell colSpan={6}><Typography variant="body2" color="text.secondary">No rows yet.</Typography></TableCell></TableRow>
            )}
          </TableBody>
        </Table>
        <Button size="small" startIcon={<AddIcon />} sx={{ mt: 1 }}
          onClick={() => { setSaved(false); setRows((rs) => [...rs, { area: '', propertyType: typeQ?.options?.[0]?.id || '', config: '', minPrice: 0, maxPrice: 0 }]); }}>
          Add row
        </Button>
        <Alert severity="info" sx={{ mt: 2 }}>Typed area names are matched without regard to capitals, exactly as the seller types them.</Alert>
      </Card>
      <SectionBar dirty={dirty} saving={saving} onSave={save} onDiscard={() => setRows(JSON.parse(original))} errors={errors} saved={saved} />
    </>
  );
};

export default PriceGuideTab;
