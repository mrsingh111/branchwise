import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { safeGetItem, safeSetItem, safeRemoveItem } from '../storage/safeStorage.js';
import ErrorBoundary from '../components/ErrorBoundary.jsx';
import { normalizeTheme } from '../data/themes.js';

describe('safeStorage — localStorage that can never throw', () => {
  let originalLocalStorage;

  beforeEach(() => {
    originalLocalStorage = globalThis.localStorage;
  });

  afterEach(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: originalLocalStorage,
      configurable: true,
    });
  });

  it('returns null and never throws when localStorage is blocked (SecurityError)', () => {
    Object.defineProperty(globalThis, 'localStorage', {
      value: new Proxy(
        {},
        {
          get() {
            throw new Error('SecurityError: access denied');
          },
        }
      ),
      configurable: true,
    });

    expect(() => safeGetItem('branchwise_theme_v1')).not.toThrow();
    expect(safeGetItem('branchwise_theme_v1')).toBe(null);
    expect(() => safeSetItem('branchwise_theme_v1', 'ocean')).not.toThrow();
    expect(safeSetItem('branchwise_theme_v1', 'ocean')).toBe(false);
    // The in-memory fallback keeps the session working.
    expect(safeGetItem('branchwise_theme_v1')).toBe('ocean');
    expect(() => safeRemoveItem('branchwise_theme_v1')).not.toThrow();
    expect(safeGetItem('branchwise_theme_v1')).toBe(null);
  });

  it('returns false from safeSetItem when storage is full, and the old value stays readable', () => {
    const store = { branchwise_theme_v1: 'dark' };
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: () => {
          throw new Error('QuotaExceededError');
        },
        removeItem: (k) => {
          delete store[k];
        },
      },
      configurable: true,
    });

    expect(safeGetItem('branchwise_theme_v1')).toBe('dark');
    expect(safeSetItem('branchwise_theme_v1', 'light')).toBe(false);
    expect(safeGetItem('branchwise_theme_v1')).toBe('dark');
  });

  it('passes values through unchanged when localStorage works', () => {
    const store = {};
    Object.defineProperty(globalThis, 'localStorage', {
      value: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
          store[k] = v;
        },
        removeItem: (k) => {
          delete store[k];
        },
      },
      configurable: true,
    });

    expect(safeSetItem('branchwise_theme_v1', 'tokyo')).toBe(true);
    expect(safeGetItem('branchwise_theme_v1')).toBe('tokyo');
  });
});

describe('theme read path — the App.jsx:41 initializer, guarded', () => {
  it('falls back to dark when the stored value is missing, invalid, or unreadable', () => {
    expect(normalizeTheme(safeGetItem('no_such_key'))).toBe('dark');
    expect(normalizeTheme('not-a-theme')).toBe('dark');
    expect(normalizeTheme(null)).toBe('dark');
    expect(normalizeTheme('ocean')).toBe('ocean');
  });
});

describe('ErrorBoundary — static error handling (no DOM needed)', () => {
  it('getDerivedStateFromError converts a thrown error into fallback state', () => {
    const err = new Error('boom');
    expect(ErrorBoundary.getDerivedStateFromError(err)).toEqual({ error: err });
  });

  it('is a class component with componentDidCatch', () => {
    expect(typeof ErrorBoundary).toBe('function');
    expect(typeof ErrorBoundary.prototype.componentDidCatch).toBe('function');
    expect(typeof ErrorBoundary.prototype.render).toBe('function');
  });
});
