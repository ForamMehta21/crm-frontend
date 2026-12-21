import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Container,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Button,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  TextField,
  Typography,
  Box,
  CircularProgress,
  Grid,
  MenuItem,
  Menu,
  Chip,
  Alert,
  Switch,
  FormControlLabel,
  Autocomplete,
  Stack,
  List,
  ListItem,
  ListItemText,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import FileUploadOutlinedIcon from '@mui/icons-material/FileUploadOutlined';
import FileDownloadOutlinedIcon from '@mui/icons-material/FileDownloadOutlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import { useFormik } from 'formik';
import * as Yup from 'yup';
import Layout from '../components/Layout';
import { isAdminLike } from '../utils/roles';
import {
  fetchAreas,
  createArea,
  updateArea,
  deleteArea,
  exportAreasExcel,
  downloadAreaTemplate,
  importAreasExcel,
} from '../store/slices/areaSlice';

const ZONES = ['West', 'East', 'North', 'South', 'Central', 'Outskirts'];

const validationSchema = Yup.object({
  name: Yup.string().trim().required('Name is required').max(60, 'At most 60 characters'),
  city: Yup.string().trim(),
  zone: Yup.string().trim(),
  pincode: Yup.string().trim().matches(/^\d{6}$/, { message: 'Pincode must be 6 digits', excludeEmptyString: true }),
  aliases: Yup.string(),
  sortOrder: Yup.number().typeError('Enter a number').integer('Whole number').min(0).max(100000),
});

const EMPTY = { name: '', city: 'Ahmedabad', zone: '', pincode: '', aliases: '', sortOrder: 100, isActive: true };

// ---------------------------------------------------------------- import dialog

const ImportDialog = ({ open, onClose, onImported }) => {
  const fileRef = useRef(null);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const reset = () => {
    setFile(null);
    setPreview(null);
    setResult(null);
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };
  const close = () => {
    reset();
    onClose();
  };

  const choose = async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    reset();
    setFile(f);
    setBusy(true);
    try {
      setPreview(await importAreasExcel(f, { dryRun: true }));
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const runImport = async () => {
    setBusy(true);
    setError('');
    try {
      const r = await importAreasExcel(file);
      setResult(r);
      setPreview(null);
      onImported();
    } catch (err) {
      setError(err.message);
    }
    setBusy(false);
  };

  const shown = result || preview;
  const willWrite = preview && preview.created + preview.updated > 0;

  return (
    <Dialog open={open} onClose={close} maxWidth="sm" fullWidth>
      <DialogTitle>Import areas from Excel</DialogTitle>
      <DialogContent>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          Use the template or an exported sheet. New names are added and existing ones updated (matched by City + Name, or by ID).
          Nothing is deleted. Columns: Name (required), City, Zone, Pincode, Aliases, Sort Order, Active.
        </Typography>
        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 2 }}>
          <Button variant="outlined" component="label" startIcon={<FileUploadOutlinedIcon />} disabled={busy}>
            Choose .xlsx file
            <input ref={fileRef} hidden type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={choose} />
          </Button>
          {file && <Typography variant="body2" noWrap>{file.name}</Typography>}
          {busy && <CircularProgress size={20} />}
        </Stack>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

        {shown && (
          <>
            <Alert severity={result ? 'success' : 'info'} sx={{ mb: 1 }}>
              {result ? 'Imported: ' : 'Ready to import: '}
              {shown.total} rows · <b>{shown.created}</b> new · <b>{shown.updated}</b> updated · {shown.unchanged} unchanged
              {shown.errors.length ? ` · ${shown.errors.length} with errors (skipped)` : ''}
            </Alert>
            {shown.errors.length > 0 && (
              <Paper variant="outlined" sx={{ maxHeight: 200, overflow: 'auto' }}>
                <List dense>
                  {shown.errors.map((e) => (
                    <ListItem key={`${e.row}-${e.message}`}>
                      <ListItemText primary={`Row ${e.row}: ${e.message}`} />
                    </ListItem>
                  ))}
                </List>
              </Paper>
            )}
          </>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={close}>{result ? 'Close' : 'Cancel'}</Button>
        {!result && (
          <Button variant="contained" onClick={runImport} disabled={!willWrite || busy}>
            Import
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

// ---------------------------------------------------------------- page

const Areas = () => {
  const dispatch = useDispatch();
  const { items, loading } = useSelector((state) => state.areas);
  const admin = useSelector((state) => state.auth.admin);
  const canEdit = isAdminLike(admin);

  const [filters, setFilters] = useState({ search: '', zone: '', active: '' });
  const [search, setSearch] = useState('');
  const [open, setOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [formError, setFormError] = useState('');
  const [importOpen, setImportOpen] = useState(false);
  const [templateAnchor, setTemplateAnchor] = useState(null);
  const [notice, setNotice] = useState(null);

  // Typing in the search box waits a moment before asking the server
  useEffect(() => {
    const t = setTimeout(() => setFilters((f) => (f.search === search ? f : { ...f, search })), 300);
    return () => clearTimeout(t);
  }, [search]);

  useEffect(() => {
    dispatch(fetchAreas(filters));
  }, [dispatch, filters]);

  const zoneOptions = useMemo(() => [...new Set([...ZONES, ...items.map((a) => a.zone).filter(Boolean)])], [items]);

  const formik = useFormik({
    initialValues: EMPTY,
    validationSchema,
    onSubmit: async (values) => {
      setFormError('');
      const area = {
        ...values,
        sortOrder: values.sortOrder === '' ? 100 : Number(values.sortOrder),
        aliases: values.aliases.split(',').map((s) => s.trim()).filter(Boolean),
      };
      const action = editId ? await dispatch(updateArea({ id: editId, area })) : await dispatch(createArea(area));
      if (action.error) {
        setFormError(action.payload || 'Could not save the area');
        return;
      }
      handleClose();
    },
  });

  const handleOpen = () => {
    setEditId(null);
    setFormError('');
    formik.resetForm({ values: EMPTY });
    setOpen(true);
  };

  const handleEdit = (item) => {
    setEditId(item._id);
    setFormError('');
    formik.resetForm({
      values: {
        name: item.name,
        city: item.city || 'Ahmedabad',
        zone: item.zone || '',
        pincode: item.pincode || '',
        aliases: (item.aliases || []).join(', '),
        sortOrder: item.sortOrder ?? 100,
        isActive: item.isActive !== false,
      },
    });
    setOpen(true);
  };

  const handleClose = () => {
    setOpen(false);
    formik.resetForm({ values: EMPTY });
  };

  const handleDelete = async (item) => {
    if (window.confirm(`Delete the area "${item.name}"? Leads keep their typed location text.`)) {
      await dispatch(deleteArea(item._id));
    }
  };

  const toggleActive = (item) => dispatch(updateArea({ id: item._id, area: { isActive: !item.isActive } }));

  const runDownload = async (fn) => {
    setNotice(null);
    try {
      await fn();
    } catch (err) {
      setNotice({ severity: 'error', text: err.message });
    }
  };

  return (
    <Layout>
      <Container maxWidth="lg">
        <Box
          sx={{
            display: 'flex',
            flexDirection: { xs: 'column', md: 'row' },
            justifyContent: 'space-between',
            alignItems: { xs: 'flex-start', md: 'center' },
            mb: 3,
            gap: 2,
          }}
        >
          <Box>
            <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.875rem' } }}>
              Areas
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {items.length} areas shown · used by the WhatsApp Lead Bot's area question
            </Typography>
          </Box>
          {canEdit && (
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" size="small" startIcon={<DescriptionOutlinedIcon />} onClick={(e) => setTemplateAnchor(e.currentTarget)}>
                Template
              </Button>
              <Button variant="outlined" size="small" startIcon={<FileUploadOutlinedIcon />} onClick={() => setImportOpen(true)}>
                Import Excel
              </Button>
              <Button variant="outlined" size="small" startIcon={<FileDownloadOutlinedIcon />} onClick={() => runDownload(() => exportAreasExcel(filters))}>
                Export Excel
              </Button>
              <Button variant="contained" size="small" startIcon={<AddIcon />} onClick={handleOpen}>
                Add Area
              </Button>
            </Stack>
          )}
        </Box>

        <Menu anchorEl={templateAnchor} open={Boolean(templateAnchor)} onClose={() => setTemplateAnchor(null)}>
          <MenuItem onClick={() => { setTemplateAnchor(null); runDownload(() => downloadAreaTemplate(false)); }}>
            Empty import template
          </MenuItem>
          <MenuItem onClick={() => { setTemplateAnchor(null); runDownload(() => downloadAreaTemplate(true)); }}>
            Sheet with all Ahmedabad areas
          </MenuItem>
        </Menu>

        {notice && <Alert severity={notice.severity} sx={{ mb: 2 }} onClose={() => setNotice(null)}>{notice.text}</Alert>}

        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} sm={6}>
              <TextField fullWidth size="small" label="Search name, alias or pincode" value={search} onChange={(e) => setSearch(e.target.value)} />
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField fullWidth size="small" select label="Zone" value={filters.zone} onChange={(e) => setFilters({ ...filters, zone: e.target.value })}>
                <MenuItem value="">All zones</MenuItem>
                {zoneOptions.map((z) => <MenuItem key={z} value={z}>{z}</MenuItem>)}
              </TextField>
            </Grid>
            <Grid item xs={6} sm={3}>
              <TextField fullWidth size="small" select label="Status" value={filters.active} onChange={(e) => setFilters({ ...filters, active: e.target.value })}>
                <MenuItem value="">All</MenuItem>
                <MenuItem value="true">Active</MenuItem>
                <MenuItem value="false">Inactive</MenuItem>
              </TextField>
            </Grid>
          </Grid>
        </Paper>

        {loading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
            <CircularProgress />
          </Box>
        ) : items.length === 0 ? (
          <Alert severity="info">
            No areas found. {canEdit ? 'Add one, or import the "Sheet with all Ahmedabad areas" from the Template menu.' : ''}
          </Alert>
        ) : (
          <TableContainer component={Paper} className="responsive-table">
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Name</TableCell>
                  <TableCell>Zone</TableCell>
                  <TableCell>Other spellings</TableCell>
                  <TableCell>Pincode</TableCell>
                  <TableCell>Order</TableCell>
                  <TableCell>Status</TableCell>
                  {canEdit && <TableCell align="right">Actions</TableCell>}
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((item) => (
                  <TableRow key={item._id} className="responsive-row" sx={{ opacity: item.isActive === false ? 0.6 : 1 }}>
                    <TableCell data-label="Name">
                      {item.name}
                      {item.city && item.city !== 'Ahmedabad' && <Typography variant="caption" color="text.secondary"> · {item.city}</Typography>}
                    </TableCell>
                    <TableCell data-label="Zone">{item.zone || '—'}</TableCell>
                    <TableCell data-label="Other spellings">{(item.aliases || []).join(', ') || '—'}</TableCell>
                    <TableCell data-label="Pincode">{item.pincode || '—'}</TableCell>
                    <TableCell data-label="Order">{item.sortOrder}</TableCell>
                    <TableCell data-label="Status">
                      <Chip
                        size="small"
                        label={item.isActive === false ? 'Inactive' : 'Active'}
                        color={item.isActive === false ? 'default' : 'success'}
                        variant="outlined"
                        onClick={canEdit ? () => toggleActive(item) : undefined}
                      />
                    </TableCell>
                    {canEdit && (
                      <TableCell data-label="Actions" align="right">
                        <IconButton color="primary" size="small" onClick={() => handleEdit(item)} aria-label={`Edit ${item.name}`}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                        <IconButton color="error" size="small" onClick={() => handleDelete(item)} aria-label={`Delete ${item.name}`}>
                          <DeleteIcon fontSize="small" />
                        </IconButton>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        <Dialog open={open} onClose={handleClose} maxWidth="sm" fullWidth>
          <DialogTitle>{editId ? 'Edit Area' : 'Add Area'}</DialogTitle>
          <form onSubmit={formik.handleSubmit}>
            <DialogContent>
              {formError && <Alert severity="error" sx={{ mb: 1 }}>{formError}</Alert>}
              <TextField
                fullWidth margin="normal" name="name" label="Area name" autoFocus
                value={formik.values.name} onChange={formik.handleChange}
                error={formik.touched.name && Boolean(formik.errors.name)}
                helperText={(formik.touched.name && formik.errors.name) || `${formik.values.name.length}/60 · WhatsApp shows the first 24 characters`}
              />
              <Grid container spacing={2}>
                <Grid item xs={12} sm={6}>
                  <TextField fullWidth margin="normal" name="city" label="City" value={formik.values.city} onChange={formik.handleChange} />
                </Grid>
                <Grid item xs={12} sm={6}>
                  <Autocomplete
                    freeSolo options={zoneOptions} value={formik.values.zone}
                    onInputChange={(_, v) => formik.setFieldValue('zone', v)}
                    renderInput={(p) => <TextField {...p} fullWidth margin="normal" label="Zone" />}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth margin="normal" name="pincode" label="Pincode" value={formik.values.pincode} onChange={formik.handleChange}
                    error={formik.touched.pincode && Boolean(formik.errors.pincode)} helperText={formik.touched.pincode && formik.errors.pincode}
                    inputProps={{ inputMode: 'numeric', maxLength: 6 }}
                  />
                </Grid>
                <Grid item xs={6}>
                  <TextField
                    fullWidth margin="normal" name="sortOrder" label="Sort order" type="number" value={formik.values.sortOrder} onChange={formik.handleChange}
                    error={formik.touched.sortOrder && Boolean(formik.errors.sortOrder)}
                    helperText={(formik.touched.sortOrder && formik.errors.sortOrder) || 'Lower first; bot lists the first 9'}
                  />
                </Grid>
              </Grid>
              <TextField
                fullWidth margin="normal" name="aliases" label="Other spellings (comma separated)"
                value={formik.values.aliases} onChange={formik.handleChange}
                helperText="What leads may type instead, e.g. Prahladnagar. The bot recognises these."
              />
              <FormControlLabel
                control={<Switch checked={formik.values.isActive} onChange={(e) => formik.setFieldValue('isActive', e.target.checked)} />}
                label="Active (shown in the bot)"
              />
            </DialogContent>
            <DialogActions>
              <Button onClick={handleClose}>Cancel</Button>
              <Button type="submit" variant="contained" disabled={formik.isSubmitting}>
                {editId ? 'Update' : 'Create'}
              </Button>
            </DialogActions>
          </form>
        </Dialog>

        <ImportDialog open={importOpen} onClose={() => setImportOpen(false)} onImported={() => dispatch(fetchAreas(filters))} />
      </Container>
    </Layout>
  );
};

export default Areas;
