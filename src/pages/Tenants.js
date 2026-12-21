import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Divider,
  FormControlLabel,
  Grid,
  IconButton,
  MenuItem,
  Paper,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import PersonAddAlt1OutlinedIcon from '@mui/icons-material/PersonAddAlt1Outlined';
import Layout from '../components/Layout';
import { fetchTenants, createTenant, updateTenant, createTenantAdmin } from '../store/slices/tenantSlice';
import api from '../utils/api';
import { isSuperAdmin } from '../utils/roles';

const EMPTY_TENANT = {
  name: '',
  isActive: true,
  waPhoneNumberId: '',
  waBusinessAccountId: '',
  waWebhookVerifyToken: '',
  metaApiVersion: '',
  waAccessToken: '',
  metaAppId: '',
  metaAppSecret: '',
  adminWhatsappNumber: '',
  gmailUser: '',
  gmailAppPassword: '',
  notifyEmail: '',
};

const EMPTY_USER = { name: '', email: '', password: '', role: 'admin' };

const Configured = ({ on, label }) => (
  <Chip size="small" variant={on ? 'filled' : 'outlined'} color={on ? 'success' : 'default'} label={label} />
);

// Secret fields are write-only: empty keeps the stored value, "Remove" clears it
const SecretField = ({ label, name, value, isSet, onChange, onClear, cleared }) => (
  <TextField
    fullWidth
    type="password"
    name={name}
    label={label}
    value={value}
    onChange={onChange}
    autoComplete="new-password"
    helperText={
      cleared ? (
        'Will be removed when you save'
      ) : isSet ? (
        <span>
          Saved (hidden). Type a new value to replace it, or{' '}
          <Box component="button" type="button" onClick={onClear}
            sx={{ border: 0, p: 0, bgcolor: 'transparent', color: 'error.main', cursor: 'pointer', font: 'inherit', textDecoration: 'underline' }}>
            remove it
          </Box>
          .
        </span>
      ) : (
        'Not set'
      )
    }
  />
);

const Tenants = () => {
  const dispatch = useDispatch();
  const { admin } = useSelector((state) => state.auth);
  const { items, loading, error } = useSelector((state) => state.tenants);

  const [editing, setEditing] = useState(null); // null = closed, {} = new, tenant = edit
  const [form, setForm] = useState(EMPTY_TENANT);
  const [clearSecrets, setClearSecrets] = useState({});
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  // WhatsApp connection test / webhook subscription results in the editor
  const [waCheck, setWaCheck] = useState(null);
  const [waBusy, setWaBusy] = useState('');
  // Lead Bot switch per business
  const [botBusy, setBotBusy] = useState('');
  const [botError, setBotError] = useState(null);

  const [userFor, setUserFor] = useState(null);
  const [userForm, setUserForm] = useState(EMPTY_USER);
  const [userError, setUserError] = useState('');
  const [userDone, setUserDone] = useState('');

  useEffect(() => {
    if (isSuperAdmin(admin)) dispatch(fetchTenants());
  }, [dispatch, admin]);

  if (!isSuperAdmin(admin)) {
    return (
      <Layout>
        <Container maxWidth="xl">
          <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '50vh' }}>
            <Typography variant="h6" color="error">Access Denied. Only the super admin can manage businesses.</Typography>
          </Box>
        </Container>
      </Layout>
    );
  }

  const runWaAction = async (action) => {
    setWaBusy(action);
    setWaCheck(null);
    try {
      const { data } = await api.post(`/api/tenants/${editing._id}/whatsapp/${action}`);
      setWaCheck({ action, ...data.data });
    } catch (err) {
      setWaCheck({ action, ok: false, error: err.response?.data?.message || err.message });
    }
    setWaBusy('');
  };

  const toggleLeadBot = async (tenant, enabled) => {
    setBotBusy(tenant._id);
    setBotError(null);
    try {
      await api.put(`/api/tenants/${tenant._id}/lead-bot`, { enabled });
      dispatch(fetchTenants());
    } catch (err) {
      setBotError({ name: tenant.name, errors: err.response?.data?.errors || [err.response?.data?.message || err.message] });
    }
    setBotBusy('');
  };

  const openEditor = (tenant) => {
    setWaCheck(null);
    setEditing(tenant || {});
    setClearSecrets({});
    setFormError('');
    setForm(
      tenant
        ? {
            ...EMPTY_TENANT,
            ...Object.fromEntries(Object.keys(EMPTY_TENANT).map((k) => [k, tenant[k] ?? EMPTY_TENANT[k]])),
            waAccessToken: '',
            metaAppSecret: '',
            gmailAppPassword: '',
          }
        : EMPTY_TENANT
    );
  };

  const handleChange = (e) => {
    const { name, value, checked, type } = e.target;
    setForm((f) => ({ ...f, [name]: type === 'checkbox' ? checked : value }));
    if (clearSecrets[name]) setClearSecrets((c) => ({ ...c, [name]: false }));
  };

  const save = async () => {
    if (!form.name.trim()) {
      setFormError('Business name is required');
      return;
    }
    const payload = { ...form, name: form.name.trim() };
    ['waAccessToken', 'metaAppSecret', 'gmailAppPassword'].forEach((k) => {
      if (clearSecrets[k]) payload[k] = null;
      else if (!payload[k]) delete payload[k];
    });
    setSaving(true);
    const result = editing?._id
      ? await dispatch(updateTenant({ id: editing._id, tenant: payload }))
      : await dispatch(createTenant(payload));
    setSaving(false);
    if (result.error) setFormError(result.payload || 'Save failed');
    else setEditing(null);
  };

  const openUserDialog = (tenant) => {
    setUserFor(tenant);
    setUserForm(EMPTY_USER);
    setUserError('');
    setUserDone('');
  };

  const saveUser = async () => {
    if (!userForm.name.trim() || !userForm.email.trim() || userForm.password.length < 6) {
      setUserError('Name, email and a password of at least 6 characters are required');
      return;
    }
    const result = await dispatch(createTenantAdmin({ id: userFor._id, user: userForm }));
    if (result.error) {
      setUserError(result.payload || 'Could not create the user');
    } else {
      setUserDone(`${userForm.email} can now log in to ${userFor.name}.`);
      setUserForm(EMPTY_USER);
      setUserError('');
    }
  };

  return (
    <Layout>
      <Container maxWidth="xl">
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 3, gap: 2, flexWrap: 'wrap' }}>
          <Box>
            <Typography variant="h4">Businesses</Typography>
            <Typography variant="body2" color="text.secondary">
              Each business sees only its own leads, builders, investors, users and WhatsApp campaigns.
              Property types, conditions and landmarks are shared.
            </Typography>
          </Box>
          <Button variant="contained" startIcon={<AddIcon />} onClick={() => openEditor(null)}>
            Add business
          </Button>
        </Box>

        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {botError && (
          <Alert severity="warning" sx={{ mb: 2 }} onClose={() => setBotError(null)}>
            <Typography variant="body2" fontWeight={600}>The Lead Bot for {botError.name} can't be switched on yet:</Typography>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {botError.errors.map((e) => <li key={e}><Typography variant="body2">{e}</Typography></li>)}
            </Box>
          </Alert>
        )}

        {loading && items.length === 0 ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}><CircularProgress /></Box>
        ) : (
          <TableContainer component={Paper}>
            <Table>
              <TableHead>
                <TableRow sx={{ backgroundColor: 'action.hover' }}>
                  <TableCell>Business</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Users</TableCell>
                  <TableCell align="right">Leads</TableCell>
                  <TableCell align="right">Builders</TableCell>
                  <TableCell align="right">Investors</TableCell>
                  <TableCell>Settings</TableCell>
                  <TableCell>Lead Bot</TableCell>
                  <TableCell align="right">Actions</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {items.map((t) => (
                  <TableRow key={t._id} hover>
                    <TableCell>
                      <Typography variant="body2" fontWeight={600}>{t.name}</Typography>
                      <Typography variant="caption" color="text.secondary">{t.slug}</Typography>
                    </TableCell>
                    <TableCell>
                      <Chip size="small" color={t.isActive ? 'success' : 'default'} label={t.isActive ? 'Active' : 'Disabled'} />
                    </TableCell>
                    <TableCell align="right">{t.counts?.admins ?? 0}</TableCell>
                    <TableCell align="right">{t.counts?.leads ?? 0}</TableCell>
                    <TableCell align="right">{t.counts?.builders ?? 0}</TableCell>
                    <TableCell align="right">{t.counts?.investors ?? 0}</TableCell>
                    <TableCell>
                      <Box sx={{ display: 'flex', gap: 0.75, flexWrap: 'wrap' }}>
                        <Configured on={t.hasWaAccessToken && t.waPhoneNumberId} label="WhatsApp" />
                        <Configured on={t.hasGmailAppPassword && t.gmailUser} label="Email" />
                      </Box>
                    </TableCell>
                    <TableCell>
                      <Tooltip title={t.leadBotEnabled ? 'WhatsApp Lead Bot is on' : 'Switch on the WhatsApp Lead Bot (needs WhatsApp settings and an approved intro template)'}>
                        <span>
                          <Switch
                            size="small"
                            checked={Boolean(t.leadBotEnabled)}
                            disabled={botBusy === t._id || !t.isActive}
                            onChange={(e) => toggleLeadBot(t, e.target.checked)}
                            inputProps={{ 'aria-label': `Lead Bot for ${t.name}` }}
                          />
                        </span>
                      </Tooltip>
                    </TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Add admin or agent">
                        <IconButton size="small" color="primary" onClick={() => openUserDialog(t)} aria-label={`Add user to ${t.name}`}>
                          <PersonAddAlt1OutlinedIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="Edit">
                        <IconButton size="small" color="primary" onClick={() => openEditor(t)} aria-label={`Edit ${t.name}`}>
                          <EditIcon fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                ))}
                {items.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} align="center" sx={{ py: 4, color: 'text.secondary' }}>No businesses yet.</TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}

        {/* Create / edit business */}
        <Dialog open={editing !== null} onClose={() => !saving && setEditing(null)} maxWidth="md" fullWidth>
          <DialogTitle>{editing?._id ? `Edit ${editing.name}` : 'Add business'}</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12} md={8}>
                <TextField fullWidth required autoFocus name="name" label="Business name" value={form.name} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} md={4} sx={{ display: 'flex', alignItems: 'center' }}>
                <FormControlLabel
                  control={<Switch name="isActive" checked={Boolean(form.isActive)} onChange={handleChange} />}
                  label={form.isActive ? 'Active' : 'Disabled (users cannot log in)'}
                />
              </Grid>

              <Grid item xs={12}><Divider textAlign="left"><Typography variant="overline">WhatsApp Cloud API</Typography></Divider></Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth name="waPhoneNumberId" label="Phone number ID" value={form.waPhoneNumberId} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth name="waBusinessAccountId" label="Business account ID" value={form.waBusinessAccountId} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} md={6}>
                <SecretField
                  label="Access token" name="waAccessToken" value={form.waAccessToken} onChange={handleChange}
                  isSet={editing?.hasWaAccessToken} cleared={clearSecrets.waAccessToken}
                  onClear={() => setClearSecrets((c) => ({ ...c, waAccessToken: true }))}
                />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField fullWidth name="waWebhookVerifyToken" label="Webhook verify token" value={form.waWebhookVerifyToken} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField fullWidth name="metaApiVersion" label="API version" placeholder="v18.0" value={form.metaApiVersion} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth name="metaAppId" label="Meta App ID" value={form.metaAppId} onChange={handleChange}
                  helperText="App settings → Basic in the Meta app" />
              </Grid>
              <Grid item xs={12} md={4}>
                <SecretField
                  label="Meta App Secret" name="metaAppSecret" value={form.metaAppSecret} onChange={handleChange}
                  isSet={editing?.hasMetaAppSecret} cleared={clearSecrets.metaAppSecret}
                  onClear={() => setClearSecrets((c) => ({ ...c, metaAppSecret: true }))}
                />
              </Grid>
              <Grid item xs={12} md={4}>
                <TextField fullWidth name="adminWhatsappNumber" label="Admin WhatsApp number" value={form.adminWhatsappNumber} onChange={handleChange}
                  helperText="For Lead Bot review alerts (optional)" />
              </Grid>
              {editing?._id && (
                <Grid item xs={12}>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', alignItems: 'center' }}>
                    <Button size="small" variant="outlined" disabled={Boolean(waBusy)} onClick={() => runWaAction('test')}>
                      {waBusy === 'test' ? <CircularProgress size={16} /> : 'Test WhatsApp connection'}
                    </Button>
                    <Button size="small" variant="outlined" disabled={Boolean(waBusy)} onClick={() => runWaAction('subscribe-webhook')}>
                      {waBusy === 'subscribe-webhook' ? <CircularProgress size={16} /> : 'Connect webhook'}
                    </Button>
                    <Typography variant="caption" color="text.secondary">Uses the saved settings: save changes first.</Typography>
                  </Box>
                  {waCheck && (
                    <Alert severity={waCheck.ok ? 'success' : 'error'} sx={{ mt: 1 }}>
                      {waCheck.ok && waCheck.action === 'test' && (
                        <>Connected: <b>{waCheck.info?.verified_name || '—'}</b> ({waCheck.info?.display_phone_number || '—'})
                          {' · '}quality {waCheck.info?.quality_rating || 'unknown'}
                          {waCheck.info?.name_status ? ` · display name ${waCheck.info.name_status}` : ''}</>
                      )}
                      {waCheck.ok && waCheck.action === 'subscribe-webhook' && 'Webhook connected: replies to this number now reach the CRM.'}
                      {!waCheck.ok && waCheck.error}
                    </Alert>
                  )}
                </Grid>
              )}

              <Grid item xs={12}><Divider textAlign="left"><Typography variant="overline">Email reminders (Gmail)</Typography></Divider></Grid>
              <Grid item xs={12} md={6}>
                <TextField fullWidth name="gmailUser" label="Gmail address (sender)" value={form.gmailUser} onChange={handleChange} />
              </Grid>
              <Grid item xs={12} md={6}>
                <SecretField
                  label="Gmail app password" name="gmailAppPassword" value={form.gmailAppPassword} onChange={handleChange}
                  isSet={editing?.hasGmailAppPassword} cleared={clearSecrets.gmailAppPassword}
                  onClear={() => setClearSecrets((c) => ({ ...c, gmailAppPassword: true }))}
                />
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth name="notifyEmail" label="Daily digest goes to" value={form.notifyEmail} onChange={handleChange}
                  helperText="Comma-separated. Leave empty to email the business's admins."
                />
              </Grid>
              {editing?._id === '000000000000000000000001' && (
                <Grid item xs={12}>
                  <Alert severity="info">
                    Empty settings for Goyam Consultancy fall back to the server's original WhatsApp and Gmail configuration.
                  </Alert>
                </Grid>
              )}
              {formError && <Grid item xs={12}><Alert severity="error">{formError}</Alert></Grid>}
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setEditing(null)} disabled={saving}>Cancel</Button>
            <Button variant="contained" onClick={save} disabled={saving}>
              {saving ? <CircularProgress size={22} /> : 'Save'}
            </Button>
          </DialogActions>
        </Dialog>

        {/* Add a user to a business */}
        <Dialog open={Boolean(userFor)} onClose={() => setUserFor(null)} maxWidth="sm" fullWidth>
          <DialogTitle>Add user to {userFor?.name}</DialogTitle>
          <DialogContent dividers>
            <Grid container spacing={2}>
              <Grid item xs={12}>
                <TextField fullWidth autoFocus label="Full name" value={userForm.name}
                  onChange={(e) => setUserForm((u) => ({ ...u, name: e.target.value }))} />
              </Grid>
              <Grid item xs={12} md={7}>
                <TextField fullWidth type="email" label="Email (login)" value={userForm.email}
                  onChange={(e) => setUserForm((u) => ({ ...u, email: e.target.value }))} />
              </Grid>
              <Grid item xs={12} md={5}>
                <TextField fullWidth select label="Role" value={userForm.role}
                  onChange={(e) => setUserForm((u) => ({ ...u, role: e.target.value }))}>
                  <MenuItem value="admin">Administrator</MenuItem>
                  <MenuItem value="agent">Agent</MenuItem>
                </TextField>
              </Grid>
              <Grid item xs={12}>
                <TextField fullWidth type="password" label="Password" autoComplete="new-password" value={userForm.password}
                  helperText="Minimum 6 characters"
                  onChange={(e) => setUserForm((u) => ({ ...u, password: e.target.value }))} />
              </Grid>
              {userError && <Grid item xs={12}><Alert severity="error">{userError}</Alert></Grid>}
              {userDone && <Grid item xs={12}><Alert severity="success">{userDone}</Alert></Grid>}
            </Grid>
          </DialogContent>
          <DialogActions>
            <Button onClick={() => setUserFor(null)}>Close</Button>
            <Button variant="contained" onClick={saveUser}>Create user</Button>
          </DialogActions>
        </Dialog>
      </Container>
    </Layout>
  );
};

export default Tenants;
