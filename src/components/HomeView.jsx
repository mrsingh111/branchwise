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
import { TRENDING_TOPICS } from '../data/presets';
import { THEMES } from '../data/themes';
import { APP_VERSION } from '../version';
import { BUILTIN_TEMPLATES, TEMPLATE_CATEGORIES } from '../templates/templates';
import { createWorkflowDemoPreset } from '../workflow/workflowEngine';
import MiniLatticePreview from './MiniLatticePreview';
import HomeCommandModal from './HomeCommandModal';
import { homeStyles as styles } from './homeStyles';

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
  const [isNarrow, setIsNarrow] = useState(() => (typeof window !== 'undefined' ? window.innerWidth < 400 : false));

  useEffect(() => {
    const onResize = () => {
      setIsMobile(window.innerWidth < 820);
      setIsNarrow(window.innerWidth < 400);
    };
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
        <header style={isMobile ? { ...styles.header, ...styles.headerMobile } : styles.header}>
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
                {!isNarrow && <span style={{ ...styles.wordmark, fontSize: 15 }}>Branchwise</span>}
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

            {!isMobile && (
              <a
                href="https://github.com/mrsingh111/branchwise"
                target="_blank"
                rel="noopener noreferrer"
                className="ml-btn"
                style={{ ...styles.topSupportBtn, textDecoration: 'none' }}
                title="Star Branchwise on GitHub"
              >
                <Star size={13} color="#D49B38" />
                <span>Star</span>
              </a>
            )}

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

              <div style={styles.sectionControls}>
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
      <HomeCommandModal
        cmdOpen={cmdOpen}
        setCmdOpen={setCmdOpen}
        cmdQuery={cmdQuery}
        setCmdQuery={setCmdQuery}
        cmdIndex={cmdIndex}
        setCmdIndex={setCmdIndex}
        cmdItems={cmdItems}
        cmdInputRef={cmdInputRef}
      />
    </div>
  );
}

