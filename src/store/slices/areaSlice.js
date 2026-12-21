import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../utils/api';

// City areas (Ahmedabad). The auth token is added by utils/api.js.
const message = (error, fallback) => error.response?.data?.message || fallback;

export const fetchAreas = createAsyncThunk('areas/fetch', async (filters = {}, { rejectWithValue }) => {
  try {
    const params = Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== '' && v !== undefined));
    const { data } = await api.get('/api/areas', { params });
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to fetch areas'));
  }
});

export const createArea = createAsyncThunk('areas/create', async (area, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/api/areas', area);
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to create area'));
  }
});

export const updateArea = createAsyncThunk('areas/update', async ({ id, area }, { rejectWithValue }) => {
  try {
    const { data } = await api.put(`/api/areas/${id}`, area);
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to update area'));
  }
});

export const deleteArea = createAsyncThunk('areas/delete', async (id, { rejectWithValue }) => {
  try {
    await api.delete(`/api/areas/${id}`);
    return id;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to delete area'));
  }
});

// ---- Excel (plain helpers: the page shows their result itself)

const saveBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

// Blob error bodies are JSON: read the message out of them
const blobMessage = async (error, fallback) => {
  try {
    const text = await error.response?.data?.text?.();
    return JSON.parse(text).message || fallback;
  } catch {
    return message(error, fallback);
  }
};

const download = async (url, params, filename, fallback) => {
  try {
    const res = await api.get(url, { params, responseType: 'blob' });
    saveBlob(res.data, filename);
  } catch (error) {
    throw new Error(await blobMessage(error, fallback));
  }
};

export const exportAreasExcel = (filters = {}) => {
  const params = Object.fromEntries(Object.entries(filters).filter(([k, v]) => v !== '' && k !== 'search'));
  return download('/api/areas/export', params, `areas-export-${new Date().toISOString().slice(0, 10)}.xlsx`, 'Failed to export areas');
};

export const downloadAreaTemplate = (full = false) =>
  download('/api/areas/template', full ? { full: 'true' } : {}, full ? 'ahmedabad-areas.xlsx' : 'areas-import-template.xlsx', 'Failed to download the template');

// Returns { total, created, updated, unchanged, errors: [{ row, message }] }
export const importAreasExcel = async (file, { dryRun = false } = {}) => {
  const form = new FormData();
  form.append('file', file);
  try {
    const { data } = await api.post(`/api/areas/import${dryRun ? '?dryRun=true' : ''}`, form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data.data;
  } catch (error) {
    throw new Error(message(error, 'Failed to import areas'));
  }
};

const areaSlice = createSlice({
  name: 'areas',
  initialState: {
    items: [],
    loading: false,
    error: null,
  },
  reducers: {
    clearAreaError: (state) => {
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchAreas.pending, (state) => {
        state.loading = true;
      })
      .addCase(fetchAreas.fulfilled, (state, action) => {
        state.loading = false;
        state.items = action.payload;
      })
      .addCase(fetchAreas.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createArea.fulfilled, (state, action) => {
        state.items.unshift(action.payload);
      })
      .addCase(updateArea.fulfilled, (state, action) => {
        const index = state.items.findIndex((item) => item._id === action.payload._id);
        if (index !== -1) state.items[index] = action.payload;
      })
      .addCase(deleteArea.fulfilled, (state, action) => {
        state.items = state.items.filter((item) => item._id !== action.payload);
      });
  },
});

export const { clearAreaError } = areaSlice.actions;
export default areaSlice.reducer;
