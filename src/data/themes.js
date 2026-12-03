// Premium themes for Branchwise. `dark` is kept as the Midnight id so
// existing saved preferences keep working.
export const THEMES = [
  { id: 'dark', label: 'Midnight', swatch: '#0F1115', accentSwatch: '#F2F4F8', description: 'Classic dark workspace' },
  { id: 'light', label: 'Light Pro', swatch: '#F6F7F9', accentSwatch: '#14171F', description: 'Clean light workspace' },
  { id: 'ocean', label: 'Ocean', swatch: '#0B1220', accentSwatch: '#38BDF8', description: 'Deep blue, calm focus' },
  { id: 'forest', label: 'Forest', swatch: '#0E1512', accentSwatch: '#4ADE80', description: 'Deep green, easy on the eyes' },
  { id: 'sunset', label: 'Sunset', swatch: '#171210', accentSwatch: '#FB923C', description: 'Warm amber, evening work' },
  { id: 'blueprint', label: 'Blueprint', swatch: '#0A2463', accentSwatch: '#7DD3FC', description: 'CAD cobalt & crisp grid' },
  { id: 'tokyo', label: 'Tokyo Night', swatch: '#1A1B26', accentSwatch: '#7AA2F7', description: 'Indigo storm & periwinkle' },
  { id: 'cyberpunk', label: 'Cyberpunk', swatch: '#090910', accentSwatch: '#00F0FF', description: 'Neon cyan & magenta glow' },
  { id: 'amethyst', label: 'Amethyst', swatch: '#110D1A', accentSwatch: '#C084FC', description: 'Deep plum & luminous violet' },
  { id: 'paper', label: 'Warm Paper', swatch: '#FBF7F0', accentSwatch: '#D94F30', description: 'Editorial cream & terracotta' },
];

export const THEME_IDS = THEMES.map((t) => t.id);

export function isValidTheme(value) {
  return THEME_IDS.includes(value);
}

export function normalizeTheme(value, fallback = 'dark') {
  return isValidTheme(value) ? value : fallback;
}
