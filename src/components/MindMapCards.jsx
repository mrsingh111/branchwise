import React from 'react';
import {
  X,
  Square,
  Cog,
  GitFork,
  Database,
  Plus,
  Sparkles,
  Pencil,
  Trash2,
  Loader2,
  RotateCcw,
  Check,
  ChevronLeft,
  ChevronRight,
  Link2,
} from 'lucide-react';
import { mindMapStyles as styles } from './mindMapStyles';

export default function MindMapCards({
  isMobile,
  selectedNode,
  setSelectedNode,
  setNodeShape,
  addNodeInline,
  setEditingNode,
  deleteNodeById,
  handleGoDeeper,
  deepLoading,
  masteredSet,
  reviewSet,
  setNodeMastery,
  setLinkSource,
  setLinkMode,
  activeLink,
  onUpdateMap,
  setActiveLink,
  latestReply,
  setLatestReply,
  focusNodeById,
  addSuggestedNode,
  presentIdx,
  setPresentIdx,
  map,
  goToPresentSlide,
}) {
  return (
    <>
      {/* Compact Node Action Card (Go Deeper with AI) */}
      {selectedNode && (
        <div
          data-scrollable
          style={isMobile ? styles.inspectorMobile : styles.inspector}
          className="no-print"
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#B9A7FF', textTransform: 'uppercase' }}>
              {selectedNode.isBranch ? 'Branch' : selectedNode.branch.label}
            </span>
            <button onClick={() => setSelectedNode(null)} style={styles.tinyClose}>
              <X size={14} />
            </button>
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, margin: '4px 0 8px' }}>
            {selectedNode.node.label}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, marginBottom: 8 }}>
            {[
              { id: 'card', label: 'Concept', Icon: Square },
              { id: 'process', label: 'Process', Icon: Cog },
              { id: 'decision', label: 'Decision', Icon: GitFork },
              { id: 'store', label: 'Store', Icon: Database },
            ].map(({ id, label, Icon }) => {
              const active = (selectedNode.node.shape || 'card') === id;
              return (
                <button
                  key={id}
                  onClick={() => setNodeShape(selectedNode.node.id, selectedNode.isBranch, id)}
                  style={{
                    ...styles.shapeChip,
                    borderColor: active ? 'var(--accent)' : 'var(--border)',
                    color: active ? 'var(--text)' : 'var(--text-soft)',
                    background: active ? 'var(--surface-2)' : 'transparent',
                  }}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr auto', gap: 6, marginBottom: 8 }}>
            <button
              onClick={() => addNodeInline(selectedNode.branch.id, 'New sub-idea')}
              style={styles.actionBtn}
              title="Shortcut: Tab"
            >
              <Plus size={14} /> <span>Add child</span>
            </button>
            <button
              onClick={() =>
                setEditingNode({
                  id: selectedNode.node.id,
                  text: selectedNode.node.label,
                  isBranch: selectedNode.isBranch,
                  branchId: selectedNode.branch.id,
                })
              }
              style={styles.actionBtn}
            >
              <Pencil size={13} /> <span>Rename</span>
            </button>
            <button
              onClick={() => deleteNodeById(selectedNode.node.id, selectedNode.isBranch)}
              style={{ ...styles.actionBtn, padding: '6px 10px', color: '#E06C52', borderColor: 'rgba(224, 108, 82, 0.35)' }}
              title="Delete (Shortcut: Delete)"
            >
              <Trash2 size={14} />
            </button>
          </div>
          <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
            <button
              onClick={() => setNodeMastery(selectedNode.node.id, masteredSet.has(selectedNode.node.id) ? null : 'mastered')}
              style={{
                ...styles.masteryBtn,
                borderColor: masteredSet.has(selectedNode.node.id) ? '#52A87A' : 'var(--border)',
                color: masteredSet.has(selectedNode.node.id) ? '#52A87A' : 'var(--text-soft)',
              }}
            >
              <Check size={13} /> Mastered
            </button>
            <button
              onClick={() => setNodeMastery(selectedNode.node.id, reviewSet.has(selectedNode.node.id) ? null : 'review')}
              style={{
                ...styles.masteryBtn,
                borderColor: reviewSet.has(selectedNode.node.id) ? '#D49B38' : 'var(--border)',
                color: reviewSet.has(selectedNode.node.id) ? '#D49B38' : 'var(--text-soft)',
              }}
            >
              <RotateCcw size={12} /> Review
            </button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <button onClick={handleGoDeeper} disabled={deepLoading} style={styles.goDeeperBtn}>
              {deepLoading ? <Loader2 size={14} className="spin" /> : <Sparkles size={14} />}
              <span>{deepLoading ? 'Expanding...' : 'Go Deeper with AI (+sub-nodes)'}</span>
            </button>
            <button
              onClick={() => {
                setLinkSource(selectedNode.node);
                setLinkMode(true);
                setSelectedNode(null);
              }}
              style={styles.connectBtn}
            >
              <Link2 size={13} />
              <span>Synthesize with another node</span>
            </button>
          </div>
        </div>
      )}

      {/* Cross-Link Synthesis Insight Card */}
      {activeLink && (
        <div data-scrollable style={styles.replyCard} className="no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11.5, fontWeight: 600, color: '#D49B38', display: 'flex', alignItems: 'center', gap: 6 }}>
              <Link2 size={13} /> {activeLink.fromLabel} ↔ {activeLink.toLabel}
            </span>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                onClick={() => {
                  onUpdateMap({
                    ...map,
                    crossLinks: (map.crossLinks || []).filter((l) => l.id !== activeLink.id),
                  });
                  setActiveLink(null);
                }}
                style={{ ...styles.tinyClose, width: 'auto', padding: '0 8px', fontSize: 11 }}
              >
                Remove
              </button>
              <button onClick={() => setActiveLink(null)} style={styles.tinyClose}>
                <X size={14} />
              </button>
            </div>
          </div>
          <p style={{ margin: 0, fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>
            {activeLink.insight}
          </p>
        </div>
      )}

      {/* Ask About This Map Reply Card */}
      {latestReply && (
        <div data-scrollable style={styles.replyCard} className="no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 600, color: '#A8E5FA', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Sparkles size={12} /> Answer · {latestReply.question}
            </span>
            <button onClick={() => setLatestReply(null)} style={styles.tinyClose}>
              <X size={14} />
            </button>
          </div>
          <p style={{ margin: '0 0 10px', fontSize: 13, color: 'var(--text)', lineHeight: 1.5 }}>
            {latestReply.answer}
          </p>

          {latestReply.referencedNodeIds?.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 8 }}>
              {latestReply.referencedNodeIds.map((id) => (
                <button
                  key={id}
                  onClick={() => focusNodeById(id)}
                  style={styles.refPill}
                >
                  ↗ Jump to {id}
                </button>
              ))}
            </div>
          )}

          {latestReply.suggestedNodes?.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 8 }}>
              <span style={{ fontSize: 11, color: '#9898A6' }}>Add new idea to map:</span>
              {latestReply.suggestedNodes.map((s, idx) => (
                <button
                  key={idx}
                  onClick={() => addSuggestedNode(s)}
                  style={styles.addSuggestBtn}
                >
                  <Plus size={13} />
                  <span>
                    <strong>{s.label}</strong> — {s.summary}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Presentation / Step-Through Card */}
      {presentIdx !== null && map.branches[presentIdx] && (
        <div style={styles.presentBar} className="no-print">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
            <span className="mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
              SLIDE {presentIdx + 1} / {map.branches.length}
            </span>
            <button onClick={() => setPresentIdx(null)} style={styles.tinyClose} title="Exit Presentation">
              <X size={14} />
            </button>
          </div>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--text)', marginBottom: 4 }}>
            {map.branches[presentIdx].label}
          </div>
          <div style={{ fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.45, marginBottom: 10 }}>
            {map.branches[presentIdx].summary}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
            <button
              onClick={() => goToPresentSlide(presentIdx - 1)}
              disabled={presentIdx === 0}
              style={{ ...styles.actionBtn, opacity: presentIdx === 0 ? 0.45 : 1 }}
            >
              <ChevronLeft size={14} /> Prev
            </button>
            <button
              onClick={() => goToPresentSlide(presentIdx + 1)}
              disabled={presentIdx >= map.branches.length - 1}
              style={{ ...styles.actionBtn, opacity: presentIdx >= map.branches.length - 1 ? 0.45 : 1 }}
            >
              Next <ChevronRight size={14} />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
