import React from 'react';
import {
  ArrowLeft,
  Undo2,
  HelpCircle,
  Download,
  Image as ImageIcon,
  FileCode2,
  Copy,
  Sun,
  Moon,
  Settings,
  Link2,
  X,
  Search,
} from 'lucide-react';
import { mindMapStyles as styles } from './mindMapStyles';

export default function MindMapTopBar({
  map,
  isMobile,
  exploredCount,
  masteredSet,
  undoStack,
  handleUndo,
  onBack,
  onOpenQuiz,
  exportMenuOpen,
  setExportMenuOpen,
  copiedMermaid,
  exportPngDiagram,
  exportSvgDiagram,
  exportMarkdown,
  copyMermaid,
  theme,
  onToggleTheme,
  onOpenSettings,
  linkMode,
  setLinkMode,
  linkLoading,
  linkSource,
  setLinkSource,
  searchOpen,
  setSearchOpen,
  searchQuery,
  setSearchQuery,
}) {
  return (
    <>
      {/* Top Bar */}
      <header style={{ ...styles.topBar, padding: isMobile ? '10px 12px' : '12px 22px' }} className="no-print">
        <button
          onClick={onBack}
          style={{ ...styles.roundBtn, width: isMobile ? 32 : 38, height: isMobile ? 32 : 38 }}
          title="Back to Home"
        >
          <ArrowLeft size={isMobile ? 17 : 19} />
        </button>

        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={styles.titleRow}>
            <span style={{ ...styles.mapTitle, fontSize: isMobile ? 14 : 17 }}>{map.title}</span>
            <span style={{ ...styles.progressPill, fontSize: isMobile ? 11 : 12.5 }}>
              {exploredCount}/{map.branches.length} {!isMobile && 'explored'}
            </span>
            {masteredSet.size > 0 && (
              <span style={{ ...styles.masteryPill, fontSize: isMobile ? 10.5 : 12 }}>
                {masteredSet.size} mastered
              </span>
            )}
          </div>
          {!isMobile && (
            <div style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 2 }}>
              Click any branch to expand sub-nodes and notes
            </div>
          )}
        </div>

        {undoStack.length > 0 && (
          <button
            onClick={handleUndo}
            style={{ ...styles.roundBtn, width: isMobile ? 32 : 38, height: isMobile ? 32 : 38 }}
            title="Undo (Ctrl+Z)"
          >
            <Undo2 size={isMobile ? 15 : 17} />
          </button>
        )}

        <button
          onClick={onOpenQuiz}
          style={{
            ...styles.quizBtn,
            height: isMobile ? 32 : 38,
            padding: isMobile ? '0 11px' : '0 15px',
            fontSize: isMobile ? 12 : 13.5,
          }}
        >
          <HelpCircle size={isMobile ? 14 : 16} />
          <span>Quiz</span>
        </button>

        <div style={{ position: 'relative' }}>
          <button
            onClick={() => setExportMenuOpen((o) => !o)}
            style={{
              ...styles.quizBtn,
              height: isMobile ? 32 : 38,
              padding: isMobile ? '0 10px' : '0 13px',
              fontSize: isMobile ? 12 : 13.5,
            }}
            title="Export PNG, SVG, Markdown, or Mermaid"
          >
            <Download size={isMobile ? 14 : 16} />
            {!isMobile && <span>{copiedMermaid ? 'Copied!' : 'Export'}</span>}
          </button>

          {exportMenuOpen && (
            <div style={styles.exportDropdown}>
              <button onClick={exportPngDiagram} style={styles.exportItem}>
                <ImageIcon size={14} /> <span>Export PNG (2x)</span>
              </button>
              <button onClick={exportSvgDiagram} style={styles.exportItem}>
                <FileCode2 size={14} /> <span>Export SVG</span>
              </button>
              <button
                onClick={() => {
                  exportMarkdown();
                  setExportMenuOpen(false);
                }}
                style={styles.exportItem}
              >
                <Download size={14} /> <span>Export Markdown</span>
              </button>
              <button onClick={copyMermaid} style={styles.exportItem}>
                <Copy size={14} /> <span>Copy Mermaid</span>
              </button>
            </div>
          )}
        </div>

        <button
          onClick={onToggleTheme}
          style={{ ...styles.roundBtn, width: isMobile ? 32 : 38, height: isMobile ? 32 : 38 }}
          title={theme === 'dark' ? 'Switch to Light mode' : 'Switch to Dark mode'}
          aria-label="Toggle theme"
        >
          {theme === 'dark' ? <Sun size={isMobile ? 15 : 17} /> : <Moon size={isMobile ? 15 : 17} />}
        </button>

        <button
          onClick={onOpenSettings}
          style={{ ...styles.roundBtn, width: isMobile ? 32 : 38, height: isMobile ? 32 : 38 }}
          title="AI API Settings"
        >
          <Settings size={isMobile ? 15 : 17} />
        </button>
      </header>

      {/* Synthesis Mode Banner */}
      {linkMode && (
        <div style={styles.linkBanner} className="no-print">
          <Link2 size={14} color="#D49B38" />
          <span>
            {linkLoading
              ? 'Synthesizing connection...'
              : linkSource
              ? `Connect “${linkSource.label}” → click a second node`
              : 'Link Ideas: click any first node'}
          </span>
          <button
            onClick={() => {
              setLinkMode(false);
              setLinkSource(null);
            }}
            style={styles.tinyClose}
          >
            <X size={13} />
          </button>
        </div>
      )}

      {/* Search overlay */}
      {searchOpen && (
        <div style={styles.searchBar} className="no-print">
          <Search size={15} color="#9898A6" />
          <input
            autoFocus
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search nodes in this map..."
            style={styles.searchInput}
          />
          <button
            onClick={() => {
              setSearchOpen(false);
              setSearchQuery('');
            }}
            style={styles.tinyClose}
          >
            <X size={14} />
          </button>
        </div>
      )}

    </>
  );
}
