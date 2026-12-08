import React, { useState, useEffect, useRef } from 'react';
import { AlertTriangle, Info, Loader2, X } from 'lucide-react';
import { SAMPLE_MIND_MAP } from './data/presets';
import { normalizeTheme } from './data/themes';
import { extractRoomId } from './collab/liveRoom';
import ErrorBoundary from './components/ErrorBoundary';
import { safeGetItem, safeSetItem } from './storage/safeStorage';
import { generateDiagramWithAI, generateMindMap, loadSettings, saveSettings, normalizeAiDiagram } from './services/aiProvider';
import { autoLayoutNodes } from './mermaid/mermaidEngine';
import HomeView from './components/HomeView';
import MindMapView from './components/MindMapView';
import ThinkChatView from './components/ThinkChatView';
import QuizModal from './components/QuizModal';
import SettingsModal from './components/SettingsModal';
import StudioEditor from './studio/StudioEditor';
import TemplateGalleryModal from './templates/TemplateGalleryModal';
import {
  createDiagramDocument,
  deleteDocumentFromDB,
  exportDocumentsBackupJSON,
  loadDocumentsFromDB,
  mergeBackupDocuments,
  parseBackupJSON,
  saveDocumentToDB,
} from './storage/db';
import { downloadTextFile } from './studio/exportEngine';

const MAPS_KEY = 'branchwise_saved_maps_v1';
const THEME_KEY = 'branchwise_theme_v1';

function loadMaps() {
  try {
    const raw = localStorage.getItem(MAPS_KEY);
    if (!raw) return [SAMPLE_MIND_MAP];
    const parsed = JSON.parse(raw);
    return parsed.length ? parsed : [SAMPLE_MIND_MAP];
  } catch {
    return [SAMPLE_MIND_MAP];
  }
}

export default function App() {
  const [maps, setMaps] = useState(loadMaps);
  const [settings, setSettings] = useState(loadSettings);
  const [theme, setTheme] = useState(() => normalizeTheme(safeGetItem(THEME_KEY)));
  const [view, setView] = useState('home'); // 'home' | 'map' | 'chat'
  const [activeMapId, setActiveMapId] = useState(null);
  const [chatSeed, setChatSeed] = useState('');
  const [generatingTopic, setGeneratingTopic] = useState('');
  const [quizMap, setQuizMap] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsNotice, setSettingsNotice] = useState('');
  const [saveStatus, setSaveStatus] = useState('saved');
  const [storageNotice, setStorageNotice] = useState('');
  const [infoNotice, setInfoNotice] = useState('');
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [pendingRoomId, setPendingRoomId] = useState(() => {
    try {
      return extractRoomId(new URLSearchParams(window.location.search).get('room'));
    } catch {
      return '';
    }
  });
  // Tracks the updateAt stamp last persisted for each document, so autosave only
  // writes the documents that actually changed instead of rewriting the whole store.
  const savedStampsRef = useRef(new Map());

  const stampOf = (doc) => doc?.updatedAt || 0;

  // Storage layers report { ok, error } for every write/delete; surface those
  // instead of discarding them so a failed save is never silent.
  const reportStorageFailure = (message) => setStorageNotice(message);

  // Hydrate from IndexedDB (with automatic localStorage migration) on mount.
  // Autosave stays disabled until this resolves so the initial seed can never
  // overwrite newer documents that exist only in IndexedDB.
  useEffect(() => {
    let mounted = true;
    loadDocumentsFromDB([SAMPLE_MIND_MAP])
      .then((loaded) => {
        if (!mounted) return;
        let nextDocs = loaded.length > 0 ? loaded : [SAMPLE_MIND_MAP];
        const roomFromUrl = extractRoomId(new URLSearchParams(window.location.search).get('room'));
        if (roomFromUrl) {
          const mappedDocId = safeGetItem(`branchwise_room_doc_${roomFromUrl}`);
          const roomDocId = `room_${roomFromUrl}`;
          let roomDoc =
            (mappedDocId && nextDocs.find((d) => d.id === mappedDocId && d.docType === 'diagram')) ||
            nextDocs.find((d) => d.id === roomDocId && d.docType === 'diagram');
          if (!roomDoc) {
            roomDoc = createDiagramDocument('Shared Live Diagram', { id: roomDocId });
            nextDocs = [roomDoc, ...nextDocs];
          }
          setMaps(nextDocs);
          nextDocs.forEach((doc) => savedStampsRef.current.set(doc.id, stampOf(doc)));
          setActiveMapId(roomDoc.id);
          setPendingRoomId(roomFromUrl);
          setView('studio');
          return;
        }
        if (loaded.length > 0) {
          setMaps(loaded);
          loaded.forEach((doc) => savedStampsRef.current.set(doc.id, stampOf(doc)));
        }
      })
      .finally(() => {
        if (mounted) setHydrated(true);
      });
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return undefined;
    setSaveStatus('saving');
    const timer = setTimeout(() => {
      const pending = maps.filter((m) => savedStampsRef.current.get(m.id) !== stampOf(m));
      if (pending.length === 0) {
        setSaveStatus('saved');
        return;
      }
      Promise.all(pending.map((doc) => saveDocumentToDB(doc))).then((results) => {
        const failed = [];
        results.forEach((res, i) => {
          if (res?.ok) savedStampsRef.current.set(pending[i].id, stampOf(pending[i]));
          else failed.push({ title: pending[i].title || 'Untitled', error: res?.error });
        });
        setSaveStatus(failed.length ? 'error' : 'saved');
        if (failed.length > 0) {
          reportStorageFailure(
            `Could not save “${failed[0].title}”${failed.length > 1 ? ` and ${failed.length - 1} more document(s)` : ''}: ${failed[0].error || 'no writable storage'}. Edits stay on screen but may be lost if you reload.`
          );
        }
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [maps, hydrated]);

  useEffect(() => {
    safeSetItem(THEME_KEY, theme);
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'));

  const activeMap = maps.find((m) => m.id === activeMapId) || null;

  const handleCreateMap = async (topic, sourceText = '') => {
    setGeneratingTopic(topic || 'Source Notes');
    try {
      const newMap = await generateMindMap(topic, settings, sourceText);
      const stampedMap = { ...newMap, updatedAt: Date.now() };
      setMaps((prev) => [stampedMap, ...prev]);
      setActiveMapId(stampedMap.id);
      setView('map');
    } catch (err) {
      setSettingsNotice(err.message);
      setSettingsOpen(true);
    } finally {
      setGeneratingTopic('');
    }
  };

  const handleUpdateMap = (updatedOrFn) => {
    setMaps((prev) =>
      prev.map((m) => {
        if (m.id !== (typeof updatedOrFn === 'function' ? activeMapId : updatedOrFn.id)) return m;
        const next = typeof updatedOrFn === 'function' ? updatedOrFn(m) : updatedOrFn;
        return { ...next, updatedAt: Date.now() };
      })
    );
  };

  const handleCreateDiagram = async (title = 'Untitled Diagram', initialData = {}) => {
    const newDoc = createDiagramDocument(title, initialData);
    setMaps((prev) => [newDoc, ...prev]);
    savedStampsRef.current.set(newDoc.id, stampOf(newDoc));
    setActiveMapId(newDoc.id);
    setView('studio');
    const res = await saveDocumentToDB(newDoc);
    if (!res?.ok) {
      // Let autosave retry this document instead of treating it as persisted.
      savedStampsRef.current.delete(newDoc.id);
      reportStorageFailure(`Could not save the new diagram: ${res?.error || 'no writable storage'}.`);
    }
  };

  const handleCreateStudioFromTopic = async (topic, sourceText = '') => {
    const cleanTitle = (topic || '').trim() || 'AI Diagram';
    const prompt = sourceText ? `${cleanTitle}\n\n${sourceText}` : cleanTitle;
    setGeneratingTopic(cleanTitle);
    try {
      const result = await generateDiagramWithAI(prompt, settings, { mode: 'build' });
      const normalized = normalizeAiDiagram(result);
      const layoutedNodes = autoLayoutNodes(normalized.nodes, normalized.edges, 'TD');
      await handleCreateDiagram(cleanTitle, {
        nodes: layoutedNodes,
        edges: normalized.edges,
      });
    } catch (err) {
      setSettingsNotice(err.message);
      setSettingsOpen(true);
    } finally {
      setGeneratingTopic('');
    }
  };

  const handleSelectTemplate = (tpl) => {
    handleCreateDiagram(tpl.title, {
      nodes: JSON.parse(JSON.stringify(tpl.nodes || [])),
      edges: JSON.parse(JSON.stringify(tpl.edges || [])),
      mermaidSource: tpl.mermaidSource || '',
    });
  };

  const handleExportBackup = () => {
    const json = exportDocumentsBackupJSON(maps);
    downloadTextFile(`branchwise-backup-${new Date().toISOString().slice(0, 10)}.json`, json, 'application/json');
  };

  const handleImportBackup = async (file) => {
    try {
      const text = await file.text();
      const imported = parseBackupJSON(text);
      if (imported.length === 0) {
        setInfoNotice('That backup contains no documents — nothing was imported.');
        return;
      }

      const { merged, added, updated, skipped } = mergeBackupDocuments(maps, imported);
      if (added.length === 0 && updated.length === 0) {
        setInfoNotice(
          `Backup already up to date — ${skipped.length} document(s) in the backup are the same age or older than the ones here. Nothing changed.`
        );
        return;
      }

      const summaryLines = [
        added.length ? `${added.length} new document(s) will be added` : '',
        updated.length
          ? `${updated.length} document(s) will be replaced with the newer backup version`
          : '',
        skipped.length
          ? `${skipped.length} document(s) will be skipped (already newer here)`
          : '',
      ]
        .filter(Boolean)
        .join('\n');

      const confirmed = window.confirm(
        `Import backup?\n\n${summaryLines}\n\nReplaced documents keep their newer backup content. This cannot be undone — export a backup first if you are unsure.`
      );
      if (!confirmed) return;

      setMaps(merged);
      setInfoNotice(
        `Backup imported: ${added.length} added, ${updated.length} updated, ${skipped.length} skipped.`
      );
    } catch (err) {
      reportStorageFailure(`Backup import failed: ${err.message}`);
    }
  };

  const handleDeleteMap = async (id) => {
    const res = await deleteDocumentFromDB(id);
    if (!res?.ok) {
      // Keep it in the list: it is still in storage, so removing it here would
      // only make it reappear on reload.
      reportStorageFailure(
        `Could not delete this document: ${res?.error || 'no writable storage'}. It is still stored on this device.`
      );
      return;
    }
    setMaps((prev) => prev.filter((m) => m.id !== id));
    savedStampsRef.current.delete(id);
    if (activeMapId === id) {
      setView('home');
      setActiveMapId(null);
    }
  };

  const handleSaveSettings = (next) => {
    setSettings(next);
    saveSettings(next);
  };

  return (
    <div style={{ height: '100%', width: '100%', background: 'var(--bg)', color: 'var(--text)' }}>
      {view === 'home' && (
        <HomeView
          maps={maps}
          settings={settings}
          theme={theme}
          onToggleTheme={toggleTheme}
          onSetTheme={setTheme}
          onCreateMap={handleCreateMap}
          onCreateDiagram={handleCreateDiagram}
          onCreateStudioFromTopic={handleCreateStudioFromTopic}
          onOpenTemplates={() => setTemplatesOpen(true)}
          onExportBackup={handleExportBackup}
          onImportBackup={handleImportBackup}
          onOpenMap={(m) => {
            setActiveMapId(m.id);
            setView(m.docType === 'diagram' ? 'studio' : 'map');
          }}
          onDeleteMap={handleDeleteMap}
          onOpenQuiz={(m) => setQuizMap(m)}
          onOpenChat={(seed) => {
            setChatSeed(seed);
            setView('chat');
          }}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {view === 'map' && activeMap && (
        <MindMapView
          map={activeMap}
          settings={settings}
          theme={theme}
          onToggleTheme={toggleTheme}
          onUpdateMap={handleUpdateMap}
          onBack={() => setView('home')}
          onOpenQuiz={() => setQuizMap(activeMap)}
          onOpenSettings={() => setSettingsOpen(true)}
        />
      )}

      {view === 'studio' && activeMap && activeMap.docType === 'diagram' && (
        <ErrorBoundary
          key={activeMapId}
          title="The diagram editor crashed"
          resetLabel="Back to Home"
          onReset={() => setView('home')}
        >
          <StudioEditor
            doc={activeMap}
            theme={theme}
            saveStatus={saveStatus}
            initialRoomId={pendingRoomId}
            onToggleTheme={toggleTheme}
            onUpdateDoc={handleUpdateMap}
            onBack={() => {
              setPendingRoomId('');
              if (window.location.search.includes('room=')) {
                const url = new URL(window.location.href);
                url.searchParams.delete('room');
                window.history.replaceState({}, '', url.toString());
              }
              setView('home');
            }}
            onOpenTemplates={() => setTemplatesOpen(true)}
            settings={settings}
            onOpenSettings={() => setSettingsOpen(true)}
          />
        </ErrorBoundary>
      )}

      {view === 'chat' && (
        <ThinkChatView
          initialPrompt={chatSeed}
          settings={settings}
          theme={theme}
          onToggleTheme={toggleTheme}
          onBack={() => setView('home')}
          onConvertToMap={handleCreateMap}
        />
      )}

      {storageNotice && (
        <div role="alert" style={storageNoticeStyles.wrap}>
          <AlertTriangle size={16} color="#E06C75" style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={storageNoticeStyles.text}>{storageNotice}</span>
          <button
            type="button"
            onClick={() => setStorageNotice('')}
            style={storageNoticeStyles.close}
            aria-label="Dismiss storage warning"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {infoNotice && (
        <div role="status" style={infoNoticeStyles.wrap}>
          <Info size={16} color="#7AA2F7" style={{ flexShrink: 0, marginTop: 1 }} />
          <span style={storageNoticeStyles.text}>{infoNotice}</span>
          <button
            type="button"
            onClick={() => setInfoNotice('')}
            style={storageNoticeStyles.close}
            aria-label="Dismiss notice"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {generatingTopic && (
        <div style={loadingOverlay}>
          <div style={loadingCard}>
            <Loader2 size={22} color="var(--text)" className="spin" />
            <div style={{ fontSize: 14, fontWeight: 500, marginTop: 12 }}>
              Mapping “{generatingTopic}”...
            </div>
          </div>
        </div>
      )}

      {quizMap && (
        <QuizModal
          map={quizMap}
          settings={settings}
          onClose={() => setQuizMap(null)}
        />
      )}

      <TemplateGalleryModal
        open={templatesOpen}
        onClose={() => setTemplatesOpen(false)}
        onSelectTemplate={handleSelectTemplate}
      />

      {settingsOpen && (
        <SettingsModal
          settings={settings}
          notice={settingsNotice}
          onSave={(next) => {
            setSettingsNotice('');
            handleSaveSettings(next);
          }}
          onClose={() => {
            setSettingsNotice('');
            setSettingsOpen(false);
          }}
        />
      )}
    </div>
  );
}

const storageNoticeStyles = {
  wrap: {
    position: 'fixed',
    left: '50%',
    bottom: 20,
    transform: 'translateX(-50%)',
    zIndex: 200,
    width: 'min(560px, calc(100vw - 32px))',
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: '12px 14px',
    background: 'var(--surface)',
    color: 'var(--text)',
    border: '1px solid rgba(224, 108, 117, 0.55)',
    borderRadius: 10,
    boxShadow: '0 10px 28px var(--shadow)',
    fontSize: 13,
    lineHeight: 1.45,
  },
  text: { flex: 1 },
  close: {
    border: 'none',
    background: 'transparent',
    color: 'var(--muted)',
    cursor: 'pointer',
    padding: 2,
    display: 'flex',
    flexShrink: 0,
  },
};

const infoNoticeStyles = {
  wrap: {
    position: 'fixed',
    left: '50%',
    bottom: 20,
    transform: 'translateX(-50%)',
    zIndex: 200,
    width: 'min(560px, calc(100vw - 32px))',
    display: 'flex',
    alignItems: 'flex-start',
    gap: 10,
    padding: '12px 14px',
    background: 'var(--surface)',
    color: 'var(--text)',
    border: '1px solid rgba(122, 162, 247, 0.55)',
    borderRadius: 10,
    boxShadow: '0 10px 28px var(--shadow)',
    fontSize: 13,
    lineHeight: 1.45,
  },
};

const loadingOverlay = {
  position: 'fixed',
  inset: 0,
  background: 'rgba(0,0,0,0.6)',
  backdropFilter: 'blur(4px)',
  display: 'grid',
  placeItems: 'center',
  zIndex: 120,
};

const loadingCard = {
  background: 'var(--surface)',
  color: 'var(--text)',
  border: '1px solid var(--border-strong)',
  borderRadius: 10,
  padding: '24px 28px',
  width: 'min(320px, 86vw)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
  boxShadow: '0 8px 24px var(--shadow)',
};
