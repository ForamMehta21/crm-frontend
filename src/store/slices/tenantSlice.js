// Businesses (tenants) — super admin only
import { createSlice, createAsyncThunk } from '@reduxjs/toolkit';
import api from '../../utils/api';

const message = (error, fallback) => error.response?.data?.message || fallback;

export const fetchTenants = createAsyncThunk('tenants/fetch', async (_, { rejectWithValue }) => {
  try {
    const { data } = await api.get('/api/tenants');
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to load businesses'));
  }
});

export const createTenant = createAsyncThunk('tenants/create', async (tenant, { rejectWithValue }) => {
  try {
    const { data } = await api.post('/api/tenants', tenant);
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to create business'));
  }
});

export const updateTenant = createAsyncThunk('tenants/update', async ({ id, tenant }, { rejectWithValue }) => {
  try {
    const { data } = await api.put(`/api/tenants/${id}`, tenant);
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to update business'));
  }
});

export const createTenantAdmin = createAsyncThunk('tenants/createAdmin', async ({ id, user }, { rejectWithValue }) => {
  try {
    const { data } = await api.post(`/api/tenants/${id}/admins`, user);
    return data.data;
  } catch (error) {
    return rejectWithValue(message(error, 'Failed to create user'));
  }
});

const upsert = (items, tenant) => {
  const i = items.findIndex((t) => t._id === tenant._id);
  if (i === -1) items.push(tenant);
  else items[i] = tenant;
};

const tenantSlice = createSlice({
  name: 'tenants',
  initialState: { items: [], loading: false, loaded: false, error: null },
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(fetchTenants.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchTenants.fulfilled, (state, action) => {
        state.loading = false;
        state.loaded = true;
        state.items = action.payload;
      })
      .addCase(fetchTenants.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      })
      .addCase(createTenant.fulfilled, (state, action) => {
        upsert(state.items, action.payload);
      })
      .addCase(updateTenant.fulfilled, (state, action) => {
        upsert(state.items, action.payload);
      })
      .addCase(createTenantAdmin.fulfilled, (state, action) => {
        const tenant = state.items.find((t) => t._id === action.payload.tenant);
        if (tenant?.counts) tenant.counts.admins = (tenant.counts.admins || 0) + 1;
      });
  },
});

export default tenantSlice.reducer;
