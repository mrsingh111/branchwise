import { describe, it, expect } from 'vitest';
import { THEMES, normalizeTheme, isValidTheme } from '../data/themes.js';

describe('Premium themes', () => {
  it('has 10 unique themes including Midnight, Light Pro, and advanced themes', () => {
    expect(THEMES).toHaveLength(10);
    expect(new Set(THEMES.map((t) => t.id)).size).toBe(10);
    expect(THEMES.every((t) => t.swatch && t.accentSwatch)).toBe(true);
    expect(THEMES.map((t) => t.id)).toContain('dark');
    expect(THEMES.map((t) => t.id)).toContain('light');
    expect(THEMES.map((t) => t.id)).toContain('blueprint');
    expect(THEMES.map((t) => t.id)).toContain('tokyo');
    expect(THEMES.map((t) => t.id)).toContain('cyberpunk');
    expect(THEMES.map((t) => t.id)).toContain('amethyst');
    expect(THEMES.map((t) => t.id)).toContain('paper');
    expect(isValidTheme('cyberpunk')).toBe(true);
    expect(isValidTheme('nope')).toBe(false);
    expect(normalizeTheme('blueprint')).toBe('blueprint');
    expect(normalizeTheme('nope')).toBe('dark');
    expect(normalizeTheme(null)).toBe('dark');
  });
});
