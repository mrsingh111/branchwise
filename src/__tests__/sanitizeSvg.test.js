import { describe, it, expect } from 'vitest';
import { sanitizeColor, sanitizeFontSize, sanitizeNumber, escAttr } from '../studio/sanitizeSvg.js';
import { generateDiagramSVG, buildDiagramPDFHtml } from '../studio/exportEngine.js';
import { validateAndNormalizeDiagramJson } from '../studio/importValidation.js';

describe('SVG & PDF export sanitization (Fix #1)', () => {
  const evil = {
    nodes: [
      {
        id: 'a',
        label: 'Hi',
        shape: 'rect',
        x: 0,
        y: 0,
        w: 160,
        h: 64,
        fill: '" onload="alert(1)',
        stroke: '" onmouseover="alert(2)',
        textColor: 'red" onclick="alert(3)',
        fontSize: '13" onload="x',
        link: 'javascript:alert(1)',
      },
    ],
    edges: [
      {
        source: 'a',
        target: 'a',
        stroke: '" onload="alert(4)',
        strokeWidth: '99" x="1',
      },
    ],
  };

  it('strips attribute injection payloads from generateDiagramSVG and buildDiagramPDFHtml', () => {
    const svg = generateDiagramSVG(evil.nodes, evil.edges);
    expect(svg).not.toContain('onload');
    expect(svg).not.toContain('onmouseover');
    expect(svg).not.toContain('onclick');
    expect(svg).not.toContain('alert(');
    expect(svg).toMatch(/<rect[^>]+fill="#171A21"/);

    const pdfHtml = buildDiagramPDFHtml(evil.nodes, evil.edges);
    expect(pdfHtml).not.toContain('onload="alert');
    expect(pdfHtml).toContain('Content-Security-Policy');
  });

  it('sanitizes imported nodes and edges in validateAndNormalizeDiagramJson', () => {
    const normalized = validateAndNormalizeDiagramJson(JSON.stringify(evil));
    expect(normalized.nodes).toHaveLength(1);
    const n = normalized.nodes[0];
    expect(n.fill).toBeUndefined();
    expect(n.stroke).toBeUndefined();
    expect(n.textColor).toBeUndefined();
    expect(n.fontSize).toBe(13);
    expect(n.link).toBe('');
    expect(normalized.edges[0].stroke).toBeUndefined();
    expect(normalized.edges[0].strokeWidth).toBe(2);
  });

  it('preserves legitimate diagrams through import and export unchanged', () => {
    const good = {
      nodes: [
        {
          id: 'n1',
          label: 'Valid',
          shape: 'rect',
          x: 20,
          y: 30,
          w: 160,
          h: 64,
          fill: '#FF7A1A',
          stroke: '#6E8AE6',
          fontSize: 16,
        },
        {
          id: 'n2',
          label: 'Group',
          shape: 'container',
          x: 10,
          y: 10,
          w: 220,
          h: 120,
          fill: 'rgba(110,138,230,0.05)',
        },
      ],
      edges: [{ id: 'e1', source: 'n1', target: 'n2', stroke: '#38BDF8', strokeWidth: 3 }],
    };
    const normalized = validateAndNormalizeDiagramJson(JSON.stringify(good));
    expect(normalized.nodes[0].fill).toBe('#FF7A1A');
    expect(normalized.nodes[0].stroke).toBe('#6E8AE6');
    expect(normalized.nodes[0].fontSize).toBe(16);
    expect(normalized.nodes[1].fill).toBe('rgba(110,138,230,0.05)');
    expect(normalized.edges[0].strokeWidth).toBe(3);

    const svg = generateDiagramSVG(normalized.nodes, normalized.edges);
    expect(svg).toContain('fill="#FF7A1A"');
    expect(svg).toContain('stroke="#6E8AE6"');
    expect(svg).toContain('font-size="16"');
    expect(svg).toContain('fill="rgba(110,138,230,0.05)"');
  });

  it('validates sanitizeColor, sanitizeFontSize, sanitizeNumber, and escAttr edge cases', () => {
    expect(sanitizeColor('#ff7a1a', '#000')).toBe('#ff7a1a');
    expect(sanitizeColor('red" onload="x', '#fallback')).toBe('#fallback');
    expect(sanitizeFontSize('13" onload="x', 13)).toBe(13);
    expect(sanitizeFontSize(200)).toBe(48);
    expect(sanitizeFontSize(2)).toBe(8);
    expect(sanitizeNumber('bad', 2, 0.5, 10)).toBe(2);
    expect(sanitizeNumber(50, 2, 0.5, 10)).toBe(10);
    expect(escAttr(`a'b"c<d>e&f`)).toBe('a&#39;b&quot;c&lt;d&gt;e&amp;f');
  });
});
