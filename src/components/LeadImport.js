import React, { useMemo, useRef, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Link,
  Paper,
  Stack,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { useTheme } from '@mui/material/styles';
import useMediaQuery from '@mui/material/useMediaQuery';
import UploadFileIcon from '@mui/icons-material/UploadFile';
import DownloadIcon from '@mui/icons-material/Download';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningAmberIcon from '@mui/icons-material/WarningAmber';
import {
  validateImport,
  importLeads,
  downloadImportReport,
  downloadTemplate,
  clearValidation,
  clearImportResults,
} from '../store/slices/leadImportExportSlice';

const dmy = (iso) => {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-GB', { timeZone: 'Asia/Kolkata', day: '2-digit', month: '2-digit', year: 'numeric' });
};

// Only what the server needs to create the lead (keeps the request small)
const IMPORT_FIELDS = ['rowNumbers', 'fullName', 'phoneNumber', 'email', 'ref', 'budget', 'budgetText', 'timelineToBuy',
  'timelineText', 'phoneVerified', 'remarks', 'leadDate', 'leadType', 'leadStatus', 'nextCallDate', 'city', 'area',
  'preferredLocation', 'propertyType', 'propertyCondition', 'purposeOfBuying'];
const pick = (lead) => Object.fromEntries(IMPORT_FIELDS.map((k) => [k, lead[k]]));
const REPORT_FIELDS = ['rowNumbers', 'fullName', 'phoneNumber', 'ref', 'budgetText', 'timelineText', 'remarks', 'leadDate'];
const reportRow = (lead, outcome, message) => ({
  ...Object.fromEntries(REPORT_FIELDS.map((k) => [k, lead[k]])),
  outcome,
  message,
});

const SummaryBox = ({ label, value, color, hint }) => (
  <Paper variant="outlined" sx={{ p: 1.5, flex: 1, minWidth: 120, borderColor: color ? `${color}.main` : undefined }}>
    <Typography variant="h5" fontWeight={700} color={color ? `${color}.main` : 'text.primary'} className="tabular-nums">
      {value}
    </Typography>
    <Typography variant="body2" fontWeight={600}>{label}</Typography>
    {hint && <Typography variant="caption" color="text.secondary">{hint}</Typography>}
  </Paper>
);

/**
 * Import leads from Excel in three steps: choose a file → review & approve → result + report.
 * A phone number already in the CRM is never added again and that lead is left exactly as it is.
 */
const LeadImport = ({ open, onClose, onImportComplete }) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('md'));
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const { loading, error, validationResults: check } = useSelector((state) => state.leadImportExport);

  const [file, setFile] = useState(null);
  const [tab, setTab] = useState('new');
  const [approved, setApproved] = useState(() => new Set());
  const [filter, setFilter] = useState('');
  const [result, setResult] = useState(null); // { importedCount, results, reportRows }
  const [dragOver, setDragOver] = useState(false);

  const leads = useMemo(() => check?.leads || [], [check]);
  const byStatus = (s) => leads.filter((l) => l.status === s);
  const idOf = (l) => l.key || `row-${l.rowNumbers?.[0]}`;

  const reset = () => {
    setFile(null);
    setApproved(new Set());
    setResult(null);
    setFilter('');
    setTab('new');
    dispatch(clearValidation());
    dispatch(clearImportResults());
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClose = () => {
    if (loading) return;
    const imported = result?.importedCount > 0;
    reset();
    onClose();
    if (imported && onImportComplete) onImportComplete();
  };

  const checkFile = (f) => {
    if (!f) return;
    setFile(f);
    setResult(null);
    dispatch(validateImport(f)).then((res) => {
      if (res.payload?.leads) {
        // Every new lead starts approved; untick the ones you don't want
        setApproved(new Set(res.payload.leads.filter((l) => l.status === 'new').map(idOf)));
        setTab(res.payload.newCount ? 'new' : res.payload.existingCount ? 'exists' : 'error');
      }
    });
  };

  const toggle = (id) => setApproved((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const newLeads = byStatus('new');
  const allApproved = newLeads.length > 0 && newLeads.every((l) => approved.has(idOf(l)));
  const toggleAll = () => setApproved(allApproved ? new Set() : new Set(newLeads.map(idOf)));
  const approvedLeads = newLeads.filter((l) => approved.has(idOf(l)));

  const handleImport = async () => {
    const res = await dispatch(importLeads({ leads: approvedLeads.map(pick), fileName: check.fileName }));
    if (!res.payload?.results) return;
    const serverResults = res.payload.results;
    // Report: what was added, what was already there, what was left out, and errors
    const reportRows = [
      ...approvedLeads.map((l, i) => {
        const r = serverResults[i] || {};
        return reportRow(l, r.result === 'imported' ? 'imported' : r.result === 'exists' ? 'exists' : 'error', r.message);
      }),
      ...newLeads.filter((l) => !approved.has(idOf(l))).map((l) => reportRow(l, 'not_approved', 'Not approved, not imported')),
      ...byStatus('exists').map((l) => reportRow(l, 'exists',
        `Already in CRM as "${l.existing?.fullName || l.existing?.phoneNumber}" (${l.existing?.leadStatus || 'New'}) — kept as is`)),
      ...byStatus('error').map((l) => reportRow(l, 'error', (l.errors || []).join('; '))),
    ];
    setResult({ ...res.payload, reportRows });
  };

  const downloadReport = () => dispatch(downloadImportReport({
    fileName: check?.fileName || file?.name,
    totalRows: check?.totalRows,
    mergedRows: check?.mergedRows,
    rows: result.reportRows,
  }));

  const q = filter.trim().toLowerCase();
  const visible = byStatus(tab).filter((l) => !q
    || `${l.fullName} ${l.phoneNumber} ${l.ref || ''} ${l.remarks || ''}`.toLowerCase().includes(q));

  // ── Step 3: result ──
  const renderResult = () => {
    const count = (o) => result.reportRows.filter((r) => r.outcome === o).length;
    return (
      <Stack spacing={2} sx={{ py: 1 }}>
        <Alert severity={result.importedCount ? 'success' : 'info'} icon={<CheckCircleIcon />}>
          <strong>{result.importedCount}</strong> new lead{result.importedCount === 1 ? '' : 's'} added.
          {' '}No existing lead was changed.
        </Alert>
        <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
          <SummaryBox label="Added" value={count('imported')} color="success" />
          <SummaryBox label="Already in CRM" value={count('exists')} color="warning" hint="skipped, kept as is" />
          <SummaryBox label="Not approved" value={count('not_approved')} hint="you unticked these" />
          <SummaryBox label="Errors" value={count('error')} color="error" />
        </Stack>
        <Typography variant="body2" color="text.secondary">
          The report lists every lead from the file with what happened to it, on separate sheets.
        </Typography>
        <Box>
          <Button variant="contained" startIcon={<DownloadIcon />} onClick={downloadReport} disabled={loading}>
            Download import report (Excel)
          </Button>
        </Box>
      </Stack>
    );
  };

  // ── Step 1: choose a file ──
  const renderPicker = () => (
    <Box
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => { e.preventDefault(); setDragOver(false); checkFile(e.dataTransfer.files?.[0]); }}
      onClick={() => fileInputRef.current?.click()}
      sx={{
        border: '2px dashed',
        borderColor: dragOver ? 'primary.main' : 'divider',
        borderRadius: 2,
        p: 5,
        textAlign: 'center',
        cursor: 'pointer',
        bgcolor: dragOver ? 'action.hover' : 'transparent',
      }}
    >
      {loading ? <CircularProgress /> : <UploadFileIcon sx={{ fontSize: 48, color: 'text.secondary' }} />}
      <Typography variant="h6" sx={{ mt: 1 }}>{loading ? 'Checking file…' : 'Drop an Excel file here, or click to choose'}</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 1, maxWidth: 520, mx: 'auto' }}>
        Works with ad-lead sheets (Name, Phone, Platform, Budget, Purchase timeline, Response), the CRM export and the template.
        Numbers already in the CRM are skipped and rows with the same number are merged into one lead.
        You review everything before anything is saved.
      </Typography>
      <Button size="small" sx={{ mt: 1.5 }} onClick={(e) => { e.stopPropagation(); dispatch(downloadTemplate()); }}>
        Download template
      </Button>
    </Box>
  );

  // ── Step 2: review & approve ──
  const renderReview = () => (
    <Stack spacing={2}>
      <Typography variant="body2" color="text.secondary">
        <strong>{check.fileName}</strong> · sheet “{check.sheetName}” · {check.totalRows} rows
        {check.mergedRows > 0 && <> · <strong>{check.mergedRows}</strong> repeated rows merged (same phone number)</>}
      </Typography>
      <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
        <SummaryBox label="New leads" value={check.newCount} color="success" hint={`${approvedLeads.length} approved to import`} />
        <SummaryBox label="Already in CRM" value={check.existingCount} color="warning" hint="will be skipped, kept as is" />
        <SummaryBox label="Errors" value={check.errorCount} color="error" hint="cannot be imported" />
      </Stack>

      <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
        <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ minHeight: 36, '& .MuiTab-root': { minHeight: 36, textTransform: 'none' } }}>
          <Tab value="new" label={`New (${check.newCount})`} />
          <Tab value="exists" label={`Already in CRM (${check.existingCount})`} />
          <Tab value="error" label={`Errors (${check.errorCount})`} />
        </Tabs>
        <Box sx={{ flex: 1 }} />
        <TextField size="small" placeholder="Filter name, phone, response…" value={filter} onChange={(e) => setFilter(e.target.value)} sx={{ width: 240 }} />
      </Box>

      <TableContainer component={Paper} variant="outlined" sx={{ maxHeight: fullScreen ? 'none' : 420 }}>
        <Table size="small" stickyHeader>
          <TableHead>
            <TableRow>
              {tab === 'new' && (
                <TableCell padding="checkbox">
                  <Tooltip title={allApproved ? 'Untick all' : 'Tick all'}>
                    <Checkbox size="small" checked={allApproved} indeterminate={!allApproved && approvedLeads.length > 0} onChange={toggleAll} />
                  </Tooltip>
                </TableCell>
              )}
              <TableCell>Name</TableCell>
              <TableCell>Phone</TableCell>
              {tab === 'exists' ? (
                <>
                  <TableCell>In CRM as</TableCell>
                  <TableCell>CRM status</TableCell>
                  <TableCell>Added on</TableCell>
                </>
              ) : tab === 'error' ? (
                <TableCell>Problem</TableCell>
              ) : (
                <>
                  <TableCell>Platform</TableCell>
                  <TableCell>Budget</TableCell>
                  <TableCell>Timeline</TableCell>
                  <TableCell>Response</TableCell>
                  <TableCell>Date</TableCell>
                </>
              )}
              <TableCell>Rows</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map((l) => {
              const id = idOf(l);
              return (
                <TableRow key={id} hover selected={tab === 'new' && approved.has(id)} onClick={tab === 'new' ? () => toggle(id) : undefined} sx={{ cursor: tab === 'new' ? 'pointer' : 'default' }}>
                  {tab === 'new' && (
                    <TableCell padding="checkbox">
                      <Checkbox size="small" checked={approved.has(id)} onClick={(e) => e.stopPropagation()} onChange={() => toggle(id)} />
                    </TableCell>
                  )}
                  <TableCell>
                    {l.fullName || <em style={{ opacity: 0.6 }}>No name</em>}
                    {l.warnings?.filter((w) => !w.includes('merged into one')).length > 0 && (
                      <Tooltip title={l.warnings.join(' · ')}>
                        <WarningAmberIcon color="warning" sx={{ fontSize: 16, ml: 0.5, verticalAlign: 'text-bottom' }} />
                      </Tooltip>
                    )}
                  </TableCell>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{l.phoneNumber}</TableCell>
                  {tab === 'exists' ? (
                    <>
                      <TableCell>
                        <Link href={`/leads/view/${l.existing?._id}`} target="_blank" rel="noopener noreferrer">
                          {l.existing?.fullName || l.existing?.phoneNumber}
                        </Link>
                      </TableCell>
                      <TableCell><Chip size="small" label={l.existing?.leadStatus || 'New'} /></TableCell>
                      <TableCell>{dmy(l.existing?.createdAt)}</TableCell>
                    </>
                  ) : tab === 'error' ? (
                    <TableCell sx={{ color: 'error.main' }}>{(l.errors || []).join('; ')}</TableCell>
                  ) : (
                    <>
                      <TableCell>{l.ref}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{l.budgetText || (l.budget ? `₹${Number(l.budget).toLocaleString('en-IN')}` : '')}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{l.timelineText || l.timelineToBuy}</TableCell>
                      <TableCell sx={{ maxWidth: 260, whiteSpace: 'pre-line' }}>{l.remarks}</TableCell>
                      <TableCell>{dmy(l.leadDate)}</TableCell>
                    </>
                  )}
                  <TableCell>
                    <Tooltip title={`Row${l.rowNumbers?.length > 1 ? 's' : ''} ${(l.rowNumbers || []).join(', ')} in the file`}>
                      <span>{l.rowNumbers?.length > 1 ? `×${l.rowNumbers.length}` : l.rowNumbers?.[0]}</span>
                    </Tooltip>
                  </TableCell>
                </TableRow>
              );
            })}
            {visible.length === 0 && (
              <TableRow>
                <TableCell colSpan={9} align="center" sx={{ py: 3, color: 'text.secondary' }}>
                  {tab === 'new' ? 'No new leads in this file.' : tab === 'exists' ? 'None of these numbers are in the CRM yet.' : 'No errors.'}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </TableContainer>
      {tab === 'exists' && check.existingCount > 0 && (
        <Alert severity="info">These numbers are already in the CRM. They will not be added again and their current details, status and notes stay exactly as they are.</Alert>
      )}
    </Stack>
  );

  return (
    <Dialog open={open} onClose={handleClose} maxWidth="lg" fullWidth fullScreen={fullScreen}>
      <DialogTitle>
        Import leads
        <Typography variant="body2" color="text.secondary">
          {result ? 'Done' : check ? 'Step 2 of 2 · tick the leads to add' : 'Step 1 of 2 · choose a file'}
        </Typography>
      </DialogTitle>
      <DialogContent dividers>
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {result ? renderResult() : check ? renderReview() : renderPicker()}
        <input ref={fileInputRef} type="file" accept=".xlsx,.xls" hidden onChange={(e) => checkFile(e.target.files?.[0])} />
      </DialogContent>
      <DialogActions sx={{ px: 3, py: 1.5 }}>
        {check && !result && <Button onClick={reset} disabled={loading} sx={{ mr: 'auto' }}>Choose another file</Button>}
        <Button onClick={handleClose} disabled={loading}>{result ? 'Close' : 'Cancel'}</Button>
        {check && !result && (
          <Button variant="contained" onClick={handleImport} disabled={loading || approvedLeads.length === 0}>
            {loading ? <CircularProgress size={20} color="inherit" /> : `Import ${approvedLeads.length} approved lead${approvedLeads.length === 1 ? '' : 's'}`}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
};

export default LeadImport;
