import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  IconButton,
  ListItemIcon,
  Menu,
  MenuItem,
  Paper,
  Snackbar,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import WhatsAppIcon from '@mui/icons-material/WhatsApp';
import PhoneIcon from '@mui/icons-material/Phone';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import api from '../utils/api';
import { updateLead, deleteLead, fetchLeadStats } from '../store/slices/leadSlice';
import { LEAD_STATUSES } from '../constants/leads';
import { statusMeta } from '../utils/leadBot';
import { buildWaUrl } from '../utils/whatsapp';
import { CallTimeQuickEdit } from './LeadQuickEdit';

const PAGE_SIZE = 20;

// Accent colour per column (theme palette key), so the pipeline reads left → right.
const COLUMN_ACCENT = {
  'New': 'info',
  'Attempted 1': 'primary',
  'Attempted 2': 'primary',
  'Attempted 3': 'primary',
  'Follow-up': 'warning',
  'unqualified': 'grey',
  'warm': 'warning',
  'hot': 'error',
  'site visit planned': 'secondary',
  'site visit done': 'secondary',
  'booked': 'success',
  'booked somewhere else': 'grey',
};

const accentColor = (theme, status) => {
  const key = COLUMN_ACCENT[status] || 'grey';
  return key === 'grey' ? theme.palette.grey[500] : theme.palette[key].main;
};

const emptyColumn = () => ({ items: [], total: 0, page: 0, loading: true, error: null });

const relativeAge = (dateStr) => {
  if (!dateStr) return '';
  const days = Math.floor((Date.now() - new Date(dateStr).getTime()) / 86400000);
  if (days <= 0) return 'today';
  if (days === 1) return '1 day ago';
  if (days < 30) return `${days} days ago`;
  const months = Math.floor(days / 30);
  return months === 1 ? '1 month ago' : `${months} months ago`;
};

/* ------------------------------------------------------------------ */
/* Card                                                                */
/* ------------------------------------------------------------------ */

const LeadCard = ({ lead, isAdmin, showBusiness, onMove, onDelete, onLeadUpdated, onDragStart, onDragEnd, dragging }) => {
  const navigate = useNavigate();
  const [menuAnchor, setMenuAnchor] = useState(null);
  const [moveAnchor, setMoveAnchor] = useState(null);
  const qual = lead.qualificationStatus ? statusMeta(lead.qualificationStatus) : null;

  const closeMenus = () => { setMenuAnchor(null); setMoveAnchor(null); };

  return (
    <Paper
      variant="outlined"
      draggable
      onDragStart={(e) => onDragStart(e, lead)}
      onDragEnd={onDragEnd}
      sx={{
        p: 1.25,
        cursor: 'grab',
        opacity: dragging ? 0.4 : 1,
        transition: 'box-shadow .15s, transform .15s',
        '&:hover': { boxShadow: 2 },
        '&:active': { cursor: 'grabbing' },
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 0.5 }}>
        <Typography
          variant="subtitle2"
          onClick={() => navigate(`/leads/view/${lead._id}`)}
          sx={{
            flex: 1,
            minWidth: 0,
            fontWeight: 600,
            lineHeight: 1.3,
            cursor: 'pointer',
            wordBreak: 'break-word',
            '&:hover': { color: 'primary.main', textDecoration: 'underline' },
          }}
        >
          {lead.fullName || lead.phoneNumber || 'Unnamed lead'}
        </Typography>
        <IconButton
          size="small"
          sx={{ mt: -0.5, mr: -0.75 }}
          onClick={(e) => setMenuAnchor(e.currentTarget)}
          aria-label={`Actions for ${lead.fullName || lead.phoneNumber}`}
        >
          <MoreVertIcon fontSize="small" />
        </IconButton>
      </Box>

      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mt: 0.75 }}>
        {lead.leadType && <Chip label={lead.leadType} size="small" sx={{ height: 20, fontSize: '0.7rem' }} />}
        {lead.propertyCategory?.name && (
          <Chip label={lead.propertyCategory.name} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
        )}
        {lead.propertyType && (
          <Chip label={lead.propertyType} size="small" variant="outlined" sx={{ height: 20, fontSize: '0.7rem' }} />
        )}
        {qual && (
          <Tooltip title={`WhatsApp bot: ${qual.label}${lead.qualificationScore !== undefined && lead.qualificationScore !== null ? ` (score ${lead.qualificationScore}/100)` : ''}`}>
            <Chip
              size="small"
              variant="outlined"
              color={qual.color}
              label={`${qual.emoji} ${lead.qualificationScore ?? ''}`.trim()}
              sx={{ height: 20, fontSize: '0.7rem' }}
            />
          </Tooltip>
        )}
      </Box>

      {(lead.budget || lead.ref || (showBusiness && lead.tenant?.name)) && (
        <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 0.75 }}>
          {[lead.budget && `Budget: ${lead.budget}`, lead.ref && `Ref: ${lead.ref}`, showBusiness && lead.tenant?.name]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
      )}

      <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mt: 0.75, gap: 0.5 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', ml: -0.5 }}>
          {lead.phoneNumber && (
            <>
              <Tooltip title={`Call ${lead.phoneNumber}`}>
                <IconButton size="small" component="a" href={`tel:${lead.phoneNumber}`} color="primary">
                  <PhoneIcon sx={{ fontSize: 17 }} />
                </IconButton>
              </Tooltip>
              <Tooltip title="WhatsApp">
                <IconButton
                  size="small"
                  component="a"
                  href={buildWaUrl(lead.phoneNumber)}
                  target="_blank"
                  rel="noopener noreferrer"
                  sx={{ color: 'var(--crm-whatsapp, #25D366)' }}
                >
                  <WhatsAppIcon sx={{ fontSize: 17 }} />
                </IconButton>
              </Tooltip>
            </>
          )}
        </Box>
        <CallTimeQuickEdit lead={lead} emptyLabel="Next call" onSaved={onLeadUpdated} />
      </Box>

      <Typography variant="caption" color="text.disabled" component="div" sx={{ mt: 0.25 }}>
        Added {relativeAge(lead.createdAt)}
      </Typography>

      {/* Actions menu */}
      <Menu anchorEl={menuAnchor} open={Boolean(menuAnchor)} onClose={closeMenus}>
        <MenuItem onClick={(e) => setMoveAnchor(e.currentTarget)}>
          <ListItemIcon><SwapHorizIcon fontSize="small" /></ListItemIcon>
          Move to…
        </MenuItem>
        <MenuItem onClick={() => { closeMenus(); navigate(`/leads/view/${lead._id}`); }}>
          <ListItemIcon><VisibilityIcon fontSize="small" /></ListItemIcon>
          View
        </MenuItem>
        <MenuItem onClick={() => { closeMenus(); navigate(`/leads/edit/${lead._id}`); }}>
          <ListItemIcon><EditIcon fontSize="small" /></ListItemIcon>
          Edit all details
        </MenuItem>
        {isAdmin && (
          <MenuItem onClick={() => { closeMenus(); onDelete(lead); }} sx={{ color: 'error.main' }}>
            <ListItemIcon><DeleteIcon fontSize="small" color="error" /></ListItemIcon>
            Delete
          </MenuItem>
        )}
      </Menu>

      {/* "Move to" submenu — the touch-friendly alternative to dragging */}
      <Menu
        anchorEl={moveAnchor}
        open={Boolean(moveAnchor)}
        onClose={closeMenus}
        anchorOrigin={{ vertical: 'top', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        PaperProps={{ sx: { maxHeight: 360 } }}
      >
        {LEAD_STATUSES.map((s) => (
          <MenuItem
            key={s}
            selected={s === lead.leadStatus}
            onClick={() => { closeMenus(); if (s !== lead.leadStatus) onMove(lead, s); }}
            sx={{ fontSize: '0.875rem' }}
          >
            {s}
          </MenuItem>
        ))}
      </Menu>
    </Paper>
  );
};

/* ------------------------------------------------------------------ */
/* Board                                                               */
/* ------------------------------------------------------------------ */

/**
 * Kanban view of leads, one column per status. Drag a card to another column
 * (or use the card's "Move to…" menu) to change its status.
 *
 * `filters` are the list filters (search, leadType, qualificationStatus);
 * the board ignores leadStatus/page/limit because every column is a status.
 */
const LeadKanban = ({ filters, isAdmin, showBusiness }) => {
  const dispatch = useDispatch();
  const theme = useTheme();
  const token = useSelector((state) => state.auth.admin?.token);

  const [columns, setColumns] = useState(() =>
    Object.fromEntries(LEAD_STATUSES.map((s) => [s, emptyColumn()])));
  const [dragLead, setDragLead] = useState(null);
  const [overStatus, setOverStatus] = useState(null);
  const [snack, setSnack] = useState({ open: false, message: '', severity: 'success' });

  const { search = '', leadType = '', qualificationStatus = '', sortBy = 'createdAt', sortOrder = 'desc' } = filters;
  const requestId = useRef(0);

  const fetchColumn = useCallback(async (status, page) => {
    const params = new URLSearchParams({
      leadStatus: status,
      page,
      limit: PAGE_SIZE,
      sortBy,
      sortOrder,
      ...(search && { search }),
      ...(leadType && { leadType }),
      ...(qualificationStatus && { qualificationStatus }),
    });
    const { data } = await api.get(`/api/leads?${params}`, { headers: { Authorization: `Bearer ${token}` } });
    return data;
  }, [token, search, leadType, qualificationStatus, sortBy, sortOrder]);

  // (Re)load the first page of every column whenever the filters change; debounced for typing in search.
  useEffect(() => {
    const id = ++requestId.current;
    setColumns(Object.fromEntries(LEAD_STATUSES.map((s) => [s, emptyColumn()])));
    const timer = setTimeout(() => {
      LEAD_STATUSES.forEach(async (status) => {
        try {
          const data = await fetchColumn(status, 1);
          if (id !== requestId.current) return;
          setColumns((prev) => ({
            ...prev,
            [status]: { items: data.data || [], total: data.total || 0, page: 1, loading: false, error: null },
          }));
        } catch (err) {
          if (id !== requestId.current) return;
          setColumns((prev) => ({
            ...prev,
            [status]: { ...prev[status], loading: false, error: err.response?.data?.message || 'Failed to load' },
          }));
        }
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [fetchColumn]);

  const loadMore = async (status) => {
    const col = columns[status];
    setColumns((prev) => ({ ...prev, [status]: { ...prev[status], loading: true } }));
    try {
      const data = await fetchColumn(status, col.page + 1);
      setColumns((prev) => {
        const have = new Set(prev[status].items.map((l) => l._id));
        return {
          ...prev,
          [status]: {
            items: [...prev[status].items, ...(data.data || []).filter((l) => !have.has(l._id))],
            total: data.total || 0,
            page: col.page + 1,
            loading: false,
            error: null,
          },
        };
      });
    } catch (err) {
      setColumns((prev) => ({ ...prev, [status]: { ...prev[status], loading: false } }));
      setSnack({ open: true, message: err.response?.data?.message || 'Could not load more leads', severity: 'error' });
    }
  };

  // Replace a lead in whichever column holds it (e.g. after the call time is edited on a card).
  const replaceLead = useCallback((updated) => {
    if (!updated?._id) return;
    setColumns((prev) => {
      const next = { ...prev };
      Object.keys(next).forEach((s) => {
        const idx = next[s].items.findIndex((l) => l._id === updated._id);
        if (idx !== -1) {
          const items = [...next[s].items];
          items[idx] = { ...items[idx], ...updated };
          next[s] = { ...next[s], items };
        }
      });
      return next;
    });
  }, []);

  const moveLocally = (lead, from, to) => {
    setColumns((prev) => {
      if (!prev[from] || !prev[to]) return prev;
      return {
        ...prev,
        [from]: {
          ...prev[from],
          items: prev[from].items.filter((l) => l._id !== lead._id),
          total: Math.max(prev[from].total - 1, 0),
        },
        [to]: {
          ...prev[to],
          items: [{ ...lead, leadStatus: to }, ...prev[to].items.filter((l) => l._id !== lead._id)],
          total: prev[to].total + 1,
        },
      };
    });
  };

  const handleMove = async (lead, toStatus) => {
    const fromStatus = lead.leadStatus;
    if (!toStatus || fromStatus === toStatus) return;
    moveLocally(lead, fromStatus, toStatus); // optimistic
    const result = await dispatch(updateLead({ id: lead._id, lead: { leadStatus: toStatus } }));
    if (updateLead.rejected.match(result)) {
      moveLocally({ ...lead, leadStatus: toStatus }, toStatus, fromStatus); // roll back
      setColumns((prev) => ({
        ...prev,
        [fromStatus]: { ...prev[fromStatus], items: prev[fromStatus].items.map((l) => (l._id === lead._id ? lead : l)) },
      }));
      setSnack({ open: true, message: result.payload || 'Could not update status', severity: 'error' });
      return;
    }
    replaceLead(result.payload);
    dispatch(fetchLeadStats());
    setSnack({ open: true, message: `${lead.fullName || 'Lead'} → ${toStatus}`, severity: 'success' });
  };

  const handleDelete = async (lead) => {
    if (!window.confirm(`Delete lead "${lead.fullName || lead.phoneNumber}"?`)) return;
    const result = await dispatch(deleteLead(lead._id));
    if (deleteLead.rejected.match(result)) {
      setSnack({ open: true, message: result.payload || 'Could not delete lead', severity: 'error' });
      return;
    }
    setColumns((prev) => {
      const s = lead.leadStatus;
      if (!prev[s]) return prev;
      return {
        ...prev,
        [s]: { ...prev[s], items: prev[s].items.filter((l) => l._id !== lead._id), total: Math.max(prev[s].total - 1, 0) },
      };
    });
    dispatch(fetchLeadStats());
    setSnack({ open: true, message: 'Lead deleted', severity: 'success' });
  };

  /* Native HTML5 drag & drop (desktop). Touch users use the "Move to…" menu. */
  const onDragStart = (e, lead) => {
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', lead._id);
    setDragLead(lead);
  };
  const onDragEnd = () => { setDragLead(null); setOverStatus(null); };
  const onDragOver = (e, status) => {
    if (!dragLead) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (overStatus !== status) setOverStatus(status);
  };
  const onDrop = (e, status) => {
    e.preventDefault();
    const lead = dragLead;
    setDragLead(null);
    setOverStatus(null);
    if (lead) handleMove(lead, status);
  };

  return (
    <>
      <Box
        sx={{
          display: 'flex',
          gap: 1.5,
          overflowX: 'auto',
          pb: 2,
          alignItems: 'flex-start',
          // Fill the viewport so each column scrolls on its own
          height: { xs: 'auto', md: 'calc(100vh - 290px)' },
          minHeight: 420,
        }}
      >
        {LEAD_STATUSES.map((status) => {
          const col = columns[status];
          const accent = accentColor(theme, status);
          const isOver = overStatus === status && dragLead?.leadStatus !== status;
          const hasMore = col.items.length < col.total;

          return (
            <Paper
              key={status}
              elevation={0}
              onDragOver={(e) => onDragOver(e, status)}
              onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOverStatus(null); }}
              onDrop={(e) => onDrop(e, status)}
              sx={{
                flex: '0 0 280px',
                width: 280,
                maxHeight: '100%',
                display: 'flex',
                flexDirection: 'column',
                bgcolor: isOver ? alpha(accent, 0.12) : 'action.hover',
                border: '2px dashed',
                borderColor: isOver ? accent : 'transparent',
                borderTop: `3px solid ${accent}`,
                borderRadius: 2,
                transition: 'background-color .15s, border-color .15s',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', px: 1.5, py: 1 }}>
                <Typography variant="subtitle2" sx={{ fontWeight: 700, textTransform: 'capitalize' }}>
                  {status}
                </Typography>
                <Chip
                  label={col.loading && col.page === 0 ? '…' : col.total}
                  size="small"
                  sx={{ height: 20, fontWeight: 700, bgcolor: alpha(accent, 0.15), color: accent }}
                />
              </Box>

              <Box sx={{ flex: 1, overflowY: 'auto', px: 1, pb: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
                {col.error && <Alert severity="error" sx={{ py: 0 }}>{col.error}</Alert>}

                {col.items.map((lead) => (
                  <LeadCard
                    key={lead._id}
                    lead={lead}
                    isAdmin={isAdmin}
                    showBusiness={showBusiness}
                    onMove={handleMove}
                    onDelete={handleDelete}
                    onLeadUpdated={replaceLead}
                    onDragStart={onDragStart}
                    onDragEnd={onDragEnd}
                    dragging={dragLead?._id === lead._id}
                  />
                ))}

                {!col.loading && !col.error && col.items.length === 0 && (
                  <Typography variant="caption" color="text.secondary" sx={{ textAlign: 'center', py: 3 }}>
                    {dragLead ? 'Drop here' : 'No leads'}
                  </Typography>
                )}

                {col.loading && (
                  <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
                    <CircularProgress size={22} />
                  </Box>
                )}

                {!col.loading && hasMore && (
                  <Button size="small" onClick={() => loadMore(status)}>
                    Load more ({col.total - col.items.length})
                  </Button>
                )}
              </Box>
            </Paper>
          );
        })}
      </Box>

      <Snackbar
        open={snack.open}
        autoHideDuration={3000}
        onClose={() => setSnack((s) => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnack((s) => ({ ...s, open: false }))} severity={snack.severity} sx={{ width: '100%' }}>
          {snack.message}
        </Alert>
      </Snackbar>
    </>
  );
};

export default LeadKanban;
