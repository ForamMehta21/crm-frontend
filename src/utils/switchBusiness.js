import { setActiveTenant } from '../store/slices/authSlice';
import store, { persistor } from '../store/store';

/**
 * Super admin: switch the business the whole app shows (null = all businesses).
 * The choice is saved first, then the page reloads so every list and screen refetches
 * for the new business (nothing from the previous business is left on screen).
 */
const switchBusiness = async (tenantId) => {
  store.dispatch(setActiveTenant(tenantId || null));
  try {
    await persistor.flush();
  } finally {
    window.location.reload();
  }
};

export default switchBusiness;
