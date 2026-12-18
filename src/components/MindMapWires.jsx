import React from 'react';
import { CANVAS_W, CANVAS_H } from './mindMapLayout';

export default function MindMapWires({
  layout,
  rootX,
  rootY,
  map,
  nodeCoords,
}) {
  return (
        <svg
          width={CANVAS_W}
          height={CANVAS_H}
          style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}
        >
          {layout.map(({ branch, bx, by, color, childPositions }) => {
            const midX = (rootX + bx) / 2;
            const midY = (rootY + by) / 2 + (bx > rootX ? -24 : 24);
            const rootPath = `M ${rootX} ${rootY} Q ${midX} ${midY} ${bx} ${by}`;
            return (
              <g key={branch.id}>
                {/* Level 0 -> Level 1 base + animated flowing wire */}
                <path
                  d={rootPath}
                  stroke={color.line}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.32"
                />
                <path
                  d={rootPath}
                  stroke={color.line}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.9"
                  className="wire-flow"
                />
                <circle cx={bx} cy={by} r="3.5" fill={color.line} opacity="0.85" />

                {/* Level 1 -> Level 2 & Level 2 -> Level 3 animated wires */}
                {childPositions.map((cp) => {
                  const cmx = (bx + cp.x) / 2;
                  const cmy = (by + cp.y) / 2 + (cp.x > bx ? -18 : 18);
                  const lmx = (cp.x + cp.lx) / 2 + (cp.x > bx ? 14 : -14);
                  const lmy = (cp.y + cp.ly) / 2;
                  const childPath = `M ${bx} ${by} Q ${cmx} ${cmy} ${cp.x} ${cp.y}`;
                  const leafPath = `M ${cp.x} ${cp.y} Q ${lmx} ${lmy} ${cp.lx} ${cp.ly}`;
                  return (
                    <g key={cp.id}>
                      <path
                        d={childPath}
                        stroke={color.line}
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        fill="none"
                        opacity="0.28"
                      />
                      <path
                        d={childPath}
                        stroke={color.line}
                        strokeWidth="2"
                        strokeLinecap="round"
                        fill="none"
                        opacity="0.85"
                        className="wire-flow"
                      />
                      <circle cx={cp.x} cy={cp.y} r="3" fill={color.line} opacity="0.85" />
                      {cp.summary && (
                        <>
                          <path
                            d={leafPath}
                            stroke={color.line}
                            strokeWidth="1.5"
                            strokeLinecap="round"
                            fill="none"
                            opacity="0.25"
                          />
                          <path
                            d={leafPath}
                            stroke={color.line}
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            fill="none"
                            opacity="0.78"
                            className="wire-flow-slow"
                          />
                        </>
                      )}
                    </g>
                  );
                })}
              </g>
            );
          })}

          {/* Cross-Node Synthesis Arcs */}
          {(map.crossLinks || []).map((link) => {
            const a = nodeCoords[link.fromId];
            const b = nodeCoords[link.toId];
            if (!a || !b) return null;
            const mx = (a.x + b.x) / 2;
            const my = (a.y + b.y) / 2 - 48;
            const synPath = `M ${a.x} ${a.y} Q ${mx} ${my} ${b.x} ${b.y}`;
            return (
              <g key={link.id}>
                <path
                  d={synPath}
                  stroke="#D49B38"
                  strokeWidth="2"
                  fill="none"
                  opacity="0.28"
                />
                <path
                  d={synPath}
                  stroke="#D49B38"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.95"
                  className="wire-flow"
                />
              </g>
            );
          })}
        </svg>

  );
}
