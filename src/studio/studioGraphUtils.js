/**
 * Pure graph computation helpers for StudioEditor.
 */

export function computeFlowTrace(selectedEdge, edges) {
  const traceEdges = new Set();
  const traceNodes = new Set();
  if (!selectedEdge) return { traceEdges, traceNodes };
  traceEdges.add(selectedEdge.id);
  traceNodes.add(selectedEdge.source);
  traceNodes.add(selectedEdge.target);
  const queue = [selectedEdge.target];
  while (queue.length > 0) {
    const cur = queue.shift();
    for (const ed of edges) {
      if (ed.source === cur && !traceEdges.has(ed.id)) {
        traceEdges.add(ed.id);
        traceNodes.add(ed.target);
        queue.push(ed.target);
      }
    }
  }
  return { traceEdges, traceNodes };
}

export function computeDiagramWarnings(nodes, edges) {
  const warns = [];
  const connectedIds = new Set();
  edges.forEach((e) => {
    connectedIds.add(e.source);
    connectedIds.add(e.target);
  });
  nodes.forEach((n) => {
    if (n.shape !== 'container' && !connectedIds.has(n.id) && nodes.length > 1) {
      warns.push(`Disconnected node: "${n.label}"`);
    }
    if (!String(n.label || '').trim()) {
      warns.push(`Node ${n.id} has an empty label`);
    }
  });
  return warns;
}

export function computeSelectionBounds(selectedNodes) {
  if (!selectedNodes.length) return null;
  const minX = Math.min(...selectedNodes.map((n) => n.x));
  const minY = Math.min(...selectedNodes.map((n) => n.y));
  const maxX = Math.max(...selectedNodes.map((n) => n.x + n.w));
  const maxY = Math.max(...selectedNodes.map((n) => n.y + n.h));
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
}

export function computeMinimapData(visibleNodes) {
  if (!visibleNodes.length) return null;
  const minX = Math.min(...visibleNodes.map((n) => n.x)) - 60;
  const minY = Math.min(...visibleNodes.map((n) => n.y)) - 60;
  const maxX = Math.max(...visibleNodes.map((n) => n.x + n.w)) + 60;
  const maxY = Math.max(...visibleNodes.map((n) => n.y + n.h)) + 60;
  return { minX, minY, w: Math.max(300, maxX - minX), h: Math.max(200, maxY - minY) };
}
