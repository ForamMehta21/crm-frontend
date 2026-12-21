import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FormControl, MenuItem, Select, Tooltip, Box } from '@mui/material';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { fetchTenants } from '../store/slices/tenantSlice';
import { isSuperAdmin } from '../utils/roles';
import switchBusiness from '../utils/switchBusiness';

const ALL = 'all';

/**
 * Super admin only: choose which business the whole app shows ("All businesses" or one).
 * The choice is sent with every API request (X-Tenant-Id). The page reloads so every list refetches.
 */
const TenantSwitcher = ({ compact = false }) => {
  const dispatch = useDispatch();
  const { admin, activeTenantId } = useSelector((state) => state.auth);
  const { items, loaded, loading } = useSelector((state) => state.tenants);
  const superAdmin = isSuperAdmin(admin);

  useEffect(() => {
    if (superAdmin && !loaded && !loading) dispatch(fetchTenants());
  }, [dispatch, superAdmin, loaded, loading]);

  // The saved business no longer exists: go back to "All businesses" instead of
  // showing "All" in the box while every request still asks for the old business
  const missing = loaded && activeTenantId && !items.some((t) => t._id === activeTenantId);
  useEffect(() => {
    if (superAdmin && missing) switchBusiness(null);
  }, [superAdmin, missing]);

  if (!superAdmin) return null;

  // Until the list arrives, keep the chosen business selected (not "All businesses")
  const known = items.some((t) => t._id === activeTenantId);
  const value = activeTenantId ? activeTenantId : ALL;
  const options = activeTenantId && !known ? [{ _id: activeTenantId, name: 'Loading…', isActive: true }, ...items] : items;

  const handleChange = (event) => {
    const next = event.target.value === ALL ? null : event.target.value;
    if (next === activeTenantId) return;
    switchBusiness(next);
  };

  return (
    <Tooltip title="Business you are viewing" placement="bottom">
      <FormControl size="small" sx={{ minWidth: compact ? 120 : 200, maxWidth: compact ? 150 : 260 }}>
        <Select
          value={value}
          onChange={handleChange}
          inputProps={{ 'aria-label': 'Business' }}
          renderValue={(v) => (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, minWidth: 0 }}>
              <StorefrontOutlinedIcon fontSize="small" sx={{ color: 'text.secondary', flexShrink: 0 }} />
              <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {v === ALL ? 'All businesses' : options.find((t) => t._id === v)?.name || 'Business'}
              </Box>
            </Box>
          )}
        >
          <MenuItem value={ALL}>All businesses</MenuItem>
          {options.map((t) => (
            <MenuItem key={t._id} value={t._id} disabled={!known && t._id === activeTenantId}>
              {t.name}
              {!t.isActive && ' (disabled)'}
            </MenuItem>
          ))}
        </Select>
      </FormControl>
    </Tooltip>
  );
};

export default TenantSwitcher;
