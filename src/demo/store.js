// The demo database lives in localStorage, one entry per region. A mutation is
// a single write, and a reset rebuilds only the profile being shown.
import {
  DEMO_SCHEMA_VERSION,
  DEMO_SESSION_KEY,
  DEMO_STORAGE_KEY,
  clearDemoCurrency,
  clearDemoHints,
  readDemoCurrency,
  readDemoRegion,
} from "./demoMode.js";
import { createDemoSeed, demoSeedId } from "./seed.js";

// The browser keeps one cached database per region; tests reset this map.
let caches = new Map();
let storageOverride = null;

// Tests point this at a small in-memory storage; the browser uses localStorage.
export const setDemoStorage = (storage) => {
  storageOverride = storage;
  caches = new Map();
};

const safeStorage = () => {
  if (storageOverride) return storageOverride;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
};

const storageKey = (region) => `${DEMO_STORAGE_KEY}.${region}`;

const persist = (region) => {
  const storage = safeStorage();
  const data = caches.get(region);
  if (!storage || !data) return false;
  try {
    storage.setItem(storageKey(region), JSON.stringify(data));
    return true;
  } catch {
    // A full or blocked storage keeps the session working in memory; the demo
    // simply forgets changes after a reload.
    return false;
  }
};

const readStored = (region) => {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(storageKey(region));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.version !== DEMO_SCHEMA_VERSION) return null;
    if (parsed?.region !== region) return null;
    // Data written by an older build is replaced, never mixed with the current
    // seed: its role addresses, people and settings may no longer match.
    if (parsed?.seedId !== demoSeedId(region)) return null;
    return parsed;
  } catch {
    return null;
  }
};

// A URL preset, or a currency already chosen for this browser session, is
// applied to the loaded data without converting a single amount: the demo
// relabels and reformats, exactly like the real app. It is applied after the
// first seed is persisted, so merely opening ?currency=AED does not rewrite the
// stored profile; an explicit settings save does.
const applyCurrency = (data) => {
  const currency = readDemoCurrency();
  if (!currency) return data;
  data.company.currency = currency;
  for (const employee of data.employees ?? []) {
    employee.salaryCurrency = currency;
  }
  for (const payslip of data.payslips ?? []) {
    payslip.currency = currency;
  }
  for (const run of data.payrollRuns ?? []) {
    run.currency = currency;
  }
  return data;
};

export const getDemoDb = (region = readDemoRegion(safeStorage())) => {
  if (!caches.has(region)) {
    const data = readStored(region) || createDemoSeed(region);
    caches.set(region, data);
    persist(region);
  }
  return applyCurrency(caches.get(region));
};

export const saveDemoDb = (region = readDemoRegion(safeStorage())) => {
  if (!caches.has(region)) return false;
  return persist(region);
};

export const getDemoSession = () => {
  const storage = safeStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(DEMO_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.role ? parsed : null;
  } catch {
    return null;
  }
};

export const setDemoSession = (role) => {
  const storage = safeStorage();
  const session = { role, signedInAt: new Date().toISOString() };
  try {
    storage?.setItem(DEMO_SESSION_KEY, JSON.stringify(session));
  } catch {
    // Nothing to do: the in-memory session still works until reload.
  }
  return session;
};

export const clearDemoSession = () => {
  const storage = safeStorage();
  try {
    storage?.removeItem(DEMO_SESSION_KEY);
  } catch {
    // Already gone.
  }
};

// Resets the profile on screen and leaves the other region's changes alone.
export const resetDemoData = (region = readDemoRegion(safeStorage())) => {
  const data = createDemoSeed(region);
  caches.set(region, data);
  persist(region);
  clearDemoCurrency();
  clearDemoSession();
  // A reset returns the demo to its first-run state, so the one-time role hint
  // is shown again on the next sign-in.
  clearDemoHints(safeStorage());
  return data;
};
