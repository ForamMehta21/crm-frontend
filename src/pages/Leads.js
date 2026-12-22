import React, { useEffect, useRef, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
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
  TextField,
  Typography,
  Box,
  CircularProgress,
  Grid,
  MenuItem,
  Chip,
  TablePagination,
  TableSortLabel,
  Tooltip,
  Snackbar,
  Alert,
  LinearProgress,
  InputAdornment,
  ToggleButton,
  ToggleButtonGroup,
} from '@mui/material';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import SearchIcon from '@mui/icons-material/Search';
import DownloadIcon from '@mui/icons-material/Download';
import UploadIcon from '@mui/icons-material/Upload';
import DescriptionIcon from '@mui/icons-material/Description';
import VisibilityIcon from '@mui/icons-material/Visibility';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import ClearIcon from '@mui/icons-material/Clear';
import TableRowsIcon from '@mui/icons-material/TableRows';
import ViewKanbanIcon from '@mui/icons-material/ViewKanban';
import LeadKanban from '../components/LeadKanban';
import Layout from '../components/Layout';
import { QUAL_STATUS, statusMeta } from '../utils/leadBot';
import LeadImport from '../components/LeadImport';
import LeadQuickEditDrawer from '../components/LeadQuickEditDrawer';
import { LeadStatusQuickEdit, CallTimeQuickEdit } from '../components/LeadQuickEdit';
import {
  fetchLeads,
  deleteLead,
} from '../store/slices/leadSlice';
import { exportLeads, downloadTemplate } from '../store/slices/leadImportExportSlice';
import { fetchTodayFollowUps } from '../store/slices/notificationSlice';
import { buildWaUrl } from '../utils/whatsapp';
import {
  LEAD_TYPES as leadTypes,
  LEAD_STATUSES as leadStatuses,
  PROPERTY_PREFERENCE_COLORS as propertyPreferenceColors,
} from '../constants/leads';
import { isAdminLike } from '../utils/roles';
import useShowBusiness from '../utils/useShowBusiness';

// Quick filters on the next call date (sent to the API as ?callDue=)
const CALL_FILTERS = [
  { value: '', label: 'All leads' },
  { value: 'followup', label: "Today's follow-ups", color: 'secondary', adminOnly: true },
  { value: 'today', label: "Today's calls", color: 'success' },
  { value: 'overdue', label: 'Overdue calls', color: 'error' },
  { value: 'upcoming', label: 'Upcoming', color: 'info' },
  { value: 'none', label: 'No call set', color: 'warning' },
];

const FILTERS_KEY = 'leadsFilters';

const Leads = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { items, loading, pagination } = useSelector((state) => state.leads);
  const { admin } = useSelector((state) => state.auth);
  const showBusiness = useShowBusiness();
  const isAdmin = isAdminLike(admin);
  const { followUps, followUpsDone } = useSelector((state) => state.notifications);

  const [importOpen, setImportOpen] = useState(false);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });
  const [editLead, setEditLead] = useState(null);
  const searchRef = useRef(null);
  const [view, setView] = useState(() => localStorage.getItem('leadsView') || 'table');

  const handleViewChange = (_, next) => {
    if (!next) return;
    setView(next);
    localStorage.setItem('leadsView', next);
  };

  // Read ?status and ?type from URL (set by Dashboard card clicks)
  const queryParams = new URLSearchParams(location.search);
  const urlStatus = queryParams.get('status') || '';
  const urlType = queryParams.get('type') || '';

  // Filters survive going to a lead and coming back (per browser tab); a Dashboard link wins
  const [filters, setFilters] = useState(() => {
    const defaults = {
      leadType: '',
      leadStatus: '',
      qualificationStatus: '',
      callDue: '',
      search: '',
      page: 1,
      limit: 10,
      sortBy: 'createdAt',
      sortOrder: 'desc',
    };
    let saved = {};
    try { saved = JSON.parse(sessionStorage.getItem(FILTERS_KEY)) || {}; } catch { saved = {}; }
    const merged = { ...defaults, ...saved };
    if (urlStatus || urlType) return { ...merged, leadStatus: urlStatus, leadType: urlType, page: 1 };
    return merged;
  });
  const [searchInput, setSearchInput] = useState(filters.search);

  useEffect(() => {
    sessionStorage.setItem(FILTERS_KEY, JSON.stringify(filters));
    if (view === 'table') dispatch(fetchLeads(filters));
  }, [dispatch, filters, view]);

  // Today's follow-up picks: count for the chip, and a "done" mark on each row
  useEffect(() => {
    if (isAdmin) dispatch(fetchTodayFollowUps());
  }, [dispatch, isAdmin]);
  const followUpByLead = Object.fromEntries((followUps || []).map((p) => [p.lead?._id, p]));

  // ?filter=followup (e.g. from the notification) opens the follow-up view
  useEffect(() => {
    if (queryParams.get('filter') === 'followup') setCallDue('followup');
  }, [location.search]); // eslint-disable-line react-hooks/exhaustive-deps

  // Search as you type (after a short pause), no button needed
  useEffect(() => {
    if (searchInput.trim() === filters.search.trim()) return undefined;
    const t = setTimeout(() => setFilters((f) => ({ ...f, search: searchInput.trim(), page: 1 })), 400);
    return () => clearTimeout(t);
  }, [searchInput, filters.search]);

  // Press "/" anywhere on the page to jump to search
  useEffect(() => {
    const onKey = (e) => {
      const tag = (e.target.tagName || '').toLowerCase();
      if (e.key === '/' && !['input', 'textarea', 'select'].includes(tag) && !e.target.isContentEditable) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const setCallDue = (value) => {
    // Call-based views read best soonest-first
    const sort = value === 'today' || value === 'overdue' || value === 'upcoming'
      ? { sortBy: 'nextCallDate', sortOrder: 'asc' }
      : { sortBy: 'createdAt', sortOrder: 'desc' };
    setFilters((f) => ({ ...f, callDue: value, ...sort, page: 1 }));
  };

  const activeFilterCount = ['leadType', 'leadStatus', 'qualificationStatus', 'callDue', 'search']
    .filter((k) => filters[k]).length;

  const clearAllFilters = () => {
    setSearchInput('');
    setFilters((f) => ({
      ...f, leadType: '', leadStatus: '', qualificationStatus: '', callDue: '', search: '',
      sortBy: 'createdAt', sortOrder: 'desc', page: 1,
    }));
  };

  const handleDelete = (id) => {
    if (window.confirm('Are you sure you want to delete this lead?')) {
      dispatch(deleteLead(id)).then(() => {
        dispatch(fetchLeads(filters));
      });
    }
  };

  const handleExport = () => {
    // Exports what the list shows: same search and filters
    dispatch(exportLeads(filters)).then((res) => {
      if (exportLeads.rejected.match(res)) setSnack({ open: true, message: res.payload || 'Export failed', severity: 'error' });
    });
  };

  const handleDownloadTemplate = () => {
    dispatch(downloadTemplate());
  };

  const handleImportComplete = () => {
    dispatch(fetchLeads(filters));
  };

  const handleFilterChange = (e) => {
    setFilters({ ...filters, [e.target.name]: e.target.value, page: 1 });
  };

  const handlePageChange = (event, newPage) => {
    setFilters({ ...filters, page: newPage + 1 });
  };

  const handleRowsPerPageChange = (event) => {
    setFilters({ ...filters, limit: parseInt(event.target.value, 10), page: 1 });
  };

  const handleSortChange = (column) => {
    const isCurrentColumn = filters.sortBy === column;
    setFilters({
      ...filters,
      sortBy: column,
      sortOrder: isCurrentColumn && filters.sortOrder === 'asc' ? 'desc' : 'asc',
      page: 1,
    });
  };

  return (
    <Layout>
      <Container maxWidth="xl">
        <Box 
          sx={{ 
            display: 'flex', 
            flexDirection: { xs: 'column', md: 'row' },
            justifyContent: 'space-between', 
            alignItems: { xs: 'flex-start', md: 'center' },
            mb: 3,
            gap: 2
          }}
        >
          <Typography variant="h4" sx={{ fontSize: { xs: '1.5rem', md: '1.875rem' } }}>
            Leads Management
          </Typography>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, alignItems: 'center' }}>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={view}
              onChange={handleViewChange}
              aria-label="Leads view"
            >
              <ToggleButton value="table" aria-label="Table view" sx={{ px: 1.25, py: 0.5, gap: 0.5, textTransform: 'none' }}>
                <TableRowsIcon fontSize="small" /> Table
              </ToggleButton>
              <ToggleButton value="board" aria-label="Board view" sx={{ px: 1.25, py: 0.5, gap: 0.5, textTransform: 'none' }}>
                <ViewKanbanIcon fontSize="small" /> Board
              </ToggleButton>
            </ToggleButtonGroup>
            {isAdmin && (
              <Button
                variant="outlined"
                color="primary"
                startIcon={<DescriptionIcon />}
                onClick={handleDownloadTemplate}
                size="small"
              >
                Template
              </Button>
            )}
            {isAdmin && (
              <Tooltip title={activeFilterCount > 0 ? `Export the ${pagination.total ?? ''} leads matching the current filters` : 'Export all leads'}>
                <Button
                  variant="outlined"
                  color="success"
                  startIcon={<DownloadIcon />}
                  onClick={handleExport}
                  size="small"
                >
                  {activeFilterCount > 0 ? 'Export filtered' : 'Export'}
                </Button>
              </Tooltip>
            )}
            {isAdmin && (
              <Button
                variant="outlined"
                color="info"
                startIcon={<UploadIcon />}
                onClick={() => setImportOpen(true)}
                size="small"
              >
                Import
              </Button>
            )}
            <Button
              variant="contained"
              color="primary"
              startIcon={<AddIcon />}
              onClick={() => navigate('/leads/new')}
              size="small"
            >
              Add Lead
            </Button>
          </Box>
        </Box>

        {/* Filter Bar */}
        <Paper sx={{ p: 2, mb: 3 }}>
          <Grid container spacing={2} alignItems="center">
            <Grid item xs={12} md={view === 'table' ? 4 : 6}>
              <TextField
                fullWidth
                size="small"
                inputRef={searchRef}
                placeholder="Search name, phone, email, ref, location, remarks…  ( / )"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') setFilters((f) => ({ ...f, search: searchInput.trim(), page: 1 }));
                  if (e.key === 'Escape') setSearchInput('');
                }}
                InputProps={{
                  startAdornment: (
                    <InputAdornment position="start"><SearchIcon fontSize="small" /></InputAdornment>
                  ),
                  endAdornment: searchInput ? (
                    <InputAdornment position="end">
                      <IconButton size="small" aria-label="Clear search" onClick={() => setSearchInput('')}>
                        <ClearIcon fontSize="small" />
                      </IconButton>
                    </InputAdornment>
                  ) : null,
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                select
                size="small"
                name="leadType"
                label="Lead Type"
                value={filters.leadType}
                onChange={handleFilterChange}
              >
                <MenuItem value="">All</MenuItem>
                {leadTypes.map((type) => (
                  <MenuItem key={type} value={type}>{type}</MenuItem>
                ))}
              </TextField>
            </Grid>

            {view === 'table' && <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                select
                size="small"
                name="leadStatus"
                label="Status"
                value={filters.leadStatus}
                onChange={handleFilterChange}
              >
                <MenuItem value="">All</MenuItem>
                {leadStatuses.map((status) => (
                  <MenuItem key={status} value={status}>{status}</MenuItem>
                ))}
              </TextField>
            </Grid>}
            <Grid item xs={12} sm={6} md={2}>
              <TextField
                fullWidth
                select
                size="small"
                name="qualificationStatus"
                label="WhatsApp bot"
                value={filters.qualificationStatus}
                onChange={handleFilterChange}
              >
                <MenuItem value="">All</MenuItem>
                {Object.keys(QUAL_STATUS).map((k) => (
                  <MenuItem key={k} value={k}>{QUAL_STATUS[k].emoji} {QUAL_STATUS[k].label}</MenuItem>
                ))}
                <MenuItem value="NONE">Not asked yet</MenuItem>
              </TextField>
            </Grid>
          </Grid>
          {view === 'table' && (
            <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
              {CALL_FILTERS.filter((c) => !c.adminOnly || isAdmin).map((c) => {
                const active = filters.callDue === c.value;
                const label = c.value === 'followup' && followUps?.length
                  ? `${c.label} (${followUpsDone}/${followUps.length} done)`
                  : c.label;
                return (
                  <Chip
                    key={c.value || 'all'}
                    label={label}
                    size="small"
                    clickable
                    color={active ? (c.color || 'primary') : 'default'}
                    variant={active ? 'filled' : 'outlined'}
                    onClick={() => setCallDue(c.value)}
                  />
                );
              })}
              <Box sx={{ flex: 1 }} />
              <Typography variant="body2" color="text.secondary">
                {pagination.total ?? 0} lead{pagination.total === 1 ? '' : 's'}
              </Typography>
              {activeFilterCount > 0 && (
                <Button size="small" onClick={clearAllFilters} startIcon={<ClearIcon fontSize="small" />} sx={{ textTransform: 'none' }}>
                  Clear filters
                </Button>
              )}
            </Box>
          )}
        </Paper>

        {view === 'board' ? (
          <LeadKanban filters={filters} isAdmin={isAdmin} showBusiness={showBusiness} />
        ) : loading && items.length === 0 ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', mt: 4 }}>
            <CircularProgress />
          </Box>
        ) : (
          <>
            {loading && <LinearProgress sx={{ mb: '-4px' }} />}
            <TableContainer component={Paper} className="responsive-table">
              <Table size="small">
                <TableHead>
                  <TableRow sx={{ backgroundColor: 'action.hover' }}>
                    {/* Sortable: Name */}
                    <TableCell sortDirection={filters.sortBy === 'fullName' ? filters.sortOrder : false}>
                      <TableSortLabel
                        active={filters.sortBy === 'fullName'}
                        direction={filters.sortBy === 'fullName' ? filters.sortOrder : 'asc'}
                        onClick={() => handleSortChange('fullName')}
                      >
                        Name
                      </TableSortLabel>
                    </TableCell>

                    {/* Sortable: Type */}
                    <TableCell sortDirection={filters.sortBy === 'leadType' ? filters.sortOrder : false}>
                      <TableSortLabel
                        active={filters.sortBy === 'leadType'}
                        direction={filters.sortBy === 'leadType' ? filters.sortOrder : 'asc'}
                        onClick={() => handleSortChange('leadType')}
                      >
                        Type
                      </TableSortLabel>
                    </TableCell>

                    <TableCell>Phone</TableCell>
                    {showBusiness && <TableCell>Business</TableCell>}



                    <TableCell>Ref</TableCell>
                    <TableCell>Property Type</TableCell>
                    <TableCell>Prop. Preference</TableCell>

                    {/* Sortable: Status */}
                    <TableCell sortDirection={filters.sortBy === 'leadStatus' ? filters.sortOrder : false}>
                      <TableSortLabel
                        active={filters.sortBy === 'leadStatus'}
                        direction={filters.sortBy === 'leadStatus' ? filters.sortOrder : 'asc'}
                        onClick={() => handleSortChange('leadStatus')}
                      >
                        Status
                      </TableSortLabel>
                    </TableCell>

                    {/* Sortable: Next Call */}
                    <TableCell sortDirection={filters.sortBy === 'nextCallDate' ? filters.sortOrder : false}>
                      <TableSortLabel
                        active={filters.sortBy === 'nextCallDate'}
                        direction={filters.sortBy === 'nextCallDate' ? filters.sortOrder : 'asc'}
                        onClick={() => handleSortChange('nextCallDate')}
                      >
                        Next Call
                      </TableSortLabel>
                    </TableCell>

                    <TableCell align="right">Actions</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {items.map((item) => (
                    <TableRow key={item._id} hover className="responsive-row">
                      <TableCell
                        data-label="Name"
                        sx={{ cursor: 'pointer', '&:hover': { textDecoration: 'underline', color: 'primary.main' } }}
                        onClick={() => setEditLead(item)}
                      >
                        {item.fullName || <em style={{ opacity: 0.6 }}>No name</em>}
                        {followUpByLead[item._id] && (
                          <Tooltip title={followUpByLead[item._id].done ? "Today's follow-up: done" : "Today's follow-up: pending"}>
                            <Chip
                              size="small"
                              label={followUpByLead[item._id].done ? '✓ Follow-up' : 'Follow-up'}
                              color={followUpByLead[item._id].done ? 'success' : 'secondary'}
                              variant={followUpByLead[item._id].done ? 'outlined' : 'filled'}
                              sx={{ ml: 0.75, height: 20, fontSize: '0.7rem' }}
                            />
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell data-label="Type">
                        <Chip label={item.leadType} size="small" />
                      </TableCell>
                      <TableCell data-label="Phone">
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <a href={`tel:${item.phoneNumber}`} style={{ textDecoration: 'none', color: 'inherit' }}>
                            {item.phoneNumber}
                          </a>
                          {item.phoneNumber && (
                            <a
                              href={buildWaUrl(item.phoneNumber)}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', color: 'var(--crm-whatsapp, #25D366)', textDecoration: 'none', padding: '3px', borderRadius: '50%', lineHeight: 0 }}
                            >
                              <WhatsAppIcon style={{ fontSize: 18 }} />
                            </a>
                          )}
                        </Box>
                      </TableCell>
                      {showBusiness && <TableCell data-label="Business">{item.tenant?.name || '—'}</TableCell>}

                      <TableCell data-label="Ref">{item.ref || '-'}</TableCell>
                      <TableCell data-label="Property Type">{item.propertyType || '-'}</TableCell>
                      <TableCell data-label="Prop. Pref">
                        {item.propertyPreference ? (
                          <Chip
                            label={item.propertyPreference}
                            size="small"
                            color={propertyPreferenceColors[item.propertyPreference] || 'default'}
                          />
                        ) : '-'}
                      </TableCell>
                      <TableCell data-label="Status">
                        <LeadStatusQuickEdit lead={item} />
                        {item.qualificationStatus && (
                          <Tooltip title={`WhatsApp bot: ${statusMeta(item.qualificationStatus).label}${item.qualificationScore !== undefined ? ` (score ${item.qualificationScore}/100)` : ''}`}>
                            <Chip
                              sx={{ ml: 0.5 }}
                              size="small"
                              variant="outlined"
                              color={statusMeta(item.qualificationStatus).color}
                              label={`${statusMeta(item.qualificationStatus).emoji} ${item.qualificationScore ?? ''}`.trim()}
                            />
                          </Tooltip>
                        )}
                      </TableCell>
                      <TableCell data-label="Next Call">
                        <CallTimeQuickEdit lead={item} dateFormat="dmy" emptyLabel="Set date" />
                      </TableCell>
                      <TableCell data-label="Actions" align="right" sx={{ whiteSpace: 'nowrap' }}>
                        <Tooltip title="View lead">
                          <IconButton color="info" onClick={() => navigate(`/leads/view/${item._id}`)} size="small">
                            <VisibilityIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Quick edit">
                          <IconButton color="primary" onClick={() => setEditLead(item)} size="small">
                            <EditIcon fontSize="small" />
                          </IconButton>
                        </Tooltip>
                        {isAdmin && (
                          <IconButton color="error" onClick={() => handleDelete(item._id)} size="small">
                            <DeleteIcon fontSize="small" />
                          </IconButton>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                  {items.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={9 + (showBusiness ? 1 : 0)} align="center" sx={{ py: 4, color: 'text.secondary' }}>
                        {activeFilterCount > 0 ? (
                          <>No leads match these filters. <Button size="small" onClick={clearAllFilters}>Clear filters</Button></>
                        ) : 'No leads found.'}
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </TableContainer>
            <TablePagination
              component="div"
              count={pagination.total}
              page={pagination.page - 1}
              onPageChange={handlePageChange}
              rowsPerPage={filters.limit}
              onRowsPerPageChange={handleRowsPerPageChange}
              rowsPerPageOptions={[5, 10, 25, 50]}
            />
          </>
        )}

        {isAdmin && (
          <LeadImport
            open={importOpen}
            onClose={() => setImportOpen(false)}
            onImportComplete={handleImportComplete}
          />
        )}
      </Container>

      <LeadQuickEditDrawer
        lead={editLead}
        open={Boolean(editLead)}
        onClose={() => setEditLead(null)}
        onSaved={() => setSnack({ open: true, message: 'Lead updated', severity: 'success' })}
      />

      <Snackbar
        open={snack.open}
        autoHideDuration={3000}
        onClose={() => setSnack({ ...snack, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack({ ...snack, open: false })} severity={snack.severity} sx={{ width: '100%' }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </Layout>
  );
};

export default Leads;
