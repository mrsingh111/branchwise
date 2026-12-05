// Validation and sanitization helpers for diagram imports and external node hyperlinks

import { makeId } from '../storage/db.js';
import { sanitizeColor, sanitizeFontSize, sanitizeNumber } from './sanitizeSvg.js';

export function sanitizeExternalUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return '';
  return /^(https?:\/\/|mailto:)/i.test(trimmed) ? trimmed : '';
}

export function validateAndNormalizeDiagramJson(rawText) {
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new Error('Invalid JSON syntax.');
  }

  const rawNodes = Array.isArray(parsed?.nodes)
    ? parsed.nodes
    : Array.isArray(parsed?.branches?.[0]?.nodes)
    ? parsed.branches[0].nodes
    : null;

  const rawEdges = Array.isArray(parsed?.edges)
    ? parsed.edges
    : Array.isArray(parsed?.branches?.[0]?.edges)
    ? parsed.branches[0].edges
    : [];

  if (!rawNodes) {
    throw new Error('JSON file must contain a "nodes" array or a Branchwise "branches" array.');
  }

  const safeNodes = rawNodes.map((n, idx) => {
    const fallbackFill = n?.shape === 'container' ? 'rgba(110,138,230,0.05)' : undefined;
    return {
      id: String(n?.id || makeId(`imp_${idx}`)),
      label: String(n?.label ?? 'Node'),
      shape: String(n?.shape || 'rect'),
      x: Number.isFinite(Number(n?.x)) ? Number(n.x) : 100 + (idx % 6) * 190,
      y: Number.isFinite(Number(n?.y)) ? Number(n.y) : 100 + Math.floor(idx / 6) * 110,
      w: Math.max(40, Number(n?.w) || 160),
      h: Math.max(30, Number(n?.h) || 64),
      fill: n?.fill == null ? fallbackFill : sanitizeColor(n.fill, fallbackFill),
      stroke: n?.stroke == null ? undefined : sanitizeColor(n.stroke, undefined),
      textColor: n?.textColor == null ? undefined : sanitizeColor(n.textColor, undefined),
      fontSize: n?.fontSize == null ? undefined : sanitizeFontSize(n.fontSize, 13),
      link: typeof n?.link === 'string' ? sanitizeExternalUrl(n.link) : '',
      metadata:
        n?.metadata && typeof n.metadata === 'object' && !Array.isArray(n.metadata)
          ? {
              members: Array.isArray(n.metadata.members)
                ? n.metadata.members.filter((m) => typeof m === 'string').slice(0, 20)
                : undefined,
              columns: Array.isArray(n.metadata.columns)
                ? n.metadata.columns.filter((c) => typeof c === 'string').slice(0, 20)
                : undefined,
            }
          : undefined,
    };
  });

  const nodeIds = new Set(safeNodes.map((n) => n.id));
  const safeEdges = rawEdges
    .filter((ed) => ed && nodeIds.has(String(ed.source)) && nodeIds.has(String(ed.target)))
    .map((ed) => ({
      id: String(ed.id || makeId('imp_edge')),
      source: String(ed.source),
      target: String(ed.target),
      label: typeof ed.label === 'string' ? ed.label.slice(0, 200) : '',
      stroke: ed.stroke == null ? undefined : sanitizeColor(ed.stroke, undefined),
      strokeWidth:
        ed.strokeWidth == null ? undefined : sanitizeNumber(ed.strokeWidth, 2, 0.5, 10),
      lineStyle: ed.lineStyle === 'dashed' ? 'dashed' : 'solid',
      routing: ['orthogonal', 'straight', 'curved'].includes(ed.routing) ? ed.routing : 'orthogonal',
      arrowEnd: ed.arrowEnd === 'none' ? 'none' : 'arrow',
      arrowStart: ed.arrowStart === 'arrow' ? 'arrow' : 'none',
    }));

  return { nodes: safeNodes, edges: safeEdges };
}
