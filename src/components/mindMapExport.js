// MindMap export helpers (Markdown, SVG, PNG, Mermaid)

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportMindMapMarkdown(map) {
  const md = [
    `# ${map.title}`,
    '',
    ...map.branches.flatMap((b) => [
      `## ${b.label}`,
      b.summary,
      ...(b.children || []).map((c) => `- **${c.label}**: ${c.summary}`),
      '',
    ]),
  ].join('\n');
  const blob = new Blob([md], { type: 'text/markdown' });
  triggerBlobDownload(blob, `${map.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.md`);
}

export function buildMindMapSvgString({ map, layout, rootX, rootY }) {
  const pad = 120;
  let minX = rootX - 150, maxX = rootX + 150, minY = rootY - 60, maxY = rootY + 60;
  layout.forEach((b) => {
    minX = Math.min(minX, b.bx - 160); maxX = Math.max(maxX, b.bx + 160);
    minY = Math.min(minY, b.by - 80); maxY = Math.max(maxY, b.by + 80);
    b.childPositions.forEach((cp) => {
      minX = Math.min(minX, cp.x - 130, cp.lx - 140);
      maxX = Math.max(maxX, cp.x + 130, cp.lx + 140);
      minY = Math.min(minY, cp.y - 50, cp.ly - 70);
      maxY = Math.max(maxY, cp.y + 50, cp.ly + 70);
    });
  });
  const w = Math.round(maxX - minX + pad * 2);
  const h = Math.round(maxY - minY + pad * 2);
  const ox = -minX + pad;
  const oy = -minY + pad;
  const esc = (s) =>
    String(s || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  const wrapLines = (text, maxChars = 32, maxLines = 3) => {
    const words = String(text || '').trim().split(/\s+/).filter(Boolean);
    const lines = [];
    let cur = '';
    for (const word of words) {
      const next = cur ? `${cur} ${word}` : word;
      if (next.length > maxChars && cur) {
        lines.push(cur);
        cur = word;
        if (lines.length === maxLines) break;
      } else {
        cur = next;
      }
    }
    if (cur && lines.length < maxLines) lines.push(cur);
    if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
      lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, Math.max(0, maxChars - 1))}…`;
    }
    return lines;
  };
  const paths = layout.flatMap((b) => {
    const p1 = `<path d="M ${rootX + ox} ${rootY + oy} L ${b.bx + ox} ${b.by + oy}" stroke="${b.color.line}" stroke-width="2" fill="none" />`;
    const p2 = b.childPositions.flatMap((cp) => [
      `<path d="M ${b.bx + ox} ${b.by + oy} L ${cp.x + ox} ${cp.y + oy}" stroke="${b.color.line}" stroke-width="1.6" fill="none" />`,
      cp.summary ? `<path d="M ${cp.x + ox} ${cp.y + oy} L ${cp.lx + ox} ${cp.ly + oy}" stroke="${b.color.line}" stroke-width="1.2" stroke-dasharray="4 3" fill="none" />` : '',
    ]);
    return [p1, ...p2];
  }).join('\n');
  const nodes = [
    `<rect x="${rootX + ox - 110}" y="${rootY + oy - 24}" width="220" height="48" rx="8" fill="#1B1F28" stroke="#475569" /><text x="${rootX + ox}" y="${rootY + oy + 5}" fill="#F2F4F8" font-family="Inter,sans-serif" font-size="14" font-weight="600" text-anchor="middle">${esc(map.title.slice(0, 32))}</text>`,
    ...layout.flatMap((b) => [
      `<rect x="${b.bx + ox - 105}" y="${b.by + oy - 22}" width="210" height="44" rx="8" fill="#171A21" stroke="${b.color.accent}" /><text x="${b.bx + ox}" y="${b.by + oy + 5}" fill="#F2F4F8" font-family="Inter,sans-serif" font-size="13" font-weight="600" text-anchor="middle">${esc(b.branch.label.slice(0, 28))}</text>`,
      ...b.childPositions.flatMap((cp) => {
        const childRect = `<rect x="${cp.x + ox - 90}" y="${cp.y + oy - 18}" width="180" height="36" rx="6" fill="#161920" stroke="#334155" /><text x="${cp.x + ox}" y="${cp.y + oy + 4}" fill="#CBD5E1" font-family="Inter,sans-serif" font-size="12" text-anchor="middle">${esc(cp.label.slice(0, 24))}</text>`;
        if (!cp.summary) return [childRect];
        const cardW = 240;
        const cardH = 84;
        const cx = cp.lx + ox;
        const cy = cp.ly + oy;
        const lines = wrapLines(cp.summary, 34, 3);
        const tspans = lines
          .map((line, i) => `<tspan x="${cx - cardW / 2 + 12}" dy="${i === 0 ? 0 : 16}">${esc(line)}</tspan>`)
          .join('');
        const leafCard = `<rect x="${cx - cardW / 2}" y="${cy - cardH / 2}" width="${cardW}" height="${cardH}" rx="8" fill="#13161D" stroke="${b.color.accent}" stroke-opacity="0.6" /><text x="${cx - cardW / 2 + 12}" y="${cy - cardH / 2 + 24}" fill="#94A3B8" font-family="Inter,sans-serif" font-size="11">${tspans}</text>`;
        return [childRect, leafCard];
      }),
    ]),
  ].join('\n');
  return { svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="100%" height="100%" fill="#0F1115"/>${paths}${nodes}</svg>`, w, h };
}

export function exportMindMapSvg(opts) {
  const { svg } = buildMindMapSvgString(opts);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  triggerBlobDownload(blob, `${opts.map.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.svg`);
}

export function exportMindMapPng(opts) {
  const { svg, w, h } = buildMindMapSvgString(opts);
  const img = new Image();
  const svgBlob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(svgBlob);
  const filename = `${opts.map.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
  img.onload = () => {
    const scale = Math.min(2, 8000 / Math.max(w, h, 1));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(w * scale));
    canvas.height = Math.max(1, Math.round(h * scale));
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0);
    URL.revokeObjectURL(url);
    canvas.toBlob((pngBlob) => {
      if (!pngBlob) return;
      triggerBlobDownload(pngBlob, filename);
    }, 'image/png');
  };
  img.onerror = () => {
    URL.revokeObjectURL(url);
  };
  img.src = url;
}

export async function copyMindMapMermaid(map) {
  const lines = [
    'mindmap',
    `  root((${map.title.replace(/[()]/g, '')}))`,
    ...map.branches.flatMap((b) => [
      `    ${b.label.replace(/[()]/g, '')}`,
      ...(b.children || []).map((c) => `      ${c.label.replace(/[()]/g, '')}`),
    ]),
  ].join('\n');
  try {
    await navigator.clipboard.writeText(lines);
    return true;
  } catch {
    const blob = new Blob([lines], { type: 'text/plain' });
    triggerBlobDownload(blob, `${map.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.mmd`);
    return false;
  }
}
