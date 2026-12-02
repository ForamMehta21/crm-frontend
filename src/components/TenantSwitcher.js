import React, { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { FormControl, MenuItem, Select, Tooltip, Box } from '@mui/material';
import StorefrontOutlinedIcon from '@mui/icons-material/StorefrontOutlined';
import { setActiveTenant } from '../store/slices/authSlice';
import { fetchTenants } from '../store/slices/tenantSlice';
import { persistor } from '../store/store';
import { isSuperAdmin } from '../utils/roles';

const ALL = 'all';

/**
 * Super admin only: choose which business the whole app shows ("All businesses" or one).
 * The choice is sent with every API request (X-Tenant-Id). The page reloads so every list refetches.
 */
const TenantSwitcher = ({ compact = false }) => {
  const dispatch = useDispatch();
  const { admin, activeTenantId } = useSelector((state) => state.auth);
  const { items, loaded } = useSelector((state) => state.tenants);
  const superAdmin = isSuperAdmin(admin);

  useEffect(() => {
    if (superAdmin && !loaded) dispatch(fetchTenants());
  }, [dispatch, superAdmin, loaded]);

  if (!superAdmin) return null;

  const value = activeTenantId && items.some((t) => t._id === activeTenantId) ? activeTenantId : ALL;

  const handleChange = (event) => {
    const next = event.target.value === ALL ? null : event.target.value;
    dispatch(setActiveTenant(next));
    // Save the choice before reloading so the app comes back on the chosen business
    persistor.flush().then(() => window.location.reload());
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
                {v === ALL ? 'All businesses' : items.find((t) => t._id === v)?.name || 'Business'}
              </Box>
            </Box>
          )}
        >
          <MenuItem value={ALL}>All businesses</MenuItem>
          {items.map((t) => (
            <MenuItem key={t._id} value={t._id} disabled={false}>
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
