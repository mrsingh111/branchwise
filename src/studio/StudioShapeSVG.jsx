import React from 'react';
import { wrapNodeLabelLines } from './shapeCatalog';

export default function StudioShapeSVG({ node, isSelected, conditionalColor, isDark }) {
  const { w, h, shape, label, fill, stroke, textColor, fontSize = 13, metadata } = node;
  const bg =
    fill ||
    conditionalColor?.fill ||
    (shape === 'container'
      ? 'rgba(110,138,230,0.05)'
      : shape === 'sticky'
      ? 'rgba(250,204,21,0.22)'
      : 'var(--surface)');
  const border =
    stroke ||
    conditionalColor?.stroke ||
    (isSelected ? '#6E8AE6' : shape === 'container' ? 'var(--border-strong)' : isDark ? '#4B5563' : '#94A3B8');
  const fg = textColor || 'var(--text)';
  const cx = w / 2;
  const cy = h / 2;

  return (
    <svg width={w} height={h} style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}>
      {shape === 'diamond' || shape === 'decision' ? (
        <polygon
          points={`${cx},0 ${w},${cy} ${cx},${h} 0,${cy}`}
          fill={bg}
          stroke={border}
          strokeWidth={isSelected ? 2.5 : 1.8}
        />
      ) : shape === 'circle' ? (
        <ellipse cx={cx} cy={cy} rx={w / 2} ry={h / 2} fill={bg} stroke={border} strokeWidth={isSelected ? 2.5 : 1.8} />
      ) : shape === 'database' ? (
        <>
          <path
            d={`M 0 12 L 0 ${h - 12} A ${w / 2} 12 0 0 0 ${w} ${h - 12} L ${w} 12 Z`}
            fill={bg}
            stroke={border}
            strokeWidth={isSelected ? 2.5 : 1.8}
          />
          <ellipse cx={cx} cy={12} rx={w / 2} ry={12} fill={bg} stroke={border} strokeWidth={isSelected ? 2.5 : 1.8} />
        </>
      ) : shape === 'document' ? (
        <path
          d={`M 0 0 L ${w} 0 L ${w} ${h - 10} Q ${w * 0.75} ${h + 4} ${cx} ${h - 8} T 0 ${h - 8} Z`}
          fill={bg}
          stroke={border}
          strokeWidth={isSelected ? 2.5 : 1.8}
        />
      ) : shape === 'container' ? (
        <rect
          x={0}
          y={0}
          width={w}
          height={h}
          rx={12}
          fill={bg}
          stroke={border}
          strokeWidth={isSelected ? 2.5 : 1.8}
          strokeDasharray="7 5"
        />
      ) : shape === 'text' ? (
        <rect x={0} y={0} width={w} height={h} rx={4} fill="transparent" stroke={isSelected ? '#6E8AE6' : 'transparent'} strokeDasharray="4 3" />
      ) : (
        <rect
          x={0}
          y={0}
          width={w}
          height={h}
          rx={shape === 'start' || shape === 'end' ? h / 2 : shape === 'rounded' ? 14 : 8}
          fill={bg}
          stroke={border}
          strokeWidth={isSelected ? 2.5 : 1.8}
        />
      )}

      {(shape === 'class' || shape === 'er_table') && Array.isArray(metadata?.members || metadata?.columns) ? (
        <>
          <line x1={0} y1={34} x2={w} y2={34} stroke={border} strokeWidth="1.4" />
          <text x={cx} y={22} textAnchor="middle" fill={fg} fontSize={fontSize} fontWeight="700">
            {label}
          </text>
          {(metadata.members || metadata.columns || []).slice(0, 6).map((row, idx) => (
            <text key={idx} x={10} y={53 + idx * 18} fill="var(--text-soft)" fontSize="11" fontFamily="JetBrains Mono, monospace">
              {row}
            </text>
          ))}
        </>
      ) : shape === 'container' ? (
        <text x={14} y={22} fill="var(--text-soft)" fontSize="12" fontWeight="700">
          {label}
        </text>
      ) : (
        (() => {
          const lines = wrapNodeLabelLines(label, w, h, fontSize, shape);
          const lineH = fontSize * 1.22;
          const startY = cy - ((lines.length - 1) * lineH) / 2 + fontSize * 0.35;
          return (
            <text x={cx} y={startY} textAnchor="middle" fill={fg} fontSize={fontSize} fontWeight="600">
              {lines.map((line, i) => (
                <tspan key={i} x={cx} dy={i === 0 ? 0 : lineH}>
                  {line}
                </tspan>
              ))}
            </text>
          );
        })()
      )}
    </svg>
  );
}
