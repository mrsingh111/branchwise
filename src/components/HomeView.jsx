import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  MessageSquare,
  Settings,
  Trash2,
  Check,
  ChevronDown,
  HelpCircle,
  Heart,
  X,
  FileText,
  LayoutTemplate,
  Plus,
  Download,
  Upload,
  Play,
  Palette,
  Search,
  Sparkles,
  FolderOpen,
  GitBranch,
  Network,
  Clock,
  Star,
} from 'lucide-react';
import { BRANCH_COLORS, TRENDING_TOPICS } from '../data/presets';
import { THEMES } from '../data/themes';
import { APP_VERSION } from '../version';
import { BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES } from '../templates/templates';
import { createWorkflowDemoPreset } from '../workflow/workflowEngine';

function MiniLatticePreview({ branches, doc, width = 220, height = 112 }) {
  if (doc?.docType === 'diagram') {
    const active = doc.branches?.find((b) => b.id === doc.activeBranchId) || doc.branches?.[0];
    const nodes = active?.nodes || [];
    const edges = active?.edges || [];
    const minX = nodes.length ? Math.min(...nodes.map((n) => n.x)) - 24 : 0;
    const minY = nodes.length ? Math.min(...nodes.map((n) => n.y)) - 24 : 0;
    const maxX = nodes.length ? Math.max(...nodes.map((n) => n.x + (n.w || 120))) + 24 : 240;
    const maxY = nodes.length ? Math.max(...nodes.map((n) => n.y + (n.h || 60))) + 24 : 140;
    const nodeMap = new Map(nodes.map((n) => [n.id, n]));
    return (
      <svg
        width="100%"
        height={height}
        viewBox={`${minX} ${minY} ${Math.max(140, maxX - minX)} ${Math.max(90, maxY - minY)}`}
        preserveAspectRatio="xMidYMid meet"
        style={{ display: 'block' }}
      >
        {edges.map((e, i) => {
          const s = nodeMap.get(e.source);
          const t = nodeMap.get(e.target);
          if (!s || !t) return null;
          return (
            <line
              key={e.id || i}
              x1={s.x + (s.w || 120) / 2}
              y1={s.y + (s.h || 60) / 2}
              x2={t.x + (t.w || 120) / 2}
              y2={t.y + (t.h || 60) / 2}
              stroke="var(--muted)"
              strokeWidth="4"
              strokeOpacity="0.55"
            />
          );
        })}
        {nodes.map((n, i) => (
          <rect
            key={n.id || i}
            x={n.x}
            y={n.y}
            width={n.w || 120}
            height={n.h || 60}
            rx="10"
            fill="var(--surface)"
            stroke={n.stroke || '#6E8AE6'}
            strokeWidth="5"
          />
        ))}
      </svg>
    );
  }

  const cx = width / 2;
  const cy = height / 2;
  const r = Math.min(width, height) * 0.34;
  const count = Math.max(1, branches.length);

  return (
    <svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`} style={{ display: 'block' }}>
      {branches.map((b, i) => {
        const angle = -Math.PI / 2 + (i * 2 * Math.PI) / count;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        const color = BRANCH_COLORS[(b.colorIdx ?? i) % BRANCH_COLORS.length].accent;
        return (
          <g key={b.id || i}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke={color} strokeWidth="1.6" strokeOpacity="0.65" />
            <circle cx={x} cy={y} r="5.5" fill={color} />
          </g>
        );
      })}
      <circle cx={cx} cy={cy} r="9" fill="var(--surface)" stroke="var(--border-strong)" strokeWidth="1.8" />
    </svg>
  );
}

export default function HomeView({
  maps,
  settings,
  theme,
  onSetTheme,
  onCreateMap,
  onCreateDiagram,
  onCreateStudioFromTopic,
  onOpenTemplates,
  onExportBackup,
  onImportBackup,
  onOpenMap,
  onDeleteMap,
  onOpenQuiz,
  onOpenChat,
  onOpenSettings,
}) {
  const [input, setInput] = useState('');
  const [buildTarget, setBuildTarget] = useState('studio'); // 'mindmap' | 'studio' | 'napkin'
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sourceText, setSourceText] = useState('');
  const [supportOpen, setSupportOpen] = useState(false);
  const [themeMenuOpen, setThemeMenuOpen] = useState(false);
  const [navFilter, setNavFilter] = useState('all'); // 'all' | 'diagram' | 'mindmap'
  const [fileSearch, setFileSearch] = useState('');
  const [sortBy, setSortBy] = useState('recent'); // 'recent' | 'alpha'
  const [showAllFiles, setShowAllFiles] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [cmdQuery, setCmdQuery] = useState('');
  const [cmdIndex, setCmdIndex] = useState(0);

  const themeMenuRef = useRef(null);
  const backupInputRef = useRef(null);
  const cmdInputRef = useRef(null);

  const [isMobile, setIsMobile] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 820 : false));

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 820);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!themeMenuOpen) return undefined;
    const onPointerDown = (e) => {
      if (themeMenuRef.current && !themeMenuRef.current.contains(e.target)) {
        setThemeMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setThemeMenuOpen(false);
    };
    window.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [themeMenuOpen]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((o) => !o);
        setCmdQuery('');
      } else if (e.key === 'Escape' && cmdOpen) {
        setCmdOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cmdOpen]);

  useEffect(() => {
    if (cmdOpen) {
      setTimeout(() => cmdInputRef.current?.focus(), 20);
    }
  }, [cmdOpen]);

  const currentTheme = THEMES.find((t) => t.id === theme) || THEMES[0];

  const isLive = Boolean(
    settings.apiKey?.trim() ||
      settings.baseUrl?.includes('localhost') ||
      settings.baseUrl?.includes('127.0.0.1')
  );

  const studioCount = maps.filter((m) => m.docType === 'diagram').length;
  const mindMapCount = maps.filter((m) => m.docType !== 'diagram').length;

  const filteredFiles = maps
    .filter((m) => {
      const isDiagram = m.docType === 'diagram';
      if (navFilter === 'diagram' && !isDiagram) return false;
      if (navFilter === 'mindmap' && isDiagram) return false;
      if (fileSearch.trim()) {
        return (m.title || '').toLowerCase().includes(fileSearch.trim().toLowerCase());
      }
      return true;
    })
    .sort((a, b) => (sortBy === 'alpha' ? (a.title || '').localeCompare(b.title || '') : 0));

  const visibleFiles = showAllFiles || fileSearch.trim() ? filteredFiles : filteredFiles.slice(0, 8);

  const cmdActions = [
    {
      id: 'act-new-studio',
      group: 'ACTIONS',
      label: 'New Blank Diagram Studio',
      hint: 'Create editable canvas',
      action: () => onCreateDiagram && onCreateDiagram('Untitled Diagram'),
    },
    {
      id: 'act-templates',
      group: 'ACTIONS',
      label: `Browse Templates (${TEMPLATE_CATEGORIES.filter((c) => c !== 'All').length} Categories)`,
      hint: 'Flowcharts, Architecture, UML',
      action: () => onOpenTemplates && onOpenTemplates(),
    },
    {
      id: 'act-workflow',
      group: 'ACTIONS',
      label: 'Launch Interactive Workflow Demo',
      hint: 'Visual node runner',
      action: () => {
        if (!onCreateDiagram) return;
        const demo = createWorkflowDemoPreset();
        onCreateDiagram(demo.title, { nodes: demo.nodes, edges: demo.edges });
      },
    },
    ...(onSetTheme
      ? THEMES.map((t) => ({
          id: `theme-${t.id}`,
          group: 'THEMES',
          label: `Theme: ${t.label}`,
          hint: t.description,
          action: () => onSetTheme(t.id),
        }))
      : []),
  ].filter((a) => !cmdQuery.trim() || a.label.toLowerCase().includes(cmdQuery.trim().toLowerCase()));

  const cmdDocs = maps
    .filter((m) => !cmdQuery.trim() || (m.title || '').toLowerCase().includes(cmdQuery.trim().toLowerCase()))
    .slice(0, 8)
    .map((m) => ({
      id: `doc-${m.id}`,
      group: 'DOCUMENTS',
      label: m.title,
      hint: m.docType === 'diagram' ? 'STUDIO' : 'MIND MAP',
      isDiagram: m.docType === 'diagram',
      action: () => onOpenMap(m),
    }));

  const cmdItems = [...cmdActions, ...cmdDocs];

  const handleBuildMap = (e) => {
    e.preventDefault();
    const topic = input.trim();
    const src = sourceText.trim();
    if (!topic && !src) return;
    setInput('');
    setSourceText('');
    setSourceOpen(false);
    if (buildTarget === 'studio' && onCreateStudioFromTopic) {
      onCreateStudioFromTopic(topic || 'AI Diagram', src);
    } else {
      onCreateMap(topic || 'Source Notes', src);
    }
  };

  return (
    <div className="home-canvas animate-fade-in" style={styles.shell}>
      {/* LEFT WORKSPACE SIDEBAR RAIL (Desktop) */}
      {!isMobile && (
        <aside style={styles.sidebar}>
          <div style={styles.sidebarTop}>
            <div style={styles.brand}>
              <svg width={24} height={24} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M6.5 19V7.5C6.5 6.2 7.5 5.5 9 5.5" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M6.5 13C6.5 10.8 10 10.8 14 10.8" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M6.5 17C9.5 17 12.5 17 15.5 17" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
                <circle cx="11" cy="5.5" r="2.3" fill="#D49B38" />
                <circle cx="16" cy="10.8" r="2.3" fill="#4D88E5" />
                <circle cx="17.5" cy="17" r="2.3" fill="#52A87A" />
              </svg>
              <span style={styles.wordmark}>Branchwise</span>
              <span
                className="mono"
                style={{
                  fontSize: 10,
                  fontWeight: 600,
                  color: 'var(--text-soft)',
                  background: 'var(--surface)',
                  border: '1px solid var(--border)',
                  borderRadius: 999,
                  padding: '2px 7px',
                  marginLeft: 'auto',
                  whiteSpace: 'nowrap',
                }}
                title={`Branchwise v${APP_VERSION}`}
              >
                v{APP_VERSION}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onCreateDiagram && onCreateDiagram('Untitled Diagram')}
              className="ml-btn"
              style={styles.newPrimaryBtn}
            >
              <Plus size={15} />
              <span>New Diagram</span>
            </button>
          </div>

          <nav style={styles.navSection} aria-label="Workspace navigation">
            <div className="mono" style={styles.navLabel}>WORKSPACE</div>
            {[
              { id: 'all', label: 'All Files', count: maps.length, icon: FolderOpen },
              { id: 'diagram', label: 'Studio Diagrams', count: studioCount, icon: GitBranch },
              { id: 'mindmap', label: 'Mind Maps', count: mindMapCount, icon: Network },
            ].map((item) => {
              const Icon = item.icon;
              const active = navFilter === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setNavFilter(item.id)}
                  className="ml-row"
                  style={{
                    ...styles.navItem,
                    ...(active ? styles.navItemActive : {}),
                  }}
                >
                  <Icon size={14} color={active ? 'var(--accent)' : 'var(--muted)'} />
                  <span style={{ flex: 1, textAlign: 'left' }}>{item.label}</span>
                  <span className="mono" style={styles.navCount}>{item.count}</span>
                </button>
              );
            })}

            <div className="mono" style={{ ...styles.navLabel, marginTop: 14 }}>DISCOVER</div>
            <button
              type="button"
              onClick={() => onOpenTemplates && onOpenTemplates()}
              className="ml-row"
              style={styles.navItem}
            >
              <LayoutTemplate size={14} color="#52A87A" />
              <span style={{ flex: 1, textAlign: 'left' }}>Templates</span>
              <span className="mono" style={styles.navCount}>{BUILTIN_TEMPLATES.length}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (!onCreateDiagram) return;
                const demo = createWorkflowDemoPreset();
                onCreateDiagram(demo.title, { nodes: demo.nodes, edges: demo.edges });
              }}
              className="ml-row"
              style={styles.navItem}
            >
              <Play size={14} color="#D49B38" />
              <span style={{ flex: 1, textAlign: 'left' }}>Workflow Demo</span>
            </button>
          </nav>

          <div style={styles.sidebarFooter}>
            <div style={{ display: 'flex', gap: 6 }}>
              <button
                type="button"
                onClick={() => onExportBackup && onExportBackup()}
                className="ml-btn"
                style={styles.sidebarUtilBtn}
                title="Download JSON backup"
              >
                <Download size={12} />
                <span>Backup</span>
              </button>
              <button
                type="button"
                onClick={() => backupInputRef.current?.click()}
                className="ml-btn"
                style={styles.sidebarUtilBtn}
                title="Restore from JSON backup"
              >
                <Upload size={12} />
                <span>Restore</span>
              </button>
            </div>
            <div style={styles.sidebarCredit}>
              Made by <strong style={{ color: 'var(--text)' }}>Sewak Singh</strong>
            </div>
            <a
              href="https://buymeacoffee.com/sewak_singh"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-btn"
              style={styles.sidebarBmcLink}
              title="Support Sewak Singh on Buy Me a Coffee"
            >
              <Heart size={12} color="#E06C52" />
              <span>Buy Me a Coffee</span>
              <ArrowUpRight size={11} color="var(--muted)" />
            </a>
            <a
              href="https://produk.co/en/branchwise?ref=badge"
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'flex', justifyContent: 'center', marginTop: 2 }}
              title="Branchwise on Produk.co"
            >
              <img
                src={`https://produk.co/en/badge/branchwise.svg?theme=${theme === 'light' ? 'light' : 'dark'}`}
                alt="Branchwise on Produk.co"
                width="196"
                height="48"
                style={{ display: 'block', maxWidth: '100%', height: 'auto', borderRadius: 8 }}
              />
            </a>
          </div>
        </aside>
      )}

      {/* RIGHT MAIN WORKSPACE */}
      <div style={styles.workspace}>
        {/* TOP HEADER BAR */}
        <header style={styles.header}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
            {isMobile && (
              <div style={styles.brand}>
                <svg width={22} height={22} viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M6.5 19V7.5C6.5 6.2 7.5 5.5 9 5.5" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M6.5 13C6.5 10.8 10 10.8 14 10.8" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
                  <path d="M6.5 17C9.5 17 12.5 17 15.5 17" stroke="var(--muted)" strokeWidth="1.8" strokeLinecap="round" />
                  <circle cx="11" cy="5.5" r="2.3" fill="#D49B38" />
                  <circle cx="16" cy="10.8" r="2.3" fill="#4D88E5" />
                  <circle cx="17.5" cy="17" r="2.3" fill="#52A87A" />
                </svg>
                <span style={{ ...styles.wordmark, fontSize: 15 }}>Branchwise</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setCmdOpen(true);
                setCmdQuery('');
              }}
              className="ml-btn"
              style={isMobile ? styles.cmdTriggerBtnMobile : styles.cmdTriggerBtn}
              title="Quick Command Palette (Ctrl+K)"
              aria-label="Search files, templates, or actions"
            >
              <Search size={13} color="var(--muted)" />
              {!isMobile && (
                <>
                  <span style={{ fontSize: 12.5, color: 'var(--muted)', flex: 1, textAlign: 'left', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    Search files, templates, or actions...
                  </span>
                  <span className="mono" style={styles.kbd}>Ctrl+K</span>
                </>
              )}
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            {onSetTheme && (
              <div ref={themeMenuRef} style={styles.themePickerWrap}>
                <button
                  type="button"
                  onClick={() => setThemeMenuOpen((o) => !o)}
                  className="ml-btn"
                  style={{
                    ...styles.themeTrigger,
                    borderColor: themeMenuOpen ? 'var(--border-strong)' : 'var(--border)',
                  }}
                  aria-label="Choose theme"
                  aria-expanded={themeMenuOpen}
                  title="Choose workspace theme"
                >
                  <span
                    style={{
                      ...styles.themeSwatchDot,
                      background: `linear-gradient(135deg, ${currentTheme.swatch} 50%, ${currentTheme.accentSwatch || currentTheme.swatch} 50%)`,
                    }}
                  />
                  <Palette size={13} color="var(--muted)" />
                  {!isMobile && <span style={{ fontSize: 12.5, fontWeight: 500 }}>{currentTheme.label}</span>}
                  <ChevronDown
                    size={13}
                    color="var(--muted)"
                    style={{
                      transform: themeMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                      transition: 'transform 0.15s ease',
                    }}
                  />
                </button>
                {themeMenuOpen && (
                  <div style={styles.themeDropdown} role="listbox" aria-label="Theme options">
                    <div className="mono" style={styles.themeDropdownHeader}>
                      WORKSPACE THEME
                    </div>
                    {THEMES.map((t) => {
                      const active = t.id === theme;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => {
                            onSetTheme(t.id);
                            setThemeMenuOpen(false);
                          }}
                          className="ml-row"
                          style={{
                            ...styles.themeOption,
                            ...(active ? styles.themeOptionActive : {}),
                          }}
                        >
                          <span
                            style={{
                              ...styles.themeSwatchDotLg,
                              background: `linear-gradient(135deg, ${t.swatch} 50%, ${t.accentSwatch || t.swatch} 50%)`,
                            }}
                          />
                          <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                            <span style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text)' }}>
                              {t.label}
                            </span>
                            <span style={{ display: 'block', fontSize: 11, color: 'var(--muted)' }}>
                              {t.description}
                            </span>
                          </span>
                          {active && <Check size={14} color="var(--accent)" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <a
              href="https://github.com/mrsingh111/branchwise"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-btn"
              style={{ ...styles.topSupportBtn, textDecoration: 'none' }}
              title="Star Branchwise on GitHub"
            >
              <Star size={13} color="#D49B38" />
              {!isMobile && <span>Star</span>}
            </a>

            <button
              onClick={onOpenSettings}
              className="ml-btn"
              style={styles.apiStatusBtn}
            >
              <span
                style={{
                  width: 7,
                  height: 7,
                  borderRadius: 999,
                  background: isLive ? '#52A87A' : settings.useDemoIfNoKey ? '#D49B38' : '#E06C52',
                }}
              />
              <span className="mono" style={{ fontSize: 12, fontWeight: 500 }}>
                {isLive
                  ? settings.model || 'Live AI'
                  : settings.useDemoIfNoKey
                  ? isMobile ? 'Demo' : 'Demo Mode'
                  : 'API Key'}
              </span>
              <Settings size={13} color="var(--muted)" />
            </button>
          </div>
        </header>

        {/* MAIN SCROLL AREA */}
        <main style={styles.main}>
          {/* EDITORIAL COMMAND STUDIO */}
          <section style={styles.heroCard}>
            <div style={styles.heroHeaderRow}>
              <div>
                <h1 style={styles.heading}>
                  <span style={{ color: 'var(--text)' }}>Sketch any system.</span>{' '}
                  <span style={{ color: 'var(--muted)' }}>Ship the diagram.</span>
                </h1>
                <p style={styles.heroSub}>
                  Flowcharts, architecture diagrams, and 3-level mind maps — local-first, offline, and free.
                </p>
              </div>

              <div style={styles.modeSwitch} role="group" aria-label="Workspace mode">
                <button
                  type="button"
                  onClick={() => {
                    setBuildTarget('studio');
                    setSourceOpen(false);
                  }}
                  style={{
                    ...styles.modeSwitchBtn,
                    ...(buildTarget === 'studio' ? styles.modeSwitchBtnActive : {}),
                  }}
                >
                  Studio Diagram
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBuildTarget('mindmap');
                    setSourceOpen(false);
                  }}
                  style={{
                    ...styles.modeSwitchBtn,
                    ...(buildTarget === 'mindmap' ? styles.modeSwitchBtnActive : {}),
                  }}
                >
                  Mind Map
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setBuildTarget('napkin');
                    setSourceOpen(true);
                  }}
                  style={{
                    ...styles.modeSwitchBtn,
                    ...(buildTarget === 'napkin' ? styles.modeSwitchBtnActive : {}),
                  }}
                >
                  Text → Visual
                </button>
              </div>
            </div>

            <form onSubmit={handleBuildMap} className="ml-input-box" style={styles.promptBox}>
              <div style={styles.promptRow}>
                <Sparkles size={16} color="var(--accent)" style={{ marginLeft: 8, flexShrink: 0 }} />
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    sourceOpen
                      ? 'Optional title for your pasted notes or code...'
                      : buildTarget === 'studio'
                      ? 'Describe a flowchart, architecture, or workflow to generate...'
                      : 'Enter any topic or question to map into a 3-level tree...'
                  }
                  style={styles.promptInput}
                />
                <div style={styles.promptActions}>
                  <button
                    type="button"
                    onClick={() => setSourceOpen((s) => !s)}
                    className="ml-btn"
                    style={{
                      ...styles.ghostBtn,
                      borderColor: sourceOpen ? 'var(--accent)' : 'var(--border)',
                      color: sourceOpen ? 'var(--text)' : 'var(--text-soft)',
                    }}
                    title="Paste article, notes, or code"
                  >
                    <FileText size={13} />
                    {!isMobile && <span>Paste Source</span>}
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenChat(input.trim())}
                    className="ml-btn"
                    style={styles.ghostBtn}
                  >
                    <MessageSquare size={13} />
                    {!isMobile && <span>Chat</span>}
                  </button>
                  <button type="submit" className="ml-btn" style={styles.buildBtn}>
                    <span>
                      {buildTarget === 'studio'
                        ? 'Generate Studio'
                        : buildTarget === 'napkin'
                        ? 'Visualize Text'
                        : 'Generate Map'}
                    </span>
                    <ArrowRight size={14} />
                  </button>
                </div>
              </div>

              {sourceOpen && (
                <textarea
                  rows={3}
                  value={sourceText}
                  onChange={(e) => setSourceText(e.target.value)}
                  placeholder="Paste raw lecture notes, documentation, or code here..."
                  style={styles.sourceTextarea}
                />
              )}
            </form>

            {/* 3-COLUMN HAIRLINE STARTER BAND */}
            <div style={styles.starterGrid}>
              <button
                type="button"
                onClick={() => onCreateDiagram && onCreateDiagram('Untitled Diagram')}
                className="ml-row"
                style={styles.starterCell}
              >
                <div style={styles.starterCellTop}>
                  <span className="mono" style={styles.starterNum}>01</span>
                  <span style={{ ...styles.starterIconBox, borderColor: 'rgba(110,138,230,0.4)' }}>
                    <Plus size={14} color="#6E8AE6" />
                  </span>
                </div>
                <div style={styles.starterCellTitle}>Blank Canvas</div>
                <div style={styles.starterCellDesc}>Start a fresh Studio diagram with shapes, connectors & live P2P rooms.</div>
              </button>
              <button
                type="button"
                onClick={() => onOpenTemplates && onOpenTemplates()}
                className="ml-row"
                style={styles.starterCell}
              >
                <div style={styles.starterCellTop}>
                  <span className="mono" style={styles.starterNum}>02</span>
                  <span style={{ ...styles.starterIconBox, borderColor: 'rgba(82,168,122,0.4)' }}>
                    <LayoutTemplate size={14} color="#52A87A" />
                  </span>
                </div>
                <div style={styles.starterCellTitle}>{BUILTIN_TEMPLATES.length} Templates</div>
                <div style={styles.starterCellDesc}>Architecture, flowcharts, UML, ER & cloud blueprints ready to edit.</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!onCreateDiagram) return;
                  const demo = createWorkflowDemoPreset();
                  onCreateDiagram(demo.title, { nodes: demo.nodes, edges: demo.edges });
                }}
                className="ml-row"
                style={styles.starterCell}
              >
                <div style={styles.starterCellTop}>
                  <span className="mono" style={styles.starterNum}>03</span>
                  <span style={{ ...styles.starterIconBox, borderColor: 'rgba(212,155,56,0.4)' }}>
                    <Play size={14} color="#D49B38" />
                  </span>
                </div>
                <div style={styles.starterCellTitle}>Workflow Demo</div>
                <div style={styles.starterCellDesc}>Launch an interactive automation flow and run it step by step.</div>
              </button>
            </div>

            {/* QUICK TOPICS */}
            <div style={styles.starterStrip}>
              <span className="mono" style={{ fontSize: 10.5, color: 'var(--muted)', letterSpacing: 0.6 }}>TRY:</span>
              {TRENDING_TOPICS.slice(0, 3).map((t, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    buildTarget === 'studio' && onCreateStudioFromTopic
                      ? onCreateStudioFromTopic(t.title)
                      : onCreateMap(t.title)
                  }
                  className="ml-row"
                  style={styles.topicChipBtn}
                  title={`Generate: ${t.title}`}
                >
                  <span>{t.title}</span>
                  <ArrowUpRight size={11} color="var(--muted)" />
                </button>
              ))}
            </div>
          </section>

          {/* VISUAL WORKSPACE FILES GRID */}
          <section>
            <div style={styles.sectionHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span className="mono" style={styles.sectionLabel}>
                  {navFilter === 'diagram'
                    ? 'STUDIO DIAGRAMS'
                    : navFilter === 'mindmap'
                    ? 'MIND MAPS'
                    : 'RECENT FILES'}
                </span>
                <span className="mono" style={styles.countPill}>{filteredFiles.length}</span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {isMobile && (
                  <div style={{ display: 'flex', gap: 4 }}>
                    {['all', 'diagram', 'mindmap'].map((id) => (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setNavFilter(id)}
                        style={{
                          ...styles.mobileTab,
                          ...(navFilter === id ? styles.mobileTabActive : {}),
                        }}
                      >
                        {id === 'all' ? 'All' : id === 'diagram' ? 'Studio' : 'Maps'}
                      </button>
                    ))}
                  </div>
                )}
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  aria-label="Sort files"
                  style={styles.sortSelect}
                >
                  <option value="recent">Recent</option>
                  <option value="alpha">A–Z</option>
                </select>
                <input
                  type="text"
                  value={fileSearch}
                  onChange={(e) => setFileSearch(e.target.value)}
                  placeholder="Filter files..."
                  aria-label="Filter workspace files"
                  style={styles.archiveFilterInput}
                />
              </div>
            </div>

            {visibleFiles.length === 0 ? (
              <div style={styles.emptyCard}>
                <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--text)' }}>No matching files</div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  Create a new diagram or adjust your filter.
                </div>
              </div>
            ) : (
              <div style={styles.cardsGrid}>
                {visibleFiles.map((m, idx) => {
                  const isDiagram = m.docType === 'diagram';
                  const activeBr = m.branches?.find((b) => b.id === m.activeBranchId) || m.branches?.[0];
                  const nodeCount = isDiagram ? (activeBr?.nodes || []).length : m.branches.length;
                  const explored = (m.exploredBranchIds || []).length;
                  const isLatest = idx === 0 && !fileSearch.trim() && navFilter === 'all';

                  return (
                    <div
                      key={m.id}
                      onClick={() => onOpenMap(m)}
                      className="ml-node"
                      style={{
                        ...styles.docCard,
                        ...(isLatest ? styles.docCardFeatured : {}),
                      }}
                    >
                      <div style={styles.docThumb}>
                        <MiniLatticePreview branches={m.branches} doc={m} />
                      </div>

                      <div style={styles.docCardBody}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                          <div style={styles.docTitle} title={m.title}>{m.title}</div>
                          <span
                            className="mono"
                            style={{
                              ...styles.docTypeBadge,
                              color: isDiagram ? '#6E8AE6' : '#52A87A',
                              borderColor: isDiagram ? 'rgba(110,138,230,0.3)' : 'rgba(82,168,122,0.3)',
                              background: isDiagram ? 'rgba(110,138,230,0.1)' : 'rgba(82,168,122,0.1)',
                            }}
                          >
                            {isDiagram ? 'STUDIO' : 'MAP'}
                          </span>
                        </div>
                        <div className="mono" style={styles.docMeta}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Clock size={10} /> {m.createdAt}
                          </span>
                          <span>·</span>
                          <span>
                            {isDiagram
                              ? `${nodeCount} nodes`
                              : `${explored}/${m.branches.length} branches`}
                          </span>
                        </div>

                        <div style={styles.docCardActions}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMap(m);
                            }}
                            className="ml-btn"
                            style={styles.cardOpenBtn}
                          >
                            <span>{isDiagram ? 'Open Studio' : 'Open'}</span>
                            <ArrowUpRight size={12} />
                          </button>

                          {!isDiagram && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenQuiz(m);
                              }}
                              className="ml-btn"
                              style={styles.cardGhostBtn}
                              title="Retention Quiz"
                            >
                              <HelpCircle size={12} />
                              <span>Quiz</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (window.confirm(`Delete "${m.title}"? This action cannot be undone.`)) {
                                onDeleteMap(m.id);
                              }
                            }}
                            style={styles.cardDeleteBtn}
                            title="Delete"
                          >
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {filteredFiles.length > 8 && !fileSearch.trim() && (
              <div style={{ display: 'flex', justifyContent: 'center', marginTop: 14 }}>
                <button
                  type="button"
                  onClick={() => setShowAllFiles((v) => !v)}
                  className="ml-btn"
                  style={styles.showMoreBtn}
                >
                  {showAllFiles ? 'Show fewer' : `Show all (${filteredFiles.length} files)`}
                </button>
              </div>
            )}
          </section>
        </main>
      </div>

      {/* HIDDEN BACKUP INPUT */}
      <input
        ref={backupInputRef}
        type="file"
        accept=".json"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && onImportBackup) onImportBackup(f);
          e.target.value = '';
        }}
      />

      {/* COMMAND PALETTE (Ctrl+K) */}
      {cmdOpen && (
        <div style={styles.modalOverlay} onClick={() => setCmdOpen(false)}>
          <div style={styles.cmdModal} onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Quick Command Palette">
            <div style={styles.cmdInputRow}>
              <Search size={15} color="var(--muted)" />
              <input
                ref={cmdInputRef}
                value={cmdQuery}
                onChange={(e) => {
                  setCmdQuery(e.target.value);
                  setCmdIndex(0);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setCmdOpen(false);
                  } else if (e.key === 'ArrowDown') {
                    e.preventDefault();
                    setCmdIndex((i) => (cmdItems.length ? (i + 1) % cmdItems.length : 0));
                  } else if (e.key === 'ArrowUp') {
                    e.preventDefault();
                    setCmdIndex((i) => (cmdItems.length ? (i - 1 + cmdItems.length) % cmdItems.length : 0));
                  } else if (e.key === 'Enter' && cmdItems[cmdIndex]) {
                    e.preventDefault();
                    setCmdOpen(false);
                    cmdItems[cmdIndex].action();
                  }
                }}
                placeholder="Jump to a diagram, switch theme, or run an action..."
                style={styles.cmdInput}
              />
              <span className="mono" style={styles.kbd}>↑↓ ↵</span>
            </div>
            <div style={styles.cmdList}>
              {cmdItems.length === 0 ? (
                <div style={{ padding: '20px 12px', textAlign: 'center', fontSize: 13, color: 'var(--muted)' }}>
                  No matching commands or documents.
                </div>
              ) : (
                cmdItems.map((item, idx) => {
                  const prevGroup = idx > 0 ? cmdItems[idx - 1].group : null;
                  const showHeader = item.group !== prevGroup;
                  const active = idx === cmdIndex;
                  return (
                    <React.Fragment key={item.id}>
                      {showHeader && (
                        <div className="mono" style={{ ...styles.cmdGroupLabel, marginTop: idx === 0 ? 0 : 6 }}>
                          {item.group}
                        </div>
                      )}
                      <button
                        type="button"
                        onMouseEnter={() => setCmdIndex(idx)}
                        onClick={() => {
                          setCmdOpen(false);
                          item.action();
                        }}
                        className="ml-row"
                        style={{
                          ...styles.cmdItem,
                          ...(active ? styles.cmdItemActive : {}),
                        }}
                      >
                        <span style={{ fontWeight: 500, color: 'var(--text)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {item.label}
                        </span>
                        <span
                          className="mono"
                          style={{
                            fontSize: 10.5,
                            color:
                              item.group === 'DOCUMENTS'
                                ? item.isDiagram
                                  ? '#6E8AE6'
                                  : '#52A87A'
                                : 'var(--muted)',
                            flexShrink: 0,
                          }}
                        >
                          {item.hint}
                        </span>
                      </button>
                    </React.Fragment>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUPPORT MODAL */}
      {supportOpen && (
        <div style={styles.modalOverlay} onClick={() => setSupportOpen(false)}>
          <div style={styles.supportModal} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: 16 }}>
                <Heart size={16} color="#E06C52" />
                <span>Support Sewak Singh</span>
              </div>
              <button onClick={() => setSupportOpen(false)} style={styles.closeBtn}>
                <X size={15} />
              </button>
            </div>
            <p style={{ margin: '0 0 16px', fontSize: 13.5, color: 'var(--text-soft)', lineHeight: 1.55 }}>
              <strong>Branchwise</strong> is built freely for everyone to think clearly and learn faster. If you find it useful, your support keeps it going!
            </p>
            <a
              href="https://buymeacoffee.com/sewak_singh"
              target="_blank"
              rel="noopener noreferrer"
              className="ml-btn"
              style={styles.bmcLink}
            >
              <Heart size={14} color="#E06C52" />
              <span>Support on Buy Me a Coffee</span>
              <ArrowUpRight size={14} />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}

const styles = {
  shell: {
    minHeight: '100vh',
    display: 'flex',
    background: 'var(--bg)',
    color: 'var(--text)',
  },
  sidebar: {
    width: 236,
    flexShrink: 0,
    background: 'var(--surface)',
    borderRight: '1px solid var(--border)',
    display: 'flex',
    flexDirection: 'column',
    padding: '16px 12px',
    position: 'sticky',
    top: 0,
    height: '100vh',
  },
  sidebarTop: {
    display: 'flex',
    flexDirection: 'column',
    gap: 14,
    marginBottom: 18,
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    padding: '0 4px',
  },
  wordmark: {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: -0.3,
    color: 'var(--text)',
  },
  newPrimaryBtn: {
    width: '100%',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    background: 'var(--accent)',
    color: 'var(--accent-inv)',
    border: 'none',
    borderRadius: 8,
    padding: '9px 12px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  navSection: {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    overflowY: 'auto',
  },
  navLabel: {
    fontSize: 10,
    letterSpacing: 0.9,
    color: 'var(--muted)',
    padding: '4px 8px 6px',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: 9,
    width: '100%',
    padding: '8px 10px',
    borderRadius: 7,
    border: 'none',
    background: 'transparent',
    color: 'var(--text-soft)',
    fontSize: 13,
    fontWeight: 500,
    cursor: 'pointer',
  },
  navItemActive: {
    background: 'var(--surface-2)',
    color: 'var(--text)',
    fontWeight: 600,
  },
  navCount: {
    fontSize: 11,
    color: 'var(--muted)',
  },
  sidebarFooter: {
    borderTop: '1px solid var(--border)',
    paddingTop: 12,
    display: 'flex',
    flexDirection: 'column',
    gap: 10,
  },
  sidebarUtilBtn: {
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    background: 'var(--surface-2)',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 6,
    padding: '6px 8px',
    fontSize: 11.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  sidebarCredit: {
    fontSize: 11.5,
    color: 'var(--muted)',
    textAlign: 'center',
  },
  sidebarBmcLink: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    width: '100%',
    padding: '6px 8px',
    borderRadius: 6,
    background: 'var(--surface-2)',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    fontSize: 11.5,
    fontWeight: 500,
    textDecoration: 'none',
  },
  workspace: {
    flex: 1,
    minWidth: 0,
    display: 'flex',
    flexDirection: 'column',
  },
  header: {
    position: 'sticky',
    top: 0,
    zIndex: 20,
    background: 'var(--surface-glass)',
    borderBottom: '1px solid var(--border)',
    padding: '10px 24px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backdropFilter: 'blur(8px)',
  },
  cmdTriggerBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    width: '100%',
    maxWidth: 360,
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    height: 34,
    padding: '0 10px',
    cursor: 'pointer',
  },
  cmdTriggerBtnMobile: {
    display: 'grid',
    placeItems: 'center',
    width: 34,
    height: 34,
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    cursor: 'pointer',
    flexShrink: 0,
  },
  kbd: {
    fontSize: 10.5,
    fontFamily: 'JetBrains Mono, monospace',
    color: 'var(--muted)',
    border: '1px solid var(--border)',
    borderRadius: 5,
    padding: '1px 5px',
    flexShrink: 0,
  },
  themePickerWrap: {
    position: 'relative',
  },
  themeTrigger: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    background: 'var(--surface)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--border)',
    color: 'var(--text)',
    borderRadius: 7,
    height: 34,
    padding: '0 10px',
    cursor: 'pointer',
  },
  themeSwatchDot: {
    display: 'inline-block',
    width: 12,
    height: 12,
    minWidth: 12,
    minHeight: 12,
    borderRadius: '50%',
    overflow: 'hidden',
    boxShadow: 'inset 0 0 0 1px var(--border-strong)',
    flexShrink: 0,
  },
  themeSwatchDotLg: {
    display: 'inline-block',
    width: 18,
    height: 18,
    minWidth: 18,
    minHeight: 18,
    borderRadius: '50%',
    overflow: 'hidden',
    boxShadow: 'inset 0 0 0 1px var(--border-strong)',
    flexShrink: 0,
  },
  themeDropdown: {
    position: 'absolute',
    top: 'calc(100% + 8px)',
    right: 0,
    width: 252,
    maxHeight: 360,
    overflowY: 'auto',
    background: 'var(--surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: 11,
    padding: 6,
    boxShadow: '0 14px 36px var(--shadow)',
    display: 'flex',
    flexDirection: 'column',
    gap: 3,
    zIndex: 40,
  },
  themeDropdownHeader: {
    fontSize: 10,
    letterSpacing: 0.9,
    color: 'var(--muted)',
    padding: '4px 8px 6px',
  },
  themeOption: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    width: '100%',
    padding: '8px 9px',
    borderRadius: 8,
    border: '1px solid transparent',
    background: 'transparent',
    cursor: 'pointer',
  },
  themeOptionActive: {
    background: 'var(--surface-2)',
    borderColor: 'var(--border-strong)',
  },
  topSupportBtn: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 7,
    height: 34,
    padding: '0 10px',
    fontSize: 12.5,
    fontWeight: 500,
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    cursor: 'pointer',
  },
  apiStatusBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: 7,
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 7,
    height: 34,
    padding: '0 10px',
    cursor: 'pointer',
  },
  main: {
    width: '100%',
    maxWidth: 1120,
    margin: '0 auto',
    padding: '22px 24px 48px',
    display: 'flex',
    flexDirection: 'column',
    gap: 24,
  },
  heroCard: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 4,
    padding: '24px 24px 18px',
    display: 'flex',
    flexDirection: 'column',
    gap: 16,
  },
  heroHeaderRow: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  heading: {
    margin: 0,
    fontSize: 'clamp(26px, 3.2vw, 38px)',
    fontWeight: 700,
    letterSpacing: '-0.045em',
    lineHeight: 1.06,
    color: 'var(--text)',
  },
  heroSub: {
    margin: '6px 0 0',
    fontSize: 13.5,
    color: 'var(--text-soft)',
    lineHeight: 1.45,
  },
  headingItalic: {
    fontStyle: 'italic',
    fontWeight: 400,
  },
  modeSwitch: {
    display: 'inline-flex',
    background: 'var(--bg)',
    border: '1px solid var(--border)',
    borderRadius: 4,
    padding: 2,
    gap: 2,
  },
  modeSwitchBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--muted)',
    borderRadius: 3,
    padding: '5px 11px',
    fontSize: 12,
    fontWeight: 600,
    cursor: 'pointer',
  },
  modeSwitchBtnActive: {
    background: 'var(--accent)',
    color: 'var(--accent-inv)',
  },
  promptBox: {
    display: 'flex',
    flexDirection: 'column',
    gap: 8,
    background: 'var(--bg)',
    border: '1px solid var(--border-strong)',
    borderRadius: 4,
    padding: 5,
  },
  promptRow: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  promptInput: {
    flex: '1 1 220px',
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'var(--text)',
    fontSize: 14,
    padding: '8px 6px',
  },
  promptActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
  },
  ghostBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: 'var(--surface)',
    borderWidth: 1,
    borderStyle: 'solid',
    borderColor: 'var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 7,
    padding: '7px 11px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  buildBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 6,
    background: 'var(--accent)',
    color: 'var(--accent-inv)',
    border: 'none',
    borderRadius: 7,
    padding: '8px 14px',
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
  },
  sourceTextarea: {
    width: '100%',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 8,
    padding: '10px 12px',
    color: 'var(--text)',
    fontSize: 13,
    lineHeight: 1.5,
    resize: 'vertical',
    outline: 'none',
    fontFamily: 'inherit',
  },
  starterGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))',
    gap: 1,
    background: 'var(--border)',
    border: '1px solid var(--border)',
  },
  starterCell: {
    background: 'var(--bg)',
    border: 'none',
    padding: '13px 14px',
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 5,
    cursor: 'pointer',
    textAlign: 'left',
  },
  starterCellTop: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
    marginBottom: 2,
  },
  starterNum: {
    fontSize: 10.5,
    fontWeight: 600,
    color: 'var(--muted)',
    letterSpacing: 0.6,
  },
  starterIconBox: {
    width: 26,
    height: 26,
    borderRadius: 3,
    borderWidth: 1,
    borderStyle: 'solid',
    display: 'grid',
    placeItems: 'center',
    background: 'var(--surface)',
  },
  starterCellTitle: {
    fontSize: 13.5,
    fontWeight: 600,
    color: 'var(--text)',
  },
  starterCellDesc: {
    fontSize: 12,
    lineHeight: 1.4,
    color: 'var(--muted)',
  },
  starterStrip: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 7,
  },
  starterPill: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: 'var(--surface-2)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: 999,
    padding: '5px 11px',
    fontSize: 12,
    fontWeight: 500,
    cursor: 'pointer',
  },
  topicChipBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 5,
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 999,
    padding: '5px 10px',
    fontSize: 11.5,
    cursor: 'pointer',
  },
  sectionHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 11,
    letterSpacing: 1.0,
    color: 'var(--muted)',
  },
  countPill: {
    fontSize: 11,
    color: 'var(--text-soft)',
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 999,
    padding: '1px 8px',
  },
  mobileTab: {
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--muted)',
    borderRadius: 6,
    padding: '4px 8px',
    fontSize: 11,
    fontWeight: 600,
    cursor: 'pointer',
  },
  mobileTabActive: {
    background: 'var(--surface-2)',
    color: 'var(--text)',
  },
  sortSelect: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 7,
    padding: '5px 8px',
    fontSize: 12,
    outline: 'none',
    cursor: 'pointer',
  },
  archiveFilterInput: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: 7,
    padding: '5px 10px',
    fontSize: 12,
    width: 155,
    outline: 'none',
  },
  cardsGrid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(245px, 1fr))',
    gap: 1,
    background: 'var(--border)',
    border: '1px solid var(--border)',
  },
  docCard: {
    background: 'var(--surface)',
    border: 'none',
    borderRadius: 0,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    cursor: 'pointer',
    transition: 'background 0.15s ease',
  },
  docCardFeatured: {
    background: 'var(--surface)',
  },
  docThumb: {
    position: 'relative',
    height: 118,
    background: 'var(--bg)',
    backgroundImage: 'radial-gradient(var(--grid-line) 1px, transparent 1px)',
    backgroundSize: '14px 14px',
    borderBottom: '1px solid var(--border)',
    padding: 8,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  docTypeBadge: {
    fontSize: 9.5,
    fontWeight: 600,
    letterSpacing: 0.4,
    padding: '2px 6px',
    borderRadius: 5,
    borderWidth: 1,
    borderStyle: 'solid',
    flexShrink: 0,
  },
  docCardBody: {
    padding: '11px 12px',
    display: 'flex',
    flexDirection: 'column',
    gap: 6,
    flex: 1,
  },
  docTitle: {
    fontSize: 13.5,
    fontWeight: 600,
    color: 'var(--text)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
  docMeta: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    fontSize: 11,
    color: 'var(--muted)',
  },
  docCardActions: {
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    marginTop: 4,
  },
  cardOpenBtn: {
    flex: 1,
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    background: 'var(--surface-2)',
    border: '1px solid var(--border)',
    color: 'var(--text)',
    borderRadius: 6,
    padding: '5px 8px',
    fontSize: 11.5,
    fontWeight: 600,
    cursor: 'pointer',
  },
  cardGhostBtn: {
    display: 'inline-flex',
    alignItems: 'center',
    gap: 4,
    background: 'transparent',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 6,
    padding: '5px 8px',
    fontSize: 11.5,
    cursor: 'pointer',
  },
  cardDeleteBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--muted)',
    padding: 5,
    borderRadius: 6,
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
  },
  emptyCard: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    borderRadius: 12,
    padding: '36px 20px',
    textAlign: 'center',
    display: 'flex',
    flexDirection: 'column',
    gap: 4,
  },
  showMoreBtn: {
    background: 'var(--surface)',
    border: '1px solid var(--border)',
    color: 'var(--text-soft)',
    borderRadius: 8,
    padding: '8px 16px',
    fontSize: 12.5,
    fontWeight: 500,
    cursor: 'pointer',
  },
  modalOverlay: {
    position: 'fixed',
    inset: 0,
    background: 'rgba(0,0,0,0.6)',
    backdropFilter: 'blur(4px)',
    display: 'grid',
    placeItems: 'center',
    zIndex: 100,
    padding: 16,
  },
  cmdModal: {
    width: '100%',
    maxWidth: 520,
    background: 'var(--surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: 12,
    overflow: 'hidden',
    boxShadow: '0 24px 60px var(--shadow)',
  },
  cmdInputRow: {
    display: 'flex',
    alignItems: 'center',
    gap: 10,
    padding: '12px 14px',
    borderBottom: '1px solid var(--border)',
  },
  cmdInput: {
    flex: 1,
    background: 'transparent',
    border: 'none',
    outline: 'none',
    color: 'var(--text)',
    fontSize: 14,
  },
  cmdList: {
    maxHeight: 340,
    overflowY: 'auto',
    padding: '8px',
    display: 'flex',
    flexDirection: 'column',
    gap: 2,
  },
  cmdGroupLabel: {
    fontSize: 10,
    letterSpacing: 0.8,
    color: 'var(--muted)',
    padding: '4px 8px',
  },
  cmdItem: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    width: '100%',
    padding: '8px 10px',
    borderRadius: 7,
    border: 'none',
    background: 'transparent',
    fontSize: 13,
    cursor: 'pointer',
    textAlign: 'left',
  },
  cmdItemActive: {
    background: 'var(--surface-2)',
  },
  supportModal: {
    width: '100%',
    maxWidth: 420,
    background: 'var(--surface)',
    border: '1px solid var(--border-strong)',
    borderRadius: 12,
    padding: 20,
    color: 'var(--text)',
    boxShadow: '0 20px 50px var(--shadow)',
  },
  closeBtn: {
    background: 'var(--surface-2)',
    border: 'none',
    color: 'var(--text-soft)',
    width: 28,
    height: 28,
    borderRadius: 6,
    display: 'grid',
    placeItems: 'center',
    cursor: 'pointer',
  },
  bmcLink: {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    width: '100%',
    background: 'var(--accent)',
    color: 'var(--accent-inv)',
    textDecoration: 'none',
    borderRadius: 8,
    padding: '10px 14px',
    fontSize: 13.5,
    fontWeight: 600,
  },
};
