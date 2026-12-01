// Premium themes for Branchwise. `dark` is kept as the Midnight id so
// existing saved preferences keep working.
export const THEMES = [
  { id: 'dark', label: 'Midnight', swatch: '#0F1115', description: 'Classic dark workspace' },
  { id: 'light', label: 'Light Pro', swatch: '#F6F7F9', description: 'Clean light workspace' },
  { id: 'ocean', label: 'Ocean', swatch: '#0B1220', description: 'Deep blue, calm focus' },
  { id: 'forest', label: 'Forest', swatch: '#0E1512', description: 'Deep green, easy on the eyes' },
  { id: 'sunset', label: 'Sunset', swatch: '#171210', description: 'Warm amber, evening work' },
];

export const THEME_IDS = THEMES.map((t) => t.id);

export function isValidTheme(value) {
  return THEME_IDS.includes(value);
}

export function normalizeTheme(value, fallback = 'dark') {
  return isValidTheme(value) ? value : fallback;
}
