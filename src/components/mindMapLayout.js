import { BRANCH_COLORS } from '../data/presets';

export const CANVAS_W = 3600;
export const CANVAS_H = 3000;
export const CX = CANVAS_W / 2;
export const CY = CANVAS_H / 2;

export function getBranchAngles(count) {
  const start = -Math.PI / 2;
  return Array.from({ length: count }, (_, i) => start + (i * 2 * Math.PI) / count);
}

// Push overlapping rectangles apart so no two cards ever collide on canvas
export function resolveOverlaps(items, fixedCount, iterations = 30, pad = 20) {
  for (let iter = 0; iter < iterations; iter++) {
    let moved = false;
    for (let i = 0; i < items.length; i++) {
      for (let j = i + 1; j < items.length; j++) {
        const a = items[i];
        const b = items[j];
        const overlapX = (a.w + b.w) / 2 + pad - Math.abs(a.x - b.x);
        const overlapY = (a.h + b.h) / 2 + pad - Math.abs(a.y - b.y);
        if (overlapX > 0 && overlapY > 0) {
          moved = true;
          const aFixed = i < fixedCount;
          const bFixed = j < fixedCount;
          if (aFixed && bFixed) continue;

          if (overlapX < overlapY) {
            const sign = b.x >= a.x ? 1 : -1;
            const shift = overlapX;
            if (aFixed) b.x += sign * shift;
            else if (bFixed) a.x -= sign * shift;
            else {
              a.x -= sign * shift * 0.5;
              b.x += sign * shift * 0.5;
            }
          } else {
            const sign = b.y >= a.y ? 1 : -1;
            const shift = overlapY;
            if (aFixed) b.y += sign * shift;
            else if (bFixed) a.y -= sign * shift;
            else {
              a.y -= sign * shift * 0.5;
              b.y += sign * shift * 0.5;
            }
          }
        }
      }
    }
    if (!moved) break;
  }
}

export function computeMindMapLayout({ branches, expandedBranches, layoutMode, nodeOffsets }) {
    const count = Math.max(1, branches.length);
    const angles = getBranchAngles(count);
    const branchRadius = 355;
    const childRadius = 325;
    const leafRadius = 275;

    const rawBranches = branches.map((branch, idx) => {
      const color = BRANCH_COLORS[branch.colorIdx % BRANCH_COLORS.length];
      const isExpanded = expandedBranches.has(branch.id);
      const children = isExpanded ? branch.children || [] : [];

      let bx, by, angle;
      let childPositions = [];

      if (layoutMode === 'tree') {
        // Left -> Right structured tree
        const rowGap = 210;
        const totalH = (count - 1) * rowGap;
        bx = CX - 120 + 360;
        by = CY - totalH / 2 + idx * rowGap;
        angle = 0;

        const cGap = 138;
        const cTotal = (children.length - 1) * cGap;
        childPositions = children.map((child, cIdx) => {
          const px = bx + 320;
          const py = by - cTotal / 2 + cIdx * cGap;
          return { ...child, x: px, y: py, lx: px + 295, ly: py, cAngle: 0 };
        });
      } else if (layoutMode === 'org') {
        // Top -> Down hierarchy
        const colGap = 310;
        const totalW = (count - 1) * colGap;
        bx = CX - totalW / 2 + idx * colGap;
        by = CY - 180 + 240;
        angle = Math.PI / 2;

        const cGap = 255;
        const cTotal = (children.length - 1) * cGap;
        childPositions = children.map((child, cIdx) => {
          const px = bx - cTotal / 2 + cIdx * cGap;
          const py = by + 210;
          return { ...child, x: px, y: py, lx: px, ly: py + 150, cAngle: Math.PI / 2 };
        });
      } else {
        // Radial
        angle = angles[idx];
        bx = CX + Math.cos(angle) * branchRadius;
        by = CY + Math.sin(angle) * branchRadius;
        const sectorLimit = (2 * Math.PI) / count;
        const spread = Math.min(sectorLimit * 0.94, 0.5 * Math.max(1, children.length - 1));

        childPositions = children.map((child, cIdx) => {
          const offset =
            children.length === 1
              ? 0
              : -spread / 2 + (cIdx / (children.length - 1)) * spread;
          const cAngle = angle + offset;
          const r = children.length >= 3 && cIdx % 2 === 1 ? childRadius + 64 : childRadius;
          const px = bx + Math.cos(cAngle) * r;
          const py = by + Math.sin(cAngle) * r;
          const lx = px + Math.cos(cAngle) * leafRadius;
          const ly = py + Math.sin(cAngle) * leafRadius;
          return { ...child, x: px, y: py, lx, ly, cAngle };
        });
      }

      return { branch, bx, by, angle, color, isExpanded, childPositions };
    });

    // Build AABB list: [center, ...branches, ...children, ...leaves]
    const rootX = layoutMode === 'tree' ? CX - 120 : CX;
    const rootY = layoutMode === 'org' ? CY - 180 : CY;
    const boxes = [{ x: rootX, y: rootY, w: 270, h: 86 }];
    rawBranches.forEach((b) => {
      boxes.push({ x: b.bx, y: b.by, w: b.isExpanded ? 285 : 235, h: b.isExpanded ? 128 : 54 });
    });
    const fixedCount = boxes.length;

    const childRefs = [];
    const leafRefs = [];
    rawBranches.forEach((b) => {
      b.childPositions.forEach((cp) => {
        const cBox = { x: cp.x, y: cp.y, w: 225, h: 64 };
        boxes.push(cBox);
        childRefs.push({ cp, box: cBox });
        if (cp.summary) {
          const lBox = { x: cp.lx, y: cp.ly, w: 250, h: 126 };
          boxes.push(lBox);
          leafRefs.push({ cp, box: lBox });
        }
      });
    });

    resolveOverlaps(boxes, fixedCount, 40, 24);

    childRefs.forEach(({ cp, box }) => {
      cp.x = box.x;
      cp.y = box.y;
    });
    leafRefs.forEach(({ cp, box }) => {
      cp.lx = box.x;
      cp.ly = box.y;
    });

    // Apply user drag offsets on top
    rawBranches.forEach((b) => {
      const bOff = nodeOffsets[b.branch.id];
      if (bOff) {
        b.bx += bOff.dx;
        b.by += bOff.dy;
      }
      b.childPositions.forEach((cp) => {
        const cOff = nodeOffsets[cp.id];
        if (cOff) {
          cp.x += cOff.dx;
          cp.y += cOff.dy;
        }
        const lOff = nodeOffsets[`leaf-${cp.id}`];
        if (lOff) {
          cp.lx += lOff.dx;
          cp.ly += lOff.dy;
        }
      });
    });

    return rawBranches;
}
