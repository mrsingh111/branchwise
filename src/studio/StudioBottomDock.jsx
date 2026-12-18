import React from 'react';
import {
  MousePointer2,
  Hand,
  Link2,
  Undo2,
  Redo2,
  ZoomOut,
  ZoomIn,
  Maximize2,
  Grid3X3,
  Magnet,
  Lock,
  Unlock,
  LayoutGrid,
  HelpCircle,
  X,
} from 'lucide-react';
import { autoLayoutNodes } from '../mermaid/mermaidEngine';
import { applyGridAutoLayout } from './shapeCatalog';
import { studioStyles as styles } from './studioStyles';

export default function StudioBottomDock({
  tool,
  setTool,
  connectSourceId,
  setConnectSourceId,
  graphLocked,
  handleUndo,
  handleRedo,
  undoStack,
  redoStack,
  setViewport,
  viewport,
  zoomToBounds,
  nodes,
  visibleNodes,
  edges,
  commitGraph,
  selectedNodes,
  showGrid,
  setShowGrid,
  snapToGrid,
  setSnapToGrid,
  setGraphLocked,
  showCanvasToast,
  layoutMenuOpen,
  setLayoutMenuOpen,
  shortcutsOpen,
  setShortcutsOpen,
}) {
  return (
    <>
          {/* BOTTOM-CENTER CANVAS DOCK */}
          <div
            onPointerDown={(e) => e.stopPropagation()}
            style={{
              position: 'absolute',
              bottom: 14,
              left: '50%',
              transform: 'translateX(-50%)',
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              flexWrap: 'nowrap',
              width: 'max-content',
              maxWidth: 'calc(100% - 24px)',
              padding: '6px 10px',
              borderRadius: 12,
              background: 'var(--surface-glass)',
              border: '1px solid var(--border-strong)',
              boxShadow: '0 8px 24px rgba(0,0,0,0.32)',
              zIndex: 16,
            }}
          >
            <button
              onClick={() => {
                setTool('select');
                setConnectSourceId(null);
              }}
              style={{ ...styles.topBtn, background: tool === 'select' ? 'var(--accent)' : 'var(--surface-2)', color: tool === 'select' ? 'var(--accent-inv)' : 'var(--text)' }}
              title="Select Tool (V)"
            >
              <MousePointer2 size={15} />
            </button>
            <button
              onClick={() => {
                setTool('pan');
                setConnectSourceId(null);
              }}
              style={{ ...styles.topBtn, background: tool === 'pan' ? 'var(--accent)' : 'var(--surface-2)', color: tool === 'pan' ? 'var(--accent-inv)' : 'var(--text)' }}
              title="Pan Tool (Space + Drag)"
            >
              <Hand size={15} />
            </button>
            <button
              onClick={() => {
                if (graphLocked) return;
                const next = tool === 'connect' ? 'select' : 'connect';
                setTool(next);
                setConnectSourceId(next === 'connect' && selectedNodes.length === 1 ? selectedNodes[0].id : null);
              }}
              disabled={graphLocked}
              style={{
                ...styles.topTextBtn,
                opacity: graphLocked ? 0.4 : 1,
                background: tool === 'connect' ? '#52A87A' : 'var(--surface-2)',
                borderColor: tool === 'connect' ? '#52A87A' : 'var(--border)',
                color: tool === 'connect' ? '#fff' : 'var(--text)',
              }}
              title="Connect Two Nodes (Click source, then target)"
            >
              <Link2 size={14} /> {tool === 'connect' ? (connectSourceId ? 'Click Target' : 'Click Source') : 'Connect'}
            </button>
            <div style={styles.divider} />
            <button onClick={handleUndo} disabled={graphLocked || !undoStack.length} style={{ ...styles.topBtn, opacity: !graphLocked && undoStack.length ? 1 : 0.4 }} title="Undo (Ctrl+Z)">
              <Undo2 size={15} />
            </button>
            <button onClick={handleRedo} disabled={graphLocked || !redoStack.length} style={{ ...styles.topBtn, opacity: !graphLocked && redoStack.length ? 1 : 0.4 }} title="Redo (Ctrl+Y)">
              <Redo2 size={15} />
            </button>
            <div style={styles.divider} />
            <button onClick={() => setViewport((v) => ({ ...v, zoom: Math.max(0.2, v.zoom - 0.12) }))} style={styles.topBtn} title="Zoom Out">
              <ZoomOut size={15} />
            </button>
            <span style={styles.zoomText}>{Math.round(viewport.zoom * 100)}%</span>
            <button onClick={() => setViewport((v) => ({ ...v, zoom: Math.min(2.5, v.zoom + 0.12) }))} style={styles.topBtn} title="Zoom In">
              <ZoomIn size={15} />
            </button>
            <button onClick={() => zoomToBounds(visibleNodes)} style={styles.topBtn} title="Zoom to Fit">
              <Maximize2 size={15} />
            </button>
            {selectedNodes.length > 0 && (
              <button onClick={() => zoomToBounds(selectedNodes)} style={styles.topTextBtn} title="Zoom to Selection">
                Fit Sel
              </button>
            )}
            <div style={styles.divider} />
            <button
              onClick={() => {
                setShowGrid((g) => {
                  showCanvasToast(!g ? 'Grid: Shown' : 'Grid: Hidden');
                  return !g;
                });
              }}
              style={{ ...styles.topBtn, color: showGrid ? '#6E8AE6' : 'var(--muted)' }}
              title="Toggle Grid"
            >
              <Grid3X3 size={15} />
            </button>
            <button
              onClick={() => {
                setSnapToGrid((s) => {
                  showCanvasToast(!s ? 'Snap to grid: On (20px)' : 'Snap to grid: Off (free)');
                  return !s;
                });
              }}
              style={{ ...styles.topBtn, color: snapToGrid ? '#6E8AE6' : 'var(--muted)' }}
              title="Snap to Grid (20px)"
            >
              <Magnet size={15} />
            </button>
            <div style={styles.divider} />
            <button
              onClick={() => {
                setGraphLocked((g) => {
                  const next = !g;
                  showCanvasToast(next ? 'Graph locked (read-only)' : 'Graph unlocked');
                  return next;
                });
                setConnectSourceId(null);
                if (tool === 'connect') setTool('select');
              }}
              style={{
                ...styles.topBtn,
                background: graphLocked ? 'rgba(229, 192, 123, 0.2)' : 'var(--surface-2)',
                color: graphLocked ? '#E5C07B' : 'var(--text)',
                border: graphLocked ? '1px solid rgba(229, 192, 123, 0.45)' : '1px solid transparent',
              }}
              title={graphLocked ? 'Unlock Whole Graph (L)' : 'Lock Whole Graph (L)'}
              aria-pressed={graphLocked}
              aria-label={graphLocked ? 'Unlock Whole Graph' : 'Lock Whole Graph'}
            >
              {graphLocked ? <Lock size={15} /> : <Unlock size={15} />}
            </button>
            <div style={{ position: 'relative' }}>
              <button
                onClick={() => !graphLocked && setLayoutMenuOpen((o) => !o)}
                disabled={graphLocked}
                style={{ ...styles.topTextBtn, opacity: graphLocked ? 0.4 : 1 }}
                title="Auto-Layout"
              >
                <LayoutGrid size={14} /> Layout
              </button>
              {layoutMenuOpen && (
                <div style={{ ...styles.dropdown, top: 'auto', bottom: 36, left: 'auto', right: 0 }} onClick={() => setLayoutMenuOpen(false)}>
                  <button
                    style={styles.dropItem}
                    onClick={() => {
                      const laid = autoLayoutNodes(nodes, edges, 'TD');
                      commitGraph(laid, edges);
                      zoomToBounds(laid);
                    }}
                  >
                    Hierarchical (Top-Down)
                  </button>
                  <button
                    style={styles.dropItem}
                    onClick={() => {
                      const laid = autoLayoutNodes(nodes, edges, 'LR');
                      commitGraph(laid, edges);
                      zoomToBounds(laid);
                    }}
                  >
                    Hierarchical (Left-Right)
                  </button>
                  <button
                    style={styles.dropItem}
                    onClick={() => {
                      const laid = applyGridAutoLayout(nodes);
                      commitGraph(laid, edges);
                      zoomToBounds(laid);
                    }}
                  >
                    Grid Layout
                  </button>
                </div>
              )}
            </div>
            <div style={styles.divider} />
            <button
              onClick={() => setShortcutsOpen((s) => !s)}
              style={{ ...styles.topBtn, color: shortcutsOpen ? 'var(--accent)' : 'var(--muted)' }}
              title="Keyboard & Mouse Shortcuts (?)"
              aria-label="Keyboard Shortcuts"
            >
              <HelpCircle size={15} />
            </button>
          </div>

          {shortcutsOpen && (
            <div
              onPointerDown={(e) => e.stopPropagation()}
              style={{
                position: 'absolute',
                bottom: 64,
                left: '50%',
                transform: 'translateX(-50%)',
                width: 340,
                maxWidth: 'calc(100% - 24px)',
                background: 'var(--surface)',
                border: '1px solid var(--border-strong)',
                borderRadius: 12,
                padding: '12px 14px',
                boxShadow: '0 18px 44px rgba(0,0,0,0.45)',
                zIndex: 30,
              }}
              role="dialog"
              aria-label="Keyboard and Mouse Shortcuts"
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="mono" style={{ fontSize: 11, letterSpacing: 0.8, color: 'var(--muted)' }}>
                  CANVAS SHORTCUTS
                </span>
                <button
                  type="button"
                  onClick={() => setShortcutsOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--muted)', cursor: 'pointer', display: 'grid', placeItems: 'center' }}
                >
                  <X size={14} />
                </button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 12 }}>
                {[
                  ['Scroll / Pan', 'Mouse Wheel'],
                  ['Horizontal Pan', 'Shift + Wheel'],
                  ['Zoom to Cursor', 'Ctrl + Wheel'],
                  ['New Node at Cursor', 'Double-Click Canvas'],
                  ['Lock / Unlock Graph', 'L'],
                  ['Pan Tool', 'Space + Drag'],
                  ['Duplicate / Delete', 'Ctrl+D / Del'],
                  ['Undo / Redo', 'Ctrl+Z / Ctrl+Y'],
                ].map(([label, keys]) => (
                  <div key={label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ color: 'var(--text-soft)' }}>{label}</span>
                    <span
                      className="mono"
                      style={{
                        fontSize: 10.5,
                        color: 'var(--text)',
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        borderRadius: 5,
                        padding: '2px 6px',
                      }}
                    >
                      {keys}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
    </>
  );
}
