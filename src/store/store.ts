import { configureStore, combineReducers } from "@reduxjs/toolkit";
import authReducer from "./slices/authSlice";
import { persistReducer, persistStore } from "redux-persist";
import type { PersistMigrate } from "redux-persist";
import createWebStorage from "redux-persist/lib/storage/createWebStorage";
import {
  getEndingToken,
  getSessionSnapshot,
  readStoredToken,
} from "@/lib/session";

interface PersistedAuth {
  token: string | null;
  reference: string | null;
}

function readPersistedAuth(value: string): PersistedAuth {
  const root = JSON.parse(value);
  return JSON.parse(root.auth);
}

const noopStorage = {
  getItem: () => Promise.resolve(null),
  setItem: () => Promise.resolve(),
  removeItem: () => Promise.resolve(),
};

// Browser persistence stays in localStorage; server rendering needs no storage.
const storage =
  typeof window !== "undefined" ? createWebStorage("local") : noopStorage;

const sessionStorage = {
  ...storage,
  setItem: (key: string, value: string) => {
    if (typeof window !== "undefined" && key === "persist:root") {
      try {
        const next = readPersistedAuth(value);
        // A queued write from account A cannot overwrite account B's auth.
        if (next.token !== readStoredToken()) return Promise.resolve();
        const existing = localStorage.getItem(key);
        if (
          getSessionSnapshot().ending &&
          existing &&
          readPersistedAuth(existing).token !== getEndingToken()
        ) {
          return Promise.resolve();
        }
      } catch {
        return Promise.reject(
          new Error("Cannot persist authentication state."),
        );
      }
    }
    return storage.setItem(key, value);
  },
};

const rootReducer = combineReducers({
  auth: authReducer,
});

const migratePersistedAuth: PersistMigrate = async (state) => {
  if (!state) return state;
  const defaults = authReducer(undefined, { type: "@@session/rehydrate" });
  const incoming = "auth" in state ? state.auth : undefined;
  const saved =
    incoming && typeof incoming === "object" && !Array.isArray(incoming)
      ? (incoming as Record<string, unknown>)
      : {};
  const auth = { ...defaults, ...saved };
  const capabilities = saved.capabilities;

  // Root reconciliation replaces auth as a whole, so restore missing defaults here.
  // These cached values never replace the existing backend session verification.
  return {
    ...state,
    auth: {
      ...auth,
      roles: Array.isArray(auth.roles) ? auth.roles : [],
      permissions:
        Array.isArray(auth.permissions) &&
        auth.permissions.every((code) => typeof code === "string")
          ? auth.permissions
          : [],
      menu: Array.isArray(auth.menu) ? auth.menu : [],
      capabilities: {
        can_manage_user_bypass:
          capabilities !== null &&
          typeof capabilities === "object" &&
          "can_manage_user_bypass" in capabilities &&
          capabilities.can_manage_user_bypass === true,
      },
      isAuthenticated:
        auth.isAuthenticated === true &&
        typeof auth.token === "string" &&
        auth.token.trim().length > 0,
    },
  };
};

const persistConfig = {
  key: "root",
  storage: sessionStorage,
  whitelist: ["auth"],
  migrate: migratePersistedAuth,
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

export const store = configureStore({
  reducer: persistedReducer,
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        ignoredActions: [
          "persist/PERSIST",
          "persist/REHYDRATE",
          "persist/FLUSH",
        ],
      },
    }),
});

export const persistor = persistStore(store);

export async function clearPersistedSession(
  owner: PersistedAuth,
): Promise<boolean> {
  try {
    await persistor.flush();
    const currentToken = readStoredToken();
    if (currentToken !== null && currentToken !== owner.token) return true;
    const value = localStorage.getItem("persist:root");
    if (!value) return true;
    const persisted = readPersistedAuth(value);
    if (persisted.token !== null && persisted.token !== owner.token)
      return true;
    if (persisted.reference !== null && persisted.reference !== owner.reference)
      return true;
    const root = JSON.parse(value);
    // Preserve unrelated persisted slices if the whitelist grows later.
    root.auth = JSON.stringify(
      authReducer(undefined, { type: "@@session/reset" }),
    );
    localStorage.setItem("persist:root", JSON.stringify(root));
    return true;
  } catch {
    return false;
  }
}

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
