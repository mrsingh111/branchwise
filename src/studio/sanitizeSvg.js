// sanitizeSvg.js — shared colour / number sanitizers for SVG export and imports.
// Rule: never interpolate an untrusted value into an SVG attribute.
// Colours are whitelisted (hex, rgb/rgba, hsl/hsla, or a named safe value).
// Numbers are coerced to finite numbers and clamped. Anything else -> fallback.

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_RE =
  /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/;
const HSL_RE =
  /^hsla?\(\s*(\d{1,3})\s*,\s*(\d{1,3})%\s*,\s*(\d{1,3})%(?:\s*,\s*(0|1|0?\.\d+))?\s*\)$/;
const NAMED_SAFE = new Set(['transparent', 'none', 'currentcolor', 'black', 'white']);

export function sanitizeColor(value, fallback) {
  if (value == null) return fallback;
  const v = String(value).trim();
  if (HEX_RE.test(v)) return v;
  if (NAMED_SAFE.has(v.toLowerCase())) return v.toLowerCase();

  const rgb = v.match(RGB_RE);
  if (rgb) {
    const [r, g, b] = rgb.slice(1, 4).map((n) => Math.min(255, Math.max(0, Number(n))));
    const a = rgb[4] == null ? null : Math.min(1, Math.max(0, Number(rgb[4])));
    return a == null ? `rgb(${r},${g},${b})` : `rgba(${r},${g},${b},${a})`;
  }

  const hsl = v.match(HSL_RE);
  if (hsl) {
    const h = Math.min(360, Math.max(0, Number(hsl[1])));
    const s = Math.min(100, Math.max(0, Number(hsl[2])));
    const l = Math.min(100, Math.max(0, Number(hsl[3])));
    const a = hsl[4] == null ? null : Math.min(1, Math.max(0, Number(hsl[4])));
    return a == null ? `hsl(${h},${s}%,${l}%)` : `hsla(${h},${s}%,${l}%,${a})`;
  }

  return fallback;
}

export function sanitizeFontSize(value, fallback = 13) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(48, Math.max(8, Math.round(n)));
}

export function sanitizeNumber(value, fallback, min, max) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

// Attribute escaping: escXml() in exportEngine.js escapes & < > " in TEXT.
// Attributes need the single quote escaped too, and must never be relied on
// alone — always pair escAttr() with sanitizeColor()/sanitizeFontSize().
export function escAttr(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
