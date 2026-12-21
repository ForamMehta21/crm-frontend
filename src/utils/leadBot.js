// WhatsApp Lead Bot helpers shared by the Lead Bot pages and the lead screens
import api from './api';

export const QUAL_STATUS = {
  IMPORTANT: { label: 'Important', color: 'error', emoji: '🔥' },
  ADMIN_REVIEW: { label: 'Admin review', color: 'warning', emoji: '⚠️' },
  UNQUALIFIED: { label: 'Unqualified', color: 'default', emoji: '❌' },
  NO_RESPONSE: { label: 'No response', color: 'default', emoji: '…' },
};

export const statusMeta = (status, labels) => {
  const base = QUAL_STATUS[status] || { label: status || '—', color: 'default', emoji: '' };
  return { ...base, label: labels?.[status] || base.label };
};

export const STATE_LABELS = {
  PICKED: 'Picked',
  INTRO_SENT: 'Intro sent',
  REMINDER_SENT: 'Reminder sent',
  IN_PROGRESS: 'Answering',
  COMPLETED: 'Completed',
  NOT_INTERESTED: 'Not interested',
  OPTED_OUT: 'Opted out (STOP)',
  NO_RESPONSE: 'No response',
  EXPIRED: 'Stopped halfway',
  CANCELLED: 'Cancelled',
  FAILED: 'Failed to send',
};

export const errorText = (err, fallback = 'Something went wrong') => {
  const d = err?.response?.data;
  if (d?.errors?.length) return d.errors;
  return [d?.message || err?.message || fallback];
};

export const leadBotApi = {
  settings: () => api.get('/api/lead-bot/settings').then((r) => r.data.data),
  saveSection: (section, value) => api.put(`/api/lead-bot/settings/${section}`, value).then((r) => r.data.data),
  resetSection: (section) => api.post(`/api/lead-bot/settings/${section}/reset`).then((r) => r.data.data),
  saveGeneral: (value) => api.put('/api/lead-bot/settings/general', value).then((r) => r.data.data),
  saveAiProvider: (value) => api.put('/api/lead-bot/settings/ai-provider', value).then((r) => r.data.data),
  setEnabled: (enabled) => api.put('/api/lead-bot/enabled', { enabled }).then((r) => r.data.data),
  testAi: (body) => api.post('/api/lead-bot/ai/test', body).then((r) => r.data.data),
  templates: () => api.get('/api/lead-bot/templates').then((r) => r.data),
  submitTemplates: (keys) => api.post('/api/lead-bot/templates/submit', { keys }).then((r) => r.data.data),
  testConversation: () => api.post('/api/lead-bot/test-conversation').then((r) => r.data.data),
  stopTests: () => api.post('/api/lead-bot/test-conversation/stop').then((r) => r.data.data),
  scorePreview: (body) => api.post('/api/lead-bot/score-preview', body).then((r) => r.data.data),
  healthCheck: () => api.post('/api/lead-bot/health-check').then((r) => r.data.data),
  review: (status) => api.get('/api/lead-bot/review', { params: { status } }).then((r) => r.data.data),
  decide: (sessionId, body) => api.post(`/api/lead-bot/review/${sessionId}`, body).then((r) => r.data),
  sessions: (params) => api.get('/api/lead-bot/sessions', { params }).then((r) => r.data.data),
  session: (id) => api.get(`/api/lead-bot/sessions/${id}`).then((r) => r.data.data),
  resume: (id) => api.post(`/api/lead-bot/sessions/${id}/resume`).then((r) => r.data),
  leadSessions: (leadId) => api.get(`/api/lead-bot/leads/${leadId}`).then((r) => r.data.data),
  stats: () => api.get('/api/lead-bot/stats').then((r) => r.data.data),
  audit: () => api.get('/api/lead-bot/audit').then((r) => r.data.data),
  priceGuide: () => api.get('/api/lead-bot/price-guide').then((r) => r.data.data),
  savePriceGuide: (rows) => api.put('/api/lead-bot/price-guide', { rows }).then((r) => r.data.data),
};

export const formatDateTime = (iso) =>
  iso
    ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
    : '—';

// ₹ amount as "75 L" / "1.5 Cr"
export const formatRupees = (n) => {
  if (n === null || n === undefined || n === '') return '—';
  const v = Number(n);
  if (v >= 1e7) return `₹${+(v / 1e7).toFixed(2)} Cr`;
  if (v >= 1e5) return `₹${+(v / 1e5).toFixed(2)} L`;
  return `₹${v.toLocaleString('en-IN')}`;
};

export const deepCopy = (v) => JSON.parse(JSON.stringify(v));
