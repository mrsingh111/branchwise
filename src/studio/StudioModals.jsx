import React from 'react';
import {
  Users,
  X,
  Copy,
  Check,
  Radio,
  Sparkles,
  Loader2,
  Send,
} from 'lucide-react';
import {
  downloadTextFile,
  exportDiagramPDF,
  exportDiagramPNG,
  formatCsvClean,
  formatJsonWithBranding,
  formatMermaidWithBranding,
} from './exportEngine';
import { serializeToMermaid } from '../mermaid/mermaidEngine';
import { studioStyles as styles } from './studioStyles';

export default function StudioModals({
  liveModalOpen,
  setLiveModalOpen,
  liveRoomId,
  liveSignaling,
  liveSessionRef,
  liveLinkCopied,
  setLiveLinkCopied,
  liveName,
  setLiveName,
  livePeers,
  leaveLiveRoom,
  joinLiveRoomById,
  generateRoomId,
  liveJoinInput,
  setLiveJoinInput,
  extractRoomId,
  aiOpen,
  setAiOpen,
  aiMode,
  setAiMode,
  aiInput,
  setAiInput,
  aiLoading,
  aiError,
  aiSummary,
  aiHasKey,
  onOpenSettings,
  handleRunAI,
  exportOpen,
  setExportOpen,
  exportTransparent,
  setExportTransparent,
  exportScale,
  setExportScale,
  exportBranding,
  setExportBranding,
  saveExportBranding,
  doc,
  nodes,
  edges,
  theme,
  mermaidType,
  generateDiagramSVG,
}) {
  return (
    <>
      {/* LIVE WEBRTC ROOM MODAL */}
      {liveModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.55)',
            backdropFilter: 'blur(4px)',
            display: 'grid',
            placeItems: 'center',
            zIndex: 130,
            padding: 16,
          }}
          onClick={() => setLiveModalOpen(false)}
        >
          <div
            style={{
              width: 'min(420px, 100%)',
              background: 'var(--surface)',
              border: '1px solid var(--border-strong)',
              borderRadius: 12,
              padding: 20,
              boxShadow: '0 16px 40px var(--shadow)',
              display: 'flex',
              flexDirection: 'column',
              gap: 14,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 15 }}>
                <Users size={16} color="#52A87A" />
                Live Collaboration Room (Free P2P)
              </span>
              <button onClick={() => setLiveModalOpen(false)} style={styles.miniBtn} aria-label="Close Live modal">
                <X size={15} />
              </button>
            </div>

            {liveRoomId ? (
              <>
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: 'var(--surface-2)',
                    border: '1px solid var(--border)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                  }}
                >
                  <div>
                    <div className="mono" style={{ fontSize: 10, color: 'var(--muted)' }}>ROOM CODE</div>
                    <div className="mono" style={{ fontSize: 15, fontWeight: 700, color: '#52A87A' }}>{liveRoomId}</div>
                    <div
                      className="mono"
                      style={{
                        fontSize: 10.5,
                        marginTop: 2,
                        color:
                          liveSignaling === 'connected'
                            ? '#52A87A'
                            : liveSignaling === 'unreachable'
                            ? '#E06C75'
                            : '#D49B38',
                      }}
                    >
                      {liveSignaling === 'connected'
                        ? `P2P relay connected · ${liveSessionRef.current?.hasTurn ? 'TURN + STUN' : 'Direct STUN'}`
                        : liveSignaling === 'unreachable'
                        ? 'Relay unreachable (same-browser sync active)'
                        : 'Connecting to relays…'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const shareUrl = `${window.location.origin}${window.location.pathname}?room=${liveRoomId}`;
                      navigator.clipboard?.writeText(shareUrl).catch(() => {});
                      setLiveLinkCopied(true);
                      setTimeout(() => setLiveLinkCopied(false), 1800);
                    }}
                    style={{ ...styles.exportBtn, padding: '7px 12px' }}
                  >
                    {liveLinkCopied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{liveLinkCopied ? 'Copied Link!' : 'Copy Invite Link'}</span>
                  </button>
                </div>

                <div>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 6 }}>
                    YOUR DISPLAY NAME
                  </div>
                  <input
                    value={liveName}
                    onChange={(e) => {
                      setLiveName(e.target.value);
                      liveSessionRef.current?.setSelfName(e.target.value);
                    }}
                    style={styles.propInput}
                    placeholder="Your name..."
                  />
                </div>

                <div>
                  <div className="mono" style={{ fontSize: 10, color: 'var(--muted)', marginBottom: 6 }}>
                    ONLINE IN ROOM ({livePeers.length + 1})
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        padding: '4px 10px',
                        borderRadius: 999,
                        background: 'var(--surface-2)',
                        border: '1px solid var(--border)',
                        fontSize: 12,
                      }}
                    >
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          background: liveSessionRef.current?.selfColor || '#52A87A',
                        }}
                      />
                      {liveName || 'You'} (you)
                    </span>
                    {livePeers.map((peer) => (
                      <span
                        key={peer.id}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                          padding: '4px 10px',
                          borderRadius: 999,
                          background: 'var(--surface-2)',
                          border: '1px solid var(--border)',
                          fontSize: 12,
                        }}
                      >
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: peer.color || '#6E8AE6',
                          }}
                        />
                        {peer.name}
                      </span>
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    leaveLiveRoom();
                    setLiveModalOpen(false);
                  }}
                  style={{
                    ...styles.topTextBtn,
                    justifyContent: 'center',
                    borderColor: 'rgba(224,108,117,0.45)',
                    color: '#E06C75',
                  }}
                >
                  Leave Room
                </button>
              </>
            ) : (
              <>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--text-soft)', lineHeight: 1.5 }}>
                  Collaborate in real time with <strong>$0 backend</strong> using WebRTC + Yjs. Share a room link so teammates can edit nodes, connectors, and see live cursors together.
                </p>
                <button
                  type="button"
                  onClick={() => joinLiveRoomById(generateRoomId())}
                  style={{ ...styles.exportBtn, justifyContent: 'center', padding: '10px 14px' }}
                >
                  <Radio size={14} />
                  <span>Start New Live Room</span>
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input
                    value={liveJoinInput}
                    onChange={(e) => setLiveJoinInput(e.target.value)}
                    placeholder="Paste room code or ?room= link..."
                    style={{ ...styles.propInput, flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (extractRoomId(liveJoinInput)) {
                        joinLiveRoomById(liveJoinInput);
                        setLiveJoinInput('');
                      }
                    }}
                    style={styles.topTextBtn}
                  >
                    Join
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* AI ASSISTANT PANEL */}
      {aiOpen && (
        <div style={styles.aiPanel}>
          <div style={styles.aiHeader}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontWeight: 600, fontSize: 13 }}>
              <Sparkles size={14} color="#6E8AE6" />
              {aiMode === 'build' ? 'AI Diagram Builder' : 'AI Diagram Editor'}
            </span>
            <button onClick={() => setAiOpen(false)} style={styles.miniBtn} aria-label="Close AI panel">
              <X size={14} />
            </button>
          </div>

          <div style={styles.aiModeRow}>
            <button
              type="button"
              onClick={() => setAiMode('build')}
              style={{ ...styles.aiModeBtn, ...(aiMode === 'build' ? styles.aiModeBtnActive : {}) }}
            >
              Build
            </button>
            <button
              type="button"
              onClick={() => setAiMode('edit')}
              style={{ ...styles.aiModeBtn, ...(aiMode === 'edit' ? styles.aiModeBtnActive : {}) }}
            >
              Modify
            </button>
          </div>

          <textarea
            value={aiInput}
            onChange={(e) => setAiInput(e.target.value)}
            onKeyDown={(e) => {
              if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') handleRunAI();
            }}
            rows={3}
            placeholder={
              aiMode === 'build'
                ? 'e.g. "CI/CD pipeline with staging gate and rollback"'
                : 'e.g. "Add a Redis cache between the API and the database"'
            }
            style={styles.aiTextarea}
          />

          <button
            onClick={handleRunAI}
            disabled={aiLoading || !aiInput.trim()}
            style={{ ...styles.aiRunBtn, opacity: aiLoading || !aiInput.trim() ? 0.55 : 1 }}
          >
            {aiLoading ? <Loader2 size={14} className="spin" /> : <Send size={14} />}
            {aiLoading ? 'Thinking...' : aiMode === 'build' ? 'Generate diagram' : 'Apply AI edit'}
          </button>

          {!aiHasKey && (
            <div style={styles.aiHint}>
              Demo mode — no API key set.{' '}
              <button type="button" onClick={onOpenSettings} style={styles.aiLinkBtn}>
                Connect a key
              </button>{' '}
              to get real diagrams from your model.
            </div>
          )}
          {aiError && <div style={styles.aiError}>{aiError}</div>}
          {!aiError && aiSummary && <div style={styles.aiSummary}>{aiSummary}</div>}
          <div style={styles.aiFootnote}>
            {aiMode === 'build'
              ? 'Replaces this branch’s canvas — Ctrl+Z undoes it.'
              : 'Adds or updates nodes; existing layout is kept.'}
          </div>
        </div>
      )}

      {/* EXPORT MODAL */}
      {exportOpen && (
        <div style={styles.modalBackdrop} onClick={() => setExportOpen(false)}>
          <div style={styles.exportModal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>Export Diagram</h3>
              <button onClick={() => setExportOpen(false)} style={styles.miniBtn}>
                <X size={15} />
              </button>
            </div>
            <label style={styles.checkRow}>
              <input type="checkbox" checked={exportTransparent} onChange={(e) => setExportTransparent(e.target.checked)} />
              <span>Transparent background (PNG / SVG)</span>
            </label>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '10px 0 12px', fontSize: 13 }}>
              <span>PNG Scale:</span>
              {[1, 2, 3].map((s) => (
                <button
                  key={s}
                  onClick={() => setExportScale(s)}
                  style={{
                    ...styles.miniTextBtn,
                    background: exportScale === s ? 'var(--accent)' : 'var(--surface-2)',
                    color: exportScale === s ? 'var(--accent-inv)' : 'var(--text)',
                  }}
                >
                  {s}x
                </button>
              ))}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, margin: '0 0 12px', fontSize: 13 }}>
              <span>Branding:</span>
              {[
                { id: 'standard', label: 'Standard' },
                { id: 'minimal', label: 'Minimal' },
                { id: 'none', label: 'None' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  onClick={() => setExportBranding(saveExportBranding(opt.id))}
                  style={{
                    ...styles.miniTextBtn,
                    background: exportBranding === opt.id ? 'var(--accent)' : 'var(--surface-2)',
                    color: exportBranding === opt.id ? 'var(--accent-inv)' : 'var(--text)',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <div style={{ marginBottom: 14, borderRadius: 8, overflow: 'hidden', border: '1px solid var(--border)', background: 'var(--bg)' }}>
              <img
                alt="Export preview with branding footer"
                src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(
                  generateDiagramSVG(nodes, edges, {
                    theme,
                    transparent: exportTransparent,
                    branding: exportBranding,
                    title: doc.title,
                  })
                )}`}
                style={{ width: '100%', maxHeight: 170, objectFit: 'contain', display: 'block' }}
              />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              <button
                style={styles.exportActionBtn}
                onClick={async () => {
                  await exportDiagramPNG(nodes, edges, {
                    scale: exportScale,
                    transparent: exportTransparent,
                    theme,
                    branding: exportBranding,
                    filename: `${doc.title.replace(/\s+/g, '-').toLowerCase()}.png`,
                  });
                  setExportOpen(false);
                }}
              >
                Export PNG
              </button>
              <button
                style={styles.exportActionBtn}
                onClick={() => {
                  const svg = generateDiagramSVG(nodes, edges, {
                    theme,
                    transparent: exportTransparent,
                    branding: exportBranding,
                    title: doc.title,
                  });
                  downloadTextFile(`${doc.title.replace(/\s+/g, '-').toLowerCase()}.svg`, svg, 'image/svg+xml');
                  setExportOpen(false);
                }}
              >
                Export SVG (Vector)
              </button>
              <button
                style={styles.exportActionBtn}
                onClick={() => {
                  exportDiagramPDF(nodes, edges, { theme: 'light', branding: exportBranding, title: doc.title });
                  setExportOpen(false);
                }}
              >
                Export PDF (Print)
              </button>
              <button
                style={styles.exportActionBtn}
                onClick={() => {
                  const brandedJson = formatJsonWithBranding(doc, exportBranding);
                  downloadTextFile(`${doc.title.replace(/\s+/g, '-').toLowerCase()}.json`, JSON.stringify(brandedJson, null, 2), 'application/json');
                  setExportOpen(false);
                }}
              >
                Export JSON
              </button>
              <button
                style={styles.exportActionBtn}
                onClick={() => {
                  const rawMmd = serializeToMermaid(nodes, edges, mermaidType, 'TD');
                  const mmd = formatMermaidWithBranding(rawMmd, exportBranding);
                  downloadTextFile(`${doc.title.replace(/\s+/g, '-').toLowerCase()}.mmd`, mmd, 'text/plain');
                  setExportOpen(false);
                }}
              >
                Export Mermaid (.mmd)
              </button>
              <button
                style={styles.exportActionBtn}
                onClick={() => {
                  const csv = formatCsvClean(nodes, edges);
                  downloadTextFile(`${doc.title.replace(/\s+/g, '-').toLowerCase()}.csv`, csv, 'text/csv');
                  setExportOpen(false);
                }}
              >
                Export CSV (Raw)
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
