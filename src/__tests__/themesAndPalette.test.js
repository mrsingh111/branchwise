import { describe, it, expect } from 'vitest';
import { THEMES, normalizeTheme, isValidTheme } from '../data/themes.js';

describe('Premium themes', () => {
  it('has 5 unique themes and validates saved values', () => {
    expect(THEMES).toHaveLength(5);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(5);
    expect(THEMES.map((t) => t.id)).toContain('ocean');
    expect(THEMES.map((t) => t.id)).toContain('forest');
    expect(THEMES.map((t) => t.id)).toContain('sunset');
    expect(isValidTheme('ocean')).toBe(true);
    expect(isValidTheme('nope')).toBe(false);
    expect(normalizeTheme('ocean')).toBe('ocean');
    expect(normalizeTheme('nope')).toBe('dark');
    expect(normalizeTheme(null)).toBe('dark');
  });
});
