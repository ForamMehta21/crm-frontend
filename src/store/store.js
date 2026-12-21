import { configureStore } from '@reduxjs/toolkit';
import { persistStore, persistReducer, FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import { combineReducers } from '@reduxjs/toolkit';
import authReducer from './slices/authSlice';
import propertyTypeReducer from './slices/propertyTypeSlice';
import propertyConditionReducer from './slices/propertyConditionSlice';
import landmarkReducer from './slices/landmarkSlice';
import areaReducer from './slices/areaSlice';
import leadReducer from './slices/leadSlice';
import leadImportExportReducer from './slices/leadImportExportSlice';
import builderReducer from './slices/builderSlice';
import investorReducer from './slices/investorSlice';
import userReducer from './slices/userSlice';
import whatsappReducer from './slices/whatsappSlice';
import notificationReducer from './slices/notificationSlice';
import tenantReducer from './slices/tenantSlice';
import { setStore } from './storeAccessor';

const persistConfig = {
  key: 'root',
  storage,
  whitelist: [], // auth is saved on its own (below)
};

// Older versions saved the whole auth state (including isInitialized) under "root".
// With that flag saved, the app never re-checked the login, so an old role stuck.
// Move the login and the chosen business to the new "auth" key (no logout), drop the rest.
// This runs before the store is created, so it is done before anything is read back.
try {
  const oldRoot = window.localStorage.getItem('persist:root');
  if (oldRoot) {
    const oldAuth = JSON.parse(JSON.parse(oldRoot).auth || 'null');
    if (oldAuth?.admin?.token && !window.localStorage.getItem('persist:auth')) {
      window.localStorage.setItem(
        'persist:auth',
        JSON.stringify({
          admin: JSON.stringify(oldAuth.admin),
          activeTenantId: JSON.stringify(oldAuth.activeTenantId || null),
          _persist: JSON.stringify({ version: -1, rehydrated: true }),
        })
      );
    }
    window.localStorage.removeItem('persist:root');
  }
} catch {
  /* unreadable old data: ignore, the user just logs in again */
}

// Only the login and the chosen business are saved in the browser. Flags such as
// isInitialized must start fresh on every page load, so the app always re-checks the
// login with the server (and picks up the current role) instead of trusting old data.
const authPersistConfig = {
  key: 'auth',
  storage,
  whitelist: ['admin', 'activeTenantId'],
};

const rootReducer = combineReducers({
  auth: persistReducer(authPersistConfig, authReducer),
  propertyTypes: propertyTypeReducer,
  propertyConditions: propertyConditionReducer,
  landmarks: landmarkReducer,
  areas: areaReducer,
  leads: leadReducer,
  leadImportExport: leadImportExportReducer,
  builders: builderReducer,
  investors: investorReducer,
  users: userReducer,
  whatsapp: whatsappReducer,
  notifications: notificationReducer,
  tenants: tenantReducer,
});

const persistedReducer = persistReducer(persistConfig, rootReducer);

const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [FLUSH, REHYDRATE, PAUSE, PERSIST, PURGE, REGISTER],
      },
    }),
});

export const persistor = persistStore(store);
setStore(store);
export default store;
