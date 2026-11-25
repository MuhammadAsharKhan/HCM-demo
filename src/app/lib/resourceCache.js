// A tiny client cache for read-only screens. A cached value paints at once and
// the caller still refreshes it in the background, so a reload or a return to
// the dashboard never waits on the API for data it already had. It survives a
// closed tab so reopening the app feels the same as switching back to it.
const PREFIX = "hcm.cache.";
const MAX_BYTES = 200_000;

const memory = new Map();

const browserStore = () => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // Private mode or a blocked storage policy.
    return null;
  }
};

export const readCache = (key, ttlMs = 120_000) => {
  if (!key) return null;

  const now = Date.now();
  const inMemory = memory.get(key);
  if (inMemory) {
    if (now - inMemory.at < ttlMs) return inMemory.value;
    memory.delete(key);
  }

  const storage = browserStore();
  if (!storage) return null;

  try {
    const raw = storage.getItem(PREFIX + key);
    if (!raw) return null;

    const entry = JSON.parse(raw);
    if (!entry || typeof entry.at !== "number" || now - entry.at >= ttlMs) {
      storage.removeItem(PREFIX + key);
      return null;
    }

    memory.set(key, entry);
    return entry.value;
  } catch {
    return null;
  }
};

export const writeCache = (key, value, ttlMs = 120_000) => {
  if (!key) return;

  const entry = { at: Date.now(), value };
  memory.set(key, entry);

  const storage = browserStore();
  if (!storage) return;

  try {
    const raw = JSON.stringify(entry);
    if (raw.length > MAX_BYTES) return;
    storage.setItem(PREFIX + key, raw);
  } catch {
    // A full or unavailable store only costs the next read.
  }
};

export const clearCache = (key) => {
  if (!key) return;
  memory.delete(key);

  const storage = browserStore();
  if (!storage) return;
  try {
    storage.removeItem(PREFIX + key);
  } catch {
    // Ignore a blocked store.
  }
};

export const clearAllCache = () => {
  memory.clear();

  const storage = browserStore();
  if (!storage) return;

  try {
    const keys = [];
    for (let index = 0; index < storage.length; index += 1) {
      const key = storage.key(index);
      if (key?.startsWith(PREFIX)) keys.push(key);
    }
    for (const key of keys) storage.removeItem(key);
  } catch {
    // Ignore a blocked store.
  }
};

if (typeof window !== "undefined") {
  window.addEventListener("auth:logout", clearAllCache);
}
