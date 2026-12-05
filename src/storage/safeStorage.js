// safeStorage.js — localStorage access that can never throw.
// Rule: a blocked, full, or unavailable localStorage must degrade gracefully,
// never crash the app. Browsers throw SecurityError when storage is blocked
// (private mode, disabled cookies, embedded webviews) and QuotaExceededError
// when it is full. Reads/writes that fail fall back to an in-memory map so the
// app keeps working for the rest of the session.

const memoryFallback = new Map();

export function safeGetItem(key) {
  try {
    return localStorage.getItem(key);
  } catch {
    return memoryFallback.has(key) ? memoryFallback.get(key) : null;
  }
}

export function safeSetItem(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    // Keep the value in memory so the current session still behaves
    // (e.g. the theme still switches) even though it won't persist.
    try {
      memoryFallback.set(key, value);
    } catch {
      // If even the in-memory fallback fails, there is nothing left to do.
    }
    return false;
  }
}

export function safeRemoveItem(key) {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore: the key is either already gone or storage is blocked.
  }
  memoryFallback.delete(key);
}
