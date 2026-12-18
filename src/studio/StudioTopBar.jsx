import React from 'react';
import {
  ArrowLeft,
  Sparkles,
  Loader2,
  Play,
  Code2,
  GitBranch,
  Upload,
  Download,
  Radio,
  PanelLeft,
  PanelRight,
  Sun,
  Moon,
} from 'lucide-react';
import { studioStyles as styles } from './studioStyles';

export default function StudioTopBar({
  onBack,
  editingTitle,
  setEditingTitle,
  titleDraft,
  setTitleDraft,
  onUpdateDoc,
  doc,
  saveStatus,
  aiOpen,
  setAiOpen,
  wfRunning,
  wfLogs,
  nodes,
  edges,
  createWorkflowDemoPreset,
  commitGraph,
  zoomToBounds,
  handleRunWorkflow,
  splitMermaid,
  setSplitMermaid,
  setHistoryOpen,
  activeBranch,
  onOpenTemplates,
  fileInputRef,
  handleImportFile,
  setExportOpen,
  setLiveModalOpen,
  liveRoomId,
  livePeers,
  setLeftOpen,
  setRightOpen,
  theme,
  onToggleTheme,
}) {
  return (
    <>
      {/* TOP BAR */}
      <header style={styles.topBar}>
        <div style={styles.topGroup}>
          <button onClick={onBack} style={styles.topBtn} title="Back to Home">
            <ArrowLeft size={16} />
          </button>
          <div style={styles.brandBadge}>BW</div>
          {editingTitle ? (
            <input
              value={titleDraft}
              onChange={(e) => setTitleDraft(e.target.value)}
              onBlur={() => {
                setEditingTitle(false);
                if (titleDraft.trim()) onUpdateDoc((d) => ({ ...d, title: titleDraft.trim() }));
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') e.target.blur();
              }}
              style={styles.titleInput}
              autoFocus
            />
          ) : (
            <button onClick={() => setEditingTitle(true)} style={styles.titleBtn} title="Click to rename document">
              {doc.title}
            </button>
          )}
          <span
            style={{
              ...styles.savePill,
              color: saveStatus === 'error' ? '#E06C75' : '#52A87A',
              background: saveStatus === 'error' ? 'rgba(224,108,117,0.14)' : 'rgba(82,168,122,0.12)',
            }}
          >
            {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'error' ? 'Save failed' : 'Saved'}
          </span>
        </div>

        <div style={styles.topGroup}>
          <button
            onClick={() => setAiOpen((o) => !o)}
            style={{
              ...styles.topTextBtn,
              background: aiOpen ? 'rgba(110,138,230,0.18)' : 'var(--surface-2)',
              borderColor: aiOpen ? '#6E8AE6' : 'var(--border)',
              color: aiOpen ? '#6E8AE6' : 'var(--text)',
            }}
            title="AI diagram builder (BYOK)"
          >
            <Sparkles size={14} /> AI
          </button>
          <button
            onClick={() => {
              if (wfRunning) return;
              if (nodes.length === 0) {
                const demo = createWorkflowDemoPreset();
                commitGraph(demo.nodes, demo.edges);
                setTimeout(() => zoomToBounds(demo.nodes), 30);
                handleRunWorkflow(demo.nodes, demo.edges);
              } else {
                handleRunWorkflow(nodes, edges);
              }
            }}
            style={{
              ...styles.topTextBtn,
              background: wfRunning || wfLogs.length > 0 ? 'rgba(82,168,122,0.18)' : 'var(--surface-2)',
              borderColor: wfRunning || wfLogs.length > 0 ? '#52A87A' : 'var(--border)',
              color: wfRunning || wfLogs.length > 0 ? '#52A87A' : 'var(--text)',
            }}
            title="Run visual workflow flow on canvas"
          >
            {wfRunning ? <Loader2 size={14} className="spin" /> : <Play size={14} />}
            {wfRunning ? 'Running...' : 'Workflow'}
          </button>
          <button
            onClick={() => setSplitMermaid((s) => !s)}
            style={{
              ...styles.topTextBtn,
              background: splitMermaid ? 'rgba(110,138,230,0.18)' : 'var(--surface-2)',
              borderColor: splitMermaid ? '#6E8AE6' : 'var(--border)',
              color: splitMermaid ? '#6E8AE6' : 'var(--text)',
            }}
          >
            <Code2 size={14} /> Mermaid
          </button>
          <button onClick={() => setHistoryOpen(true)} style={styles.topTextBtn} title="Branches & Version History">
            <GitBranch size={14} color="#52A87A" /> {activeBranch?.name || 'main'}
          </button>
          <button onClick={onOpenTemplates} style={styles.topTextBtn} title="Open Template Gallery">
            <Sparkles size={14} /> Templates
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".mmd,.mermaid,.txt,.csv,.json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
          <button onClick={() => fileInputRef.current?.click()} style={styles.topTextBtn} title="Import Mermaid / CSV / JSON">
            <Upload size={14} /> Import
          </button>
          <button onClick={() => setExportOpen(true)} style={styles.exportBtn} title="Export PNG, SVG, PDF, JSON, Mermaid">
            <Download size={14} /> Export
          </button>
          <button
            type="button"
            onClick={() => setLiveModalOpen(true)}
            style={{
              ...styles.topTextBtn,
              background: liveRoomId ? 'rgba(82,168,122,0.18)' : 'var(--surface-2)',
              borderColor: liveRoomId ? '#52A87A' : 'var(--border)',
              color: liveRoomId ? '#52A87A' : 'var(--text)',
            }}
            title={liveRoomId ? `Live room ${liveRoomId} (${livePeers.length + 1} online)` : 'Start or join a free Live WebRTC Room'}
          >
            <Radio size={14} />
            <span>{liveRoomId ? `Live · ${livePeers.length + 1}` : 'Live'}</span>
          </button>
          <button onClick={() => setLeftOpen((o) => !o)} style={styles.topBtn} title="Toggle Left Sidebar">
            <PanelLeft size={15} />
          </button>
          <button onClick={() => setRightOpen((o) => !o)} style={styles.topBtn} title="Toggle Properties">
            <PanelRight size={15} />
          </button>
          <button onClick={onToggleTheme} style={styles.topBtn} title="Toggle Theme">
            {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
          </button>
        </div>
      </header>
    </>
  );
}
