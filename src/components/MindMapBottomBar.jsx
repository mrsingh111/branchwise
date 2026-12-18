import React from 'react';
import {
  ZoomOut,
  Maximize2,
  ZoomIn,
  Search,
  Eye,
  EyeOff,
  Link2,
  LayoutGrid,
  Lock,
  Unlock,
  Play,
  CheckCircle2,
  Loader2,
  Send,
} from 'lucide-react';
import { mindMapStyles as styles } from './mindMapStyles';

export default function MindMapBottomBar({
  defaultZoom,
  setZoom,
  setPan,
  setSearchOpen,
  recallMode,
  setRecallMode,
  setRevealedIds,
  linkMode,
  setLinkMode,
  setLinkSource,
  layoutMode,
  setLayoutMode,
  setNodeOffsets,
  mapLocked,
  setMapLocked,
  presentIdx,
  setPresentIdx,
  goToPresentSlide,
  expandedBranches,
  setExpandedBranches,
  map,
  barMode,
  setBarMode,
  askInput,
  setAskInput,
  askLoading,
  handleAsk,
}) {
  return (
    <>
      {/* Bottom Controls + Ask About This Map */}
      <div style={styles.bottomDock} className="no-print">
        <div style={styles.toolbarRow}>
          <div style={styles.toolGroup}>
            <button onClick={() => setZoom((z) => Math.max(0.38, +(z - 0.12).toFixed(2)))} style={styles.toolBtn} title="Zoom Out">
              <ZoomOut size={16} />
            </button>
            <button onClick={() => { setPan({ x: 0, y: 0 }); setZoom(defaultZoom); }} style={styles.toolBtn} title="Fit to screen">
              <Maximize2 size={15} />
            </button>
            <button onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.12).toFixed(2)))} style={styles.toolBtn} title="Zoom In">
              <ZoomIn size={16} />
            </button>
            <button onClick={() => setSearchOpen((s) => !s)} style={styles.toolBtn} title="Search nodes">
              <Search size={15} />
            </button>
            <button
              onClick={() => {
                setRecallMode((r) => !r);
                setRevealedIds(new Set());
              }}
              style={{
                ...styles.toolBtn,
                width: 'auto',
                padding: '0 9px',
                fontSize: 12,
                color: recallMode ? '#52A87A' : 'var(--text-soft)',
              }}
              title="Blur nodes to test your memory"
            >
              {recallMode ? <Eye size={14} style={{ marginRight: 5 }} /> : <EyeOff size={14} style={{ marginRight: 5 }} />}
              Recall
            </button>
            <button
              onClick={() => {
                setLinkMode((l) => !l);
                setLinkSource(null);
              }}
              style={{
                ...styles.toolBtn,
                width: 'auto',
                padding: '0 9px',
                fontSize: 12,
                color: linkMode ? '#D49B38' : 'var(--text-soft)',
              }}
              title="Synthesize a connection between any 2 nodes"
            >
              <Link2 size={14} style={{ marginRight: 5 }} />
              Link
            </button>
            <button
              onClick={() => {
                const next = layoutMode === 'radial' ? 'tree' : layoutMode === 'tree' ? 'org' : 'radial';
                setLayoutMode(next);
                setNodeOffsets({});
                setPan({ x: 0, y: 0 });
              }}
              style={{ ...styles.toolBtn, width: 'auto', padding: '0 9px', fontSize: 12 }}
              title="Switch layout: Radial / Tree / Org"
            >
              <LayoutGrid size={14} style={{ marginRight: 5 }} />
              {layoutMode === 'radial' ? 'Radial' : layoutMode === 'tree' ? 'Tree' : 'Org'}
            </button>
            <button
              onClick={() => {
                setMapLocked((v) => !v);
                setLinkMode(false);
                setLinkSource(null);
              }}
              style={{
                ...styles.toolBtn,
                width: 'auto',
                padding: '0 9px',
                fontSize: 12,
                color: mapLocked ? '#E5C07B' : 'var(--text-soft)',
                ...(mapLocked
                  ? {
                      background: 'rgba(229, 192, 123, 0.2)',
                      border: '1px solid rgba(229, 192, 123, 0.45)',
                    }
                  : {}),
              }}
              title={mapLocked ? 'Unlock Mind Map (L)' : 'Lock Mind Map (L)'}
              aria-pressed={mapLocked}
            >
              {mapLocked ? <Lock size={13} style={{ marginRight: 5 }} /> : <Unlock size={13} style={{ marginRight: 5 }} />}
              {mapLocked ? 'Locked' : 'Lock'}
            </button>
            <button
              onClick={() => {
                if (presentIdx !== null) setPresentIdx(null);
                else goToPresentSlide(0);
              }}
              style={{
                ...styles.toolBtn,
                width: 'auto',
                padding: '0 9px',
                fontSize: 12,
                color: presentIdx !== null ? '#52A87A' : 'var(--text-soft)',
              }}
              title="Step-through presentation mode"
            >
              <Play size={13} style={{ marginRight: 5 }} />
              Present
            </button>
            <button
              onClick={() => {
                if (expandedBranches.size === map.branches.length) {
                  setExpandedBranches(new Set());
                } else {
                  setExpandedBranches(new Set(map.branches.map((b) => b.id)));
                }
              }}
              style={{ ...styles.toolBtn, width: 'auto', padding: '0 10px', fontSize: 12 }}
            >
              <CheckCircle2 size={14} style={{ marginRight: 5 }} />
              {expandedBranches.size === map.branches.length ? 'Collapse' : 'Expand all'}
            </button>
          </div>
        </div>

        <form onSubmit={handleAsk} className="ml-input-box" style={styles.askBar}>
          <div style={styles.modeToggle}>
            <button
              type="button"
              onClick={() => setBarMode('ask')}
              style={{
                ...styles.modeBtn,
                background: barMode === 'ask' ? 'var(--surface-2)' : 'transparent',
                color: barMode === 'ask' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              Ask
            </button>
            <button
              type="button"
              onClick={() => setBarMode('edit')}
              style={{
                ...styles.modeBtn,
                background: barMode === 'edit' ? 'var(--surface-2)' : 'transparent',
                color: barMode === 'edit' ? 'var(--text)' : 'var(--muted)',
              }}
            >
              Edit Map
            </button>
          </div>
          <input
            value={askInput}
            onChange={(e) => setAskInput(e.target.value)}
            placeholder={
              barMode === 'edit'
                ? 'e.g. "Add a branch about security" or "Remove X"...'
                : 'Query this map or propose new nodes...'
            }
            style={styles.askInput}
          />
          <button type="submit" disabled={askLoading || !askInput.trim()} style={styles.askBtn}>
            {askLoading ? <Loader2 size={16} className="spin" /> : <Send size={16} />}
          </button>
        </form>
      </div>
    </>
  );
}
