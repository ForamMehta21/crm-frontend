// Property management: API calls, labels and small helpers shared by the CRM and public pages
import axios from 'axios';
import api, { API_URL } from './api';

// Public pages (no login): a plain client, so a 401 there never logs a CRM user out
export const publicApi = axios.create({ baseURL: API_URL });

export const STATUS_META = {
  DRAFT: { label: 'Draft', color: 'default' },
  AWAITING_OWNER: { label: 'Awaiting owner', color: 'info' },
  SUBMITTED: { label: 'Needs review', color: 'warning' },
  PUBLISHED: { label: 'Published', color: 'success' },
  SOLD: { label: 'Sold', color: 'secondary' },
  RENTED: { label: 'Rented', color: 'secondary' },
  ARCHIVED: { label: 'Archived', color: 'default' },
};

export const SOURCE_LABELS = {
  MANUAL: 'Added by team',
  OWNER_LINK: 'Owner form',
  WHATSAPP_BOT: 'WhatsApp bot',
  META_ADS: 'Meta ads',
  IMPORT: 'Import',
};

export const SHARE_STATE = {
  NOT_OPENED: { label: 'Not opened', color: 'default' },
  OPENED: { label: 'Opened', color: 'success' },
  EXPIRED: { label: 'Expired', color: 'default' },
  REVOKED: { label: 'Cancelled', color: 'default' },
  LOCKED: { label: 'Locked (wrong passwords)', color: 'error' },
  VIEW_LIMIT: { label: 'View limit reached', color: 'default' },
};

export const BHK_LABEL = (b) => (!b ? '' : b === '1RK' ? '1 RK' : `${b} BHK`);

export const errorText = (err, fallback = 'Something went wrong') => {
  const d = err?.response?.data;
  if (d?.errors?.length) return d.errors;
  return [d?.message || err?.message || fallback];
};

export const formatDateTime = (iso) =>
  iso ? new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

export const formatDate = (iso) =>
  iso ? new Date(iso).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: 'numeric' }) : '—';

// wa.me link: opens WhatsApp (app or web) with the text ready to send to this number
export const whatsappLink = (phone, text) => {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.length === 10) d = `91${d}`;
  return `https://wa.me/${d}?text=${encodeURIComponent(text || '')}`;
};

// Saves a PDF the API returned as a file
export const saveBlob = (blob, fileName) => {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
};

// Reads the server's message out of a failed blob request (e.g. a PDF download that returned JSON)
export const blobError = async (err) => {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      const json = JSON.parse(await data.text());
      return json.message || 'Download failed';
    } catch {
      return 'Download failed';
    }
  }
  return errorText(err, 'Download failed').join(' ');
};

const MULTIPART = { headers: { 'Content-Type': 'multipart/form-data' } };
const aiForm = (files, fields) => {
  const fd = new FormData();
  Object.entries(fields).forEach(([k, v]) => fd.append(k, v));
  files.forEach((f) => fd.append('files', f));
  return fd;
};

export const propertyApi = {
  list: (params) => api.get('/api/properties', { params }).then((r) => r.data),
  options: () => api.get('/api/properties/options').then((r) => r.data.data),
  get: (id) => api.get(`/api/properties/${id}`).then((r) => r.data.data),
  create: (body) => api.post('/api/properties', body).then((r) => r.data.data),
  update: (id, body) => api.put(`/api/properties/${id}`, body).then((r) => r.data.data),
  remove: (id) => api.delete(`/api/properties/${id}`).then((r) => r.data),
  status: (id, action) => api.post(`/api/properties/${id}/status`, { action }).then((r) => r.data.data),
  upload: (id, files, kind) => {
    const fd = new FormData();
    Array.from(files).forEach((f) => fd.append('files', f));
    fd.append('kind', kind);
    return api.post(`/api/properties/${id}/media`, fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
  },
  // AI upload: text, PDFs and images. aiImport makes drafts; aiRead only suggests changes; aiPhotos adds the photos found
  aiImport: (text, files, allowDuplicates) => api.post('/api/properties/ai-import', aiForm(files, { text, allowDuplicates: String(Boolean(allowDuplicates)) }), MULTIPART).then((r) => r.data.data),
  aiRead: (id, text, files) => api.post(`/api/properties/${id}/ai-read`, aiForm(files, { text }), MULTIPART).then((r) => r.data.data),
  aiPhotos: (id, files, captions) => api.post(`/api/properties/${id}/ai-photos`, aiForm(files, { captions: JSON.stringify(captions) }), MULTIPART).then((r) => r.data),
  arrange: (id, body) => api.put(`/api/properties/${id}/media`, body).then((r) => r.data.data),
  removeMedia: (id, mediaId) => api.delete(`/api/properties/${id}/media/${mediaId}`).then((r) => r.data.data),
  ownerLink: (id, body) => api.post(`/api/properties/${id}/owner-link`, body).then((r) => r.data.data),
  revokeOwnerLink: (id) => api.delete(`/api/properties/${id}/owner-link`).then((r) => r.data.data),
  shares: (id) => api.get(`/api/properties/${id}/shares`).then((r) => r.data.data),
  createShare: (id, body) => api.post(`/api/properties/${id}/shares`, body).then((r) => r.data.data),
  revokeShare: (id, shareId) => api.delete(`/api/properties/${id}/shares/${shareId}`).then((r) => r.data),
  shareViews: (id, shareId) => api.get(`/api/properties/${id}/shares/${shareId}/views`).then((r) => r.data.data),
  activity: (id) => api.get(`/api/properties/${id}/activity`).then((r) => r.data.data),
  branding: () => api.get('/api/branding').then((r) => r.data.data),
  saveBranding: (body) => api.put('/api/branding', body).then((r) => r.data.data),
  uploadLogo: (file) => {
    const fd = new FormData();
    fd.append('file', file);
    return api.post('/api/branding/logo', fd, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data.data);
  },
  removeLogo: () => api.delete('/api/branding/logo').then((r) => r.data.data),
};

export const ownerFormApi = {
  get: (token) => publicApi.get(`/api/public/property-form/${token}`).then((r) => r.data.data),
  save: (token, body) => publicApi.put(`/api/public/property-form/${token}`, body).then((r) => r.data.data),
  upload: (token, file, kind, onProgress) => {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('kind', kind);
    return publicApi.post(`/api/public/property-form/${token}/media`, fd, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress: (e) => onProgress && e.total && onProgress(Math.round((e.loaded / e.total) * 100)),
    }).then((r) => r.data.data);
  },
  removeMedia: (token, mediaId) => publicApi.delete(`/api/public/property-form/${token}/media/${mediaId}`).then((r) => r.data),
  submit: (token, body) => publicApi.post(`/api/public/property-form/${token}/submit`, body).then((r) => r.data.data),
};

export const publicPropertyApi = {
  get: (slug) => publicApi.get(`/api/public/p/${slug}`).then((r) => r.data.data),
  enquiry: (slug, body) => publicApi.post(`/api/public/p/${slug}/enquiry`, body).then((r) => r.data.data),
  teaser: (token) => publicApi.get(`/api/public/s/${token}`).then((r) => r.data.data),
  unlock: (token, password) => publicApi.post(`/api/public/s/${token}/unlock`, { password }).then((r) => r.data.data),
  ask: (slug, body) => publicApi.post(`/api/public/p/${slug}/ask`, body).then((r) => r.data.data),
  shareAsk: (token, body) => publicApi.post(`/api/public/s/${token}/ask`, body).then((r) => r.data.data),
  shareEvent: (token, body) => publicApi.post(`/api/public/s/${token}/event`, body),
  shareEnquiry: (token, body) => publicApi.post(`/api/public/s/${token}/enquiry`, body).then((r) => r.data.data),
};

/**
 * Shrinks a phone photo before upload (max 2000 px, JPEG): faster on mobile data. HEIC and files the
 * browser cannot draw are sent as they are (the server converts them).
 */
export const shrinkImage = (file, max = 2000) => new Promise((resolve) => {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 600 * 1024) {
    resolve(file);
    return;
  }
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      URL.revokeObjectURL(url);
      resolve(blob && blob.size < file.size ? new File([blob], file.name.replace(/\.\w+$/, '.jpg'), { type: 'image/jpeg' }) : file);
    }, 'image/jpeg', 0.85);
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
    resolve(file);
  };
  img.src = url;
});
