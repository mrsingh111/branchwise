import React from 'react';
import {
  Lock,
  Unlock,
  Link2,
  Copy,
  Trash2,
  ExternalLink,
  CheckCircle2,
} from 'lucide-react';
import { buildEdgePath, getNodePorts, getDefaultStyleForShape, computeNodeSizeForLabel } from './shapeCatalog';
import { sanitizeExternalUrl } from './importValidation';
import { makeId } from '../storage/db';
import StudioShapeSVG from './StudioShapeSVG';
import StudioBottomDock from './StudioBottomDock';
import { studioStyles as styles } from './studioStyles';

const GRID_SIZE = 20;

export default function StudioCanvas({
  splitMermaid,
  mermaidType,
  setMermaidType,
  handleSyncCanvasToMermaid,
  handleApplyMermaidToCanvas,
  mermaidCode,
  setMermaidCode,
  mermaidValidation,
  canvasRef,
  handleCanvasPointerDown,
  handleCanvasPointerMove,
  handleCanvasPointerUp,
  graphLocked,
  tool,
  snapVal,
  snapToGrid,
  layers,
  nodes,
  edges,
  commitGraph,
  setSelectedNodeIds,
  setSelectedEdgeId,
  setInlineEdit,
  screenToCanvas,
  showGrid,
  viewport,
  setViewport,
  selectedNodeIds,
  selectedEdgeId,
  visibleNodes,
  visibleNodeMap,
  flowTrace,
  wfActiveNodeId,
  wfLogs,
  alignGuides,
  connecting,
  condRule,
  theme,
  handleNodePointerDown,
  handlePortPointerDown,
  inlineEdit,
  selectionBounds,
  selectedNodes,
  handleResizePointerDown,
  setTool,
  setConnectSourceId,
  connectSourceId,
  duplicateSelection,
  updateSelectedNodes,
  deleteSelection,
  marquee,
  livePeers,
  setGraphLocked,
  showCanvasToast,
  canvasToast,
  handleUndo,
  handleRedo,
  undoStack,
  redoStack,
  zoomToBounds,
  setShowGrid,
  setSnapToGrid,
  layoutMenuOpen,
  setLayoutMenuOpen,
  shortcutsOpen,
  setShortcutsOpen,
  minimapData,
}) {
  return (
    <>
        {/* SPLIT-SCREEN MERMAID CODE PANE */}
        {splitMermaid && (
          <section style={styles.mermaidPane}>
            <div style={styles.mermaidHeader}>
              <select value={mermaidType} onChange={(e) => setMermaidType(e.target.value)} style={styles.smallSelect}>
                <option value="flowchart">flowchart</option>
                <option value="sequenceDiagram">sequenceDiagram</option>
                <option value="classDiagram">classDiagram</option>
                <option value="stateDiagram-v2">stateDiagram-v2</option>
                <option value="erDiagram">erDiagram</option>
              </select>
              <div style={{ display: 'flex', gap: 6 }}>
                <button onClick={handleSyncCanvasToMermaid} style={styles.miniTextBtn} title="Serialize visual diagram to Mermaid">
                  From Canvas
                </button>
                <button onClick={handleApplyMermaidToCanvas} style={styles.applyMermaidBtn} title="Parse Mermaid into editable canvas">
                  Apply to Canvas
                </button>
              </div>
            </div>
            <textarea
              value={mermaidCode}
              onChange={(e) => setMermaidCode(e.target.value)}
              spellCheck={false}
              style={styles.codeArea}
              placeholder="flowchart TD&#10;  A[Start] --> B{Decision}"
            />
            <div style={styles.mermaidStatus}>
              {mermaidValidation.valid ? (
                <span style={{ color: '#52A87A', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <CheckCircle2 size={13} /> Valid {mermaidValidation.diagramType} ({mermaidValidation.nodes.length} nodes)
                </span>
              ) : (
                <div style={{ color: '#E06C75' }}>
                  {mermaidValidation.errors.map((err, i) => (
                    <div key={i}>
                      Line {err.line}: {err.message}
                    </div>
                  ))}
                </div>
              )}
              {mermaidValidation.warnings?.length > 0 && (
                <div style={{ color: '#D49B38', marginTop: 4 }}>
                  {mermaidValidation.warnings.map((w, i) => (
                    <div key={i}>
                      Warning (Line {w.line}): {w.message}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        )}

        {/* CENTER INFINITE CANVAS */}
        <main
          ref={canvasRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={handleCanvasPointerUp}
          onDoubleClick={(e) => {
            if (graphLocked || tool === 'pan') return;
            if (e.target === canvasRef.current || e.target.dataset?.canvasBg === 'true') {
              const pt = screenToCanvas(e.clientX, e.clientY);
              const defStyle = getDefaultStyleForShape('process');
              const newNode = {
                id: makeId('n'),
                label: 'New Node',
                shape: 'process',
                x: snapVal(pt.x - 75, snapToGrid),
                y: snapVal(pt.y - 28, snapToGrid),
                w: 150,
                h: 56,
                fill: defStyle.fill,
                stroke: defStyle.stroke,
                textColor: '',
                fontSize: 13,
                layerId: layers[0]?.id || 'layer_default',
                locked: false,
                groupId: null,
                metadata: {},
              };
              commitGraph([...nodes, newNode], edges);
              setSelectedNodeIds([newNode.id]);
              setSelectedEdgeId(null);
              setInlineEdit({ type: 'node', id: newNode.id, value: newNode.label });
            }
          }}
          style={{
            ...styles.canvas,
            cursor: tool === 'pan' ? 'grab' : connecting ? 'crosshair' : 'default',
            backgroundImage: showGrid
              ? `radial-gradient(var(--grid-line) 1.3px, transparent 1.3px)`
              : 'none',
            backgroundSize: `${GRID_SIZE * viewport.zoom}px ${GRID_SIZE * viewport.zoom}px`,
            backgroundPosition: `${viewport.x}px ${viewport.y}px`,
          }}
        >
          <div
            data-canvas-bg="true"
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
              transformOrigin: '0 0',
              width: 1,
              height: 1,
            }}
          >
            {/* Edges SVG Layer */}
            <svg
              style={{
                position: 'absolute',
                left: -5000,
                top: -5000,
                width: 10000,
                height: 10000,
                overflow: 'visible',
                pointerEvents: 'none',
              }}
              viewBox="-5000 -5000 10000 10000"
            >
              <defs>
                <marker id="studio-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--text-soft)" />
                </marker>
                <marker id="studio-arrow-sel" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                  <path d="M 0 1 L 10 5 L 0 9 z" fill="#6E8AE6" />
                </marker>
              </defs>

              {/* Smart alignment guide lines */}
              {alignGuides.x !== null && (
                <line x1={alignGuides.x} y1={-4000} x2={alignGuides.x} y2={4000} stroke="#48B2C6" strokeWidth={1.2} strokeDasharray="5 4" />
              )}
              {alignGuides.y !== null && (
                <line x1={-4000} y1={alignGuides.y} x2={4000} y2={alignGuides.y} stroke="#48B2C6" strokeWidth={1.2} strokeDasharray="5 4" />
              )}

              {/* Live drag-to-connect preview */}
              {connecting && (
                <line
                  x1={connecting.startX}
                  y1={connecting.startY}
                  x2={connecting.curX}
                  y2={connecting.curY}
                  stroke="#6E8AE6"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
              )}

              {edges.map((edge) => {
                const s = visibleNodeMap.get(edge.source);
                const t = visibleNodeMap.get(edge.target);
                if (!s || !t) return null;
                const { d, labelX, labelY } = buildEdgePath(s, t, edge.routing || 'orthogonal');
                const isSel = selectedEdgeId === edge.id;
                const wfVisitedEdge = wfLogs.some((l) => l.nodeId === edge.source) && (wfActiveNodeId === edge.target || wfLogs.some((l) => l.nodeId === edge.target));
                const inFlow = flowTrace.traceEdges.has(edge.id) || wfVisitedEdge;
                return (
                  <g key={edge.id} style={{ pointerEvents: 'auto', cursor: 'pointer' }}>
                    <path
                      d={d}
                      fill="none"
                      stroke="transparent"
                      strokeWidth={14}
                      onClick={(ev) => {
                        ev.stopPropagation();
                        setSelectedEdgeId(edge.id);
                        setSelectedNodeIds([]);
                      }}
                      onDoubleClick={(ev) => {
                        ev.stopPropagation();
                        if (graphLocked) return;
                        setInlineEdit({ type: 'edge', id: edge.id, value: edge.label || '' });
                      }}
                    />
                    <path
                      d={d}
                      fill="none"
                      stroke={isSel ? '#52A87A' : inFlow ? '#6E8AE6' : edge.stroke || 'var(--text-soft)'}
                      strokeWidth={isSel || inFlow ? (edge.strokeWidth || 2) + 1.2 : edge.strokeWidth || 2}
                      strokeDasharray={edge.lineStyle === 'dashed' ? '7 5' : undefined}
                      markerEnd={edge.arrowEnd !== 'none' ? (isSel || inFlow ? 'url(#studio-arrow-sel)' : 'url(#studio-arrow)') : undefined}
                      markerStart={edge.arrowStart === 'arrow' ? 'url(#studio-arrow)' : undefined}
                      style={{ pointerEvents: 'none' }}
                    />
                    {inFlow && (
                      <circle r={isSel ? 5 : 4} fill={isSel ? '#52A87A' : '#6E8AE6'} style={{ pointerEvents: 'none' }}>
                        <animateMotion dur="1.15s" repeatCount="indefinite" path={d} />
                      </circle>
                    )}
                    {edge.label && (
                      <g
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedEdgeId(edge.id);
                          setSelectedNodeIds([]);
                        }}
                        onDoubleClick={(ev) => {
                          ev.stopPropagation();
                          if (graphLocked) return;
                          setInlineEdit({ type: 'edge', id: edge.id, value: edge.label || '' });
                        }}
                      >
                        <rect
                          x={labelX - edge.label.length * 3.6 - 7}
                          y={labelY - 11}
                          width={edge.label.length * 7.2 + 14}
                          height={22}
                          rx={6}
                          fill="var(--surface)"
                          stroke={isSel ? '#6E8AE6' : 'var(--border-strong)'}
                        />
                        <text x={labelX} y={labelY + 4} textAnchor="middle" fill="var(--text)" fontSize="11.5" fontWeight="500">
                          {edge.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Nodes Layer (containers first so they sit behind) */}
            {[...visibleNodes.filter((n) => n.shape === 'container'), ...visibleNodes.filter((n) => n.shape !== 'container')].map((node) => {
              const isSel = selectedNodeIds.includes(node.id);
              const ports = getNodePorts(node);
              const condMatch =
                condRule.keyword.trim() &&
                String(node.label || '').toLowerCase().includes(condRule.keyword.trim().toLowerCase());
              const condColor = condMatch ? { fill: condRule.fill, stroke: condRule.stroke } : null;

              return (
                <div
                  key={node.id}
                  onPointerDown={(e) => handleNodePointerDown(e, node)}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (graphLocked) return;
                    setInlineEdit({ type: 'node', id: node.id, value: node.label || '' });
                  }}
                  style={{
                    position: 'absolute',
                    left: node.x,
                    top: node.y,
                    width: node.w,
                    height: node.h,
                    cursor: graphLocked || node.locked ? 'default' : 'move',
                    userSelect: 'none',
                    borderRadius: 10,
                    boxShadow:
                      wfActiveNodeId === node.id
                        ? '0 0 0 3px #52A87A, 0 0 18px rgba(82,168,122,0.45)'
                        : wfLogs.some((l) => l.nodeId === node.id)
                        ? '0 0 0 2px rgba(82,168,122,0.55)'
                        : flowTrace.traceNodes.has(node.id)
                        ? '0 0 0 2px rgba(110,138,230,0.65)'
                        : undefined,
                  }}
                >
                  <StudioShapeSVG node={node} isSelected={isSel} conditionalColor={condColor} isDark={theme === 'dark'} />

                  {node.locked && (
                    <div style={styles.lockBadge} title="Locked">
                      <Lock size={10} />
                    </div>
                  )}

                  {(() => {
                    const safeLink = sanitizeExternalUrl(node.metadata?.link);
                    return safeLink ? (
                      <a
                        href={safeLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        style={styles.linkBadge}
                        title={safeLink}
                      >
                        <ExternalLink size={10} />
                      </a>
                    ) : null;
                  })()}

                  {/* Connection Ports */}
                  {isSel && !graphLocked &&
                    Object.entries(ports).map(([dir, pt]) => (
                      <div
                        key={dir}
                        onPointerDown={(e) => handlePortPointerDown(e, node, pt)}
                        style={{
                          ...styles.port,
                          left: pt.x - node.x - 5,
                          top: pt.y - node.y - 5,
                        }}
                        title={`Drag to connect from ${dir}`}
                      />
                    ))}

                  {/* Inline Label Editor */}
                  {inlineEdit?.type === 'node' && inlineEdit.id === node.id && (
                    <input
                      value={inlineEdit.value}
                      onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                      onBlur={() => {
                        commitGraph(
                          nodes.map((n) => {
                            if (n.id !== node.id) return n;
                            const sized = computeNodeSizeForLabel(
                              inlineEdit.value,
                              n.shape,
                              n.w,
                              n.h,
                              n.fontSize || 13
                            );
                            return { ...n, label: inlineEdit.value, w: sized.w, h: sized.h };
                          }),
                          edges
                        );
                        setInlineEdit(null);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') e.target.blur();
                        if (e.key === 'Escape') setInlineEdit(null);
                      }}
                      style={styles.inlineInput}
                      autoFocus
                    />
                  )}
                </div>
              );
            })}

            {/* Multi-object / Single-object Selection Bounding Box & Resize Handle */}
            {selectionBounds && (
              <div
                style={{
                  position: 'absolute',
                  left: selectionBounds.x - 4,
                  top: selectionBounds.y - 4,
                  width: selectionBounds.w + 8,
                  height: selectionBounds.h + 8,
                  border: '1.5px dashed #6E8AE6',
                  borderRadius: 6,
                  pointerEvents: 'none',
                }}
              >
                {!graphLocked && (
                  <div
                    onPointerDown={handleResizePointerDown}
                    style={{ ...styles.resizeHandle, pointerEvents: 'auto' }}
                    title="Drag to resize"
                  />
                )}
              </div>
            )}

            {/* Whimsical-style Contextual Floating Node Toolbar */}
            {selectedNodes.length === 1 && !graphLocked && !inlineEdit && (
              <div
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => e.stopPropagation()}
                style={{
                  position: 'absolute',
                  left: selectedNodes[0].x + selectedNodes[0].w / 2,
                  top: selectedNodes[0].y - 44,
                  transform: 'translateX(-50%)',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 6px',
                  borderRadius: 10,
                  background: 'var(--surface-glass)',
                  border: '1px solid var(--border-strong)',
                  boxShadow: '0 8px 20px rgba(0,0,0,0.28)',
                  backdropFilter: 'blur(8px)',
                  zIndex: 25,
                  userSelect: 'none',
                }}
                role="toolbar"
                aria-label="Node quick actions"
              >
                <button
                  type="button"
                  onClick={() => {
                    setTool('connect');
                    setConnectSourceId(selectedNodes[0].id);
                    showCanvasToast('Click a target node to connect');
                  }}
                  style={styles.ctxIconBtn}
                  title="Connect from this node"
                >
                  <Link2 size={13} />
                </button>
                <button
                  type="button"
                  onClick={duplicateSelection}
                  style={styles.ctxIconBtn}
                  title="Duplicate (Ctrl+D)"
                >
                  <Copy size={13} />
                </button>
                <button
                  type="button"
                  onClick={() => updateSelectedNodes((n) => ({ ...n, locked: !n.locked }))}
                  style={{ ...styles.ctxIconBtn, color: selectedNodes[0].locked ? '#E5C07B' : 'var(--text-soft)' }}
                  title={selectedNodes[0].locked ? 'Unlock Node' : 'Lock Node'}
                >
                  {selectedNodes[0].locked ? <Unlock size={13} /> : <Lock size={13} />}
                </button>
                <div style={{ width: 1, height: 14, background: 'var(--border)', margin: '0 2px' }} />
                {[
                  { stroke: '#6E8AE6', fill: 'rgba(110, 138, 230, 0.16)', name: 'Blue' },
                  { stroke: '#52A87A', fill: 'rgba(82, 168, 122, 0.16)', name: 'Green' },
                  { stroke: '#D49B38', fill: 'rgba(212, 155, 56, 0.16)', name: 'Amber' },
                  { stroke: '#E06C75', fill: 'rgba(224, 108, 117, 0.16)', name: 'Red' },
                ].map((c) => (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => updateSelectedNodes((n) => ({ ...n, stroke: c.stroke, fill: c.fill }))}
                    style={{
                      width: 14,
                      height: 14,
                      borderRadius: 999,
                      background: c.stroke,
                      border: selectedNodes[0].stroke === c.stroke ? '2px solid var(--text)' : '1px solid rgba(255,255,255,0.25)',
                      cursor: 'pointer',
                      padding: 0,
                    }}
                    title={`Color: ${c.name}`}
                  />
                ))}
                <div style={{ width: 1, height: 14, background: 'var(--border)', margin: '0 2px' }} />
                <button
                  type="button"
                  onClick={deleteSelection}
                  style={{ ...styles.ctxIconBtn, color: '#E06C75' }}
                  title="Delete (Del)"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            )}

            {/* Marquee Box */}
            {marquee && (
              <div
                style={{
                  position: 'absolute',
                  left: Math.min(marquee.x1, marquee.x2),
                  top: Math.min(marquee.y1, marquee.y2),
                  width: Math.abs(marquee.x2 - marquee.x1),
                  height: Math.abs(marquee.y2 - marquee.y1),
                  background: 'rgba(110, 138, 230, 0.14)',
                  border: '1px solid #6E8AE6',
                  pointerEvents: 'none',
                }}
              />
            )}

            {/* Remote Live Cursors */}
            {livePeers.map((peer) =>
              typeof peer.x === 'number' && typeof peer.y === 'number' ? (
                <div
                  key={peer.id}
                  style={{
                    position: 'absolute',
                    left: peer.x,
                    top: peer.y,
                    pointerEvents: 'none',
                    zIndex: 45,
                    transform: 'translate(-2px, -2px)',
                  }}
                >
                  <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ display: 'block' }}>
                    <path
                      d="M2 2L6.5 14L8.6 8.6L14 6.5L2 2Z"
                      fill={peer.color || '#6E8AE6'}
                      stroke="#0F1115"
                      strokeWidth="1.2"
                    />
                  </svg>
                  <span
                    style={{
                      display: 'inline-block',
                      marginLeft: 12,
                      marginTop: -2,
                      padding: '2px 7px',
                      borderRadius: 999,
                      background: peer.color || '#6E8AE6',
                      color: '#0F1115',
                      fontSize: 10.5,
                      fontWeight: 700,
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.35)',
                    }}
                  >
                    {peer.name}
                  </span>
                </div>
              ) : null
            )}
          </div>

          {/* Inline Edge Label Editor */}
          {inlineEdit?.type === 'edge' && (
            <div style={styles.edgeEditOverlay}>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>Connector Label:</span>
              <input
                value={inlineEdit.value}
                onChange={(e) => setInlineEdit({ ...inlineEdit, value: e.target.value })}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    commitGraph(
                      nodes,
                      edges.map((ed) => (ed.id === inlineEdit.id ? { ...ed, label: inlineEdit.value } : ed))
                    );
                    setInlineEdit(null);
                  }
                  if (e.key === 'Escape') setInlineEdit(null);
                }}
                style={styles.propInput}
                autoFocus
              />
              <button
                style={styles.miniTextBtn}
                onClick={() => {
                  commitGraph(
                    nodes,
                    edges.map((ed) => (ed.id === inlineEdit.id ? { ...ed, label: inlineEdit.value } : ed))
                  );
                  setInlineEdit(null);
                }}
              >
                Save
              </button>
            </div>
          )}

          {/* TOP-CENTER CANVAS LOCK / TOAST HUD */}
          {graphLocked && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                top: 12,
                left: '50%',
                transform: 'translateX(-50%)',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                padding: '5px 12px',
                borderRadius: 999,
                background: 'rgba(229, 192, 123, 0.16)',
                border: '1px solid rgba(229, 192, 123, 0.45)',
                color: '#E5C07B',
                fontSize: 12,
                fontWeight: 600,
                backdropFilter: 'blur(8px)',
                zIndex: 18,
              }}
            >
              <Lock size={13} />
              <span>Graph locked · Pan & zoom active</span>
              <button
                type="button"
                onClick={() => {
                  setGraphLocked(false);
                  showCanvasToast('Graph unlocked');
                }}
                style={{
                  background: 'rgba(229, 192, 123, 0.22)',
                  border: '1px solid rgba(229, 192, 123, 0.5)',
                  color: '#E5C07B',
                  borderRadius: 999,
                  padding: '2px 8px',
                  fontSize: 11,
                  fontWeight: 600,
                  cursor: 'pointer',
                }}
              >
                Unlock (L)
              </button>
            </div>
          )}

          {canvasToast && !graphLocked && (
            <div
              style={{
                position: 'absolute',
                top: 12,
                left: '50%',
                transform: 'translateX(-50%)',
                padding: '5px 12px',
                borderRadius: 999,
                background: 'var(--surface-glass)',
                border: '1px solid var(--border-strong)',
                color: 'var(--text)',
                fontSize: 12,
                fontWeight: 500,
                zIndex: 18,
                pointerEvents: 'none',
              }}
            >
              {canvasToast}
            </div>
          )}

          <StudioBottomDock
            tool={tool}
            setTool={setTool}
            connectSourceId={connectSourceId}
            setConnectSourceId={setConnectSourceId}
            graphLocked={graphLocked}
            handleUndo={handleUndo}
            handleRedo={handleRedo}
            undoStack={undoStack}
            redoStack={redoStack}
            setViewport={setViewport}
            viewport={viewport}
            zoomToBounds={zoomToBounds}
            nodes={nodes}
            visibleNodes={visibleNodes}
            edges={edges}
            commitGraph={commitGraph}
            selectedNodes={selectedNodes}
            showGrid={showGrid}
            setShowGrid={setShowGrid}
            snapToGrid={snapToGrid}
            setSnapToGrid={setSnapToGrid}
            setGraphLocked={setGraphLocked}
            showCanvasToast={showCanvasToast}
            layoutMenuOpen={layoutMenuOpen}
            setLayoutMenuOpen={setLayoutMenuOpen}
            shortcutsOpen={shortcutsOpen}
            setShortcutsOpen={setShortcutsOpen}
          />

          {/* MINIMAP */}
          {minimapData && (
            <div style={styles.minimap}>
              <svg
                width="148"
                height="94"
                viewBox={`${minimapData.minX} ${minimapData.minY} ${minimapData.w} ${minimapData.h}`}
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const rx = (e.clientX - rect.left) / rect.width;
                  const ry = (e.clientY - rect.top) / rect.height;
                  const cx = minimapData.minX + rx * minimapData.w;
                  const cy = minimapData.minY + ry * minimapData.h;
                  const cRect = canvasRef.current?.getBoundingClientRect();
                  if (cRect) {
                    setViewport((v) => ({ ...v, x: cRect.width / 2 - cx * v.zoom, y: cRect.height / 2 - cy * v.zoom }));
                  }
                }}
                style={{ cursor: 'pointer', display: 'block' }}
              >
                {visibleNodes.map((n) => (
                  <rect
                    key={n.id}
                    x={n.x}
                    y={n.y}
                    width={n.w}
                    height={n.h}
                    fill={selectedNodeIds.includes(n.id) ? '#6E8AE6' : 'var(--text-soft)'}
                    fillOpacity="0.45"
                    rx="4"
                  />
                ))}
              </svg>
            </div>
          )}
        </main>
    </>
  );
}
