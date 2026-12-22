import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../utils/api';

const getConfig = (token) => ({
  headers: { Authorization: `Bearer ${token}` },
});

const getConfigMultipart = (token) => ({
  headers: { 
    Authorization: `Bearer ${token}`,
    'Content-Type': 'multipart/form-data'
  },
});

// Save a blob response as a file, using the server's file name when it sends one
const saveBlob = (response, fallbackName) => {
  const disposition = response.headers?.['content-disposition'] || '';
  const match = disposition.match(/filename="?([^";]+)"?/);
  const url = window.URL.createObjectURL(new Blob([response.data]));
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', match ? match[1] : fallbackName);
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

// Blob errors carry the JSON message inside the blob
const blobError = async (error, fallback) => {
  try {
    const text = await error.response?.data?.text?.();
    return JSON.parse(text).message || fallback;
  } catch {
    return error.response?.data?.message || fallback;
  }
};

/** Exports the leads matching the given list filters (all leads when none). */
export const exportLeads = createAsyncThunk('leadImportExport/export', async (filters = {}, { rejectWithValue, getState }) => {
  try {
    const { auth } = getState();
    const params = {};
    ['search', 'leadType', 'leadStatus', 'qualificationStatus', 'callDue'].forEach((k) => {
      if (filters[k]) params[k] = filters[k];
    });
    const response = await api.get('/api/leads/export', {
      ...getConfig(auth.admin.token),
      params,
      responseType: 'blob'
    });
    saveBlob(response, 'leads.xlsx');
    return { success: true };
  } catch (error) {
    return rejectWithValue(await blobError(error, 'Failed to export leads'));
  }
});

/** Downloads the Excel report of an import (rows: [{ outcome, ...lead }]). */
export const downloadImportReport = createAsyncThunk('leadImportExport/report', async (report, { rejectWithValue, getState }) => {
  try {
    const { auth } = getState();
    const response = await api.post('/api/leads/import-report', report, {
      ...getConfig(auth.admin.token),
      responseType: 'blob'
    });
    saveBlob(response, 'import-report.xlsx');
    return { success: true };
  } catch (error) {
    return rejectWithValue(await blobError(error, 'Failed to download the report'));
  }
});

export const downloadTemplate = createAsyncThunk('leadImportExport/template', async (_, { rejectWithValue, getState }) => {
  try {
    const { auth } = getState();
    const response = await api.get('/api/leads/template', {
      ...getConfig(auth.admin.token),
      responseType: 'blob'
    });
    
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'lead-import-template.xlsx');
    document.body.appendChild(link);
    link.click();
    link.remove();
    
    return { success: true };
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Failed to download template');
  }
});

export const validateImport = createAsyncThunk('leadImportExport/validate', async (file, { rejectWithValue, getState }) => {
  try {
    const { auth } = getState();
    const formData = new FormData();
    formData.append('file', file);
    
    const { data } = await api.post('/api/leads/validate-import', formData, getConfigMultipart(auth.admin.token));
    return data.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Failed to validate import file');
  }
});

export const importLeads = createAsyncThunk('leadImportExport/import', async ({ leads, fileName }, { rejectWithValue, getState }) => {
  try {
    const { auth } = getState();
    const { data } = await api.post('/api/leads/import', { leads, fileName }, getConfig(auth.admin.token));
    return data.data;
  } catch (error) {
    return rejectWithValue(error.response?.data?.message || 'Failed to import leads');
  }
});

const leadImportExportSlice = createSlice({
  name: 'leadImportExport',
  initialState: {
    loading: false,
    error: null,
    validationResults: null,
    importResults: null,
  },
  reducers: {
    clearValidation: (state) => {
      state.validationResults = null;
      state.error = null;
    },
    clearImportResults: (state) => {
      state.importResults = null;
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(exportLeads.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(exportLeads.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(exportLeads.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(downloadTemplate.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(downloadTemplate.fulfilled, (state) => {
        state.loading = false;
      })
      .addCase(downloadTemplate.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(validateImport.pending, (state) => {
        state.loading = true;
        state.error = null;
        state.validationResults = null;
      })
      .addCase(validateImport.fulfilled, (state, action) => {
        state.loading = false;
        state.validationResults = action.payload;
      })
      .addCase(validateImport.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(importLeads.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(importLeads.fulfilled, (state, action) => {
        state.loading = false;
        state.importResults = action.payload;
        state.validationResults = null;
      })
      .addCase(importLeads.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const { clearValidation, clearImportResults } = leadImportExportSlice.actions;
export default leadImportExportSlice.reducer;
