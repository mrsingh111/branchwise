import React from 'react';
import { BRANCH_COLORS } from '../data/presets';

export default 
function MiniLatticePreview({ branches, doc, width = 220, height = 112 }) {
  if (doc?.docType === 'diagram') {
    const active = doc.branches?.find((b) => b.id === doc.activeBranchId) || doc.branches?.[0];
    const nodes = active?.nodes || [];
    const edges = active?.edges || [];
    const minX = nodes.length ? Math.min(...nodes.map((n) => n.x)) - 24 : 0;
    const minY = nodes.length ? Math.min(...nodes.map((n) => n.y)) - 24 : 0;
    const maxX = nodes.length ? Math.max(...nodes.map((n) => n.x + (n.w || 120))) + 24 : 240;
    const maxY = nodes.length ? Math.max(...nodes.map((n) => n.y + (n.h || 60))) + 24 : 140;
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    return (
      <svg
        width="100%"
        height={height}
        viewBox={`${minX} ${minY} ${Math.max(140, maxX - minX)} ${Math.max(90, maxY - minY)}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ display: 'block' }}
      >
        {edges.map((e, i) => {
          const s = nodeMap.get(e.source);
          const t = nodeMap.get(e.target);
          if (!s || !t) return null;
          return (
            <line
              key={e.id || i}
              x1={s.x + (s.w || 120) / 2}
              y1={s.y + (s.h || 60) / 2}
              x2={t.x + (t.w || 120) / 2}
              y2={t.y + (t.h || 60) / 2}
              stroke="var(--muted)"
              strokeWidth="4"
              strokeOpacity="0.55"
            />
          );
        })}
        {nodes.map((n, i) => (
          <rect
            key={n.id || i}
            x={n.x}
            y={n.y}
            width={n.w || 120}
            height={n.h || 60}
            rx="10"
            fill="var(--surface)"
            stroke={n.stroke || '#6E8AE6'}
            strokeWidth="5"
          />
        ))}
      </svg>
    );
  }

  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.34;
  const count = Math.max(1, branches.length);

  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}>
      {branches.map((b, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const color = BRANCH_COLORS[(b.colorIdx ?? i) % BRANCH_COLORS.length].accent;
        return (
          <g key={b.id || i}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth="1.6" strokeOpacity="0.65" />
            <circle cx={x} cy={y} r="5.5" fill={color} />
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="9" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.8" />
    </svg>
  );
}
