// Offline-first IndexedDB persistence, schema migration, and local branching/versioning for Branchwise 2.0

const DB_NAME = 'branchwise_db';
const DB_VERSION = 1;
const DOC_STORE = 'documents';
const META_STORE = 'meta';
const LEGACY_MAPS_KEY = 'branchwise_saved_maps_v1';
const DELETED_IDS_KEY = 'branchwise_deleted_ids_v1';
const RECENT_TEMPLATES_KEY = 'branchwise_recent_templates_v1';

function readLocalDocsSafe() {
  try {
    if (typeof localStorage === 'undefined') return [];
    const raw = localStorage.getItem(LEGACY_MAPS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeDocument).filter(Boolean) : [];
  } catch {
    return [];
  }
}

function readDeletedTombstones() {
  try {
    if (typeof localStorage === 'undefined') return {};
    const raw = localStorage.getItem(DELETED_IDS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

function recordDeletedTombstone(id) {
  try {
    if (typeof localStorage === 'undefined' || !id) return;
    const map = readDeletedTombstones();
    map[id] = Date.now();
    // Keep at most 200 recent tombstones
    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]).slice(0, 200);
    localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(Object.fromEntries(entries)));
  } catch {
    // ignore
  }
}

function clearDeletedTombstone(id) {
  try {
    if (typeof localStorage === 'undefined' || !id) return;
    const map = readDeletedTombstones();
    if (Object.prototype.hasOwnProperty.call(map, id)) {
      delete map[id];
      localStorage.setItem(DELETED_IDS_KEY, JSON.stringify(map));
    }
  } catch {
    // ignore
  }
}

export const CURRENT_SCHEMA_VERSION = 2;

export function makeId(prefix = 'id') {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function openDatabase() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(DOC_STORE)) {
        db.createObjectStore(DOC_STORE, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB'));
  });
}

export function normalizeDocument(doc) {
  if (!doc || typeof doc !== 'object') return null;
  if (doc.docType === 'diagram') {
    const branches = Array.isArray(doc.branches) && doc.branches.length > 0
      ? doc.branches
      : [createDefaultBranch('main')];
    return {
      ...doc,
      schemaVersion: CURRENT_SCHEMA_VERSION,
      docType: 'diagram',
      title: doc.title || 'Untitled Diagram',
      updatedAt: doc.updatedAt || Date.now(),
      activeBranchId: doc.activeBranchId || branches[0].id,
      branches: branches.map((b) => ({
        id: b.id || makeId('br'),
        name: b.name || 'main',
        createdAt: b.createdAt || Date.now(),
        updatedAt: b.updatedAt || Date.now(),
        nodes: Array.isArray(b.nodes) ? b.nodes : [],
        edges: Array.isArray(b.edges) ? b.edges : [],
        layers: Array.isArray(b.layers) && b.layers.length > 0
          ? b.layers
          : [{ id: 'layer_default', name: 'Default Layer', visible: true, locked: false }],
        viewport: b.viewport || { x: 0, y: 0, zoom: 1 },
        mermaidSource: typeof b.mermaidSource === 'string' ? b.mermaidSource : '',
        metadata: b.metadata || { description: '', author: '', tags: [] },
        versions: Array.isArray(b.versions) ? b.versions : [],
      })),
    };
  }
  // Mindmap (Branchwise 1.0 compatible)
  return {
    ...doc,
    schemaVersion: CURRENT_SCHEMA_VERSION,
    docType: 'mindmap',
    updatedAt: doc.updatedAt || Date.now(),
  };
}

export function createDefaultBranch(name = 'main', initialData = {}) {
  const now = Date.now();
  return {
    id: makeId('br'),
    name,
    createdAt: now,
    updatedAt: now,
    nodes: initialData.nodes || [],
    edges: initialData.edges || [],
    layers: initialData.layers || [{ id: 'layer_default', name: 'Default Layer', visible: true, locked: false }],
    viewport: initialData.viewport || { x: 80, y: 80, zoom: 1 },
    mermaidSource: initialData.mermaidSource || '',
    metadata: initialData.metadata || { description: '', author: '', tags: [] },
    versions: initialData.versions || [],
  };
}

export function createDiagramDocument(title = 'Untitled Diagram', initialData = {}) {
  const mainBranch = createDefaultBranch('main', initialData);
  const now = Date.now();
  return {
    id: makeId('diag'),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    docType: 'diagram',
    title,
    createdAt: new Date(now).toLocaleDateString(),
    updatedAt: now,
    activeBranchId: mainBranch.id,
    branches: [mainBranch],
  };
}

export function getActiveBranch(doc) {
  if (!doc || doc.docType !== 'diagram') return null;
  return doc.branches.find((b) => b.id === doc.activeBranchId) || doc.branches[0];
}

export function updateActiveBranch(doc, updater) {
  const branch = getActiveBranch(doc);
  if (!branch) return doc;
  const nextBranch = typeof updater === 'function' ? updater(branch) : { ...branch, ...updater };
  return {
    ...doc,
    updatedAt: Date.now(),
    branches: doc.branches.map((b) => (b.id === branch.id ? { ...nextBranch, updatedAt: Date.now() } : b)),
  };
}

export function createBranchSnapshot(doc, label = '', isAuto = false) {
  const branch = getActiveBranch(doc);
  if (!branch) return doc;
  const snap = {
    id: makeId('ver'),
    label: label.trim() || (isAuto ? `Autosave ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}` : `Snapshot ${(branch.versions?.length || 0) + 1}`),
    createdAt: Date.now(),
    auto: isAuto,
    snapshot: {
      nodes: JSON.parse(JSON.stringify(branch.nodes || [])),
      edges: JSON.parse(JSON.stringify(branch.edges || [])),
      layers: JSON.parse(JSON.stringify(branch.layers || [])),
      mermaidSource: branch.mermaidSource || '',
    },
  };
  const prevVersions = branch.versions || [];
  // Keep at most 40 versions (keep all manual snapshots + recent auto snapshots)
  const manual = prevVersions.filter((v) => !v.auto);
  const autos = prevVersions.filter((v) => v.auto).slice(0, 19);
  const nextVersions = [snap, ...manual, ...autos].sort((a, b) => b.createdAt - a.createdAt).slice(0, 40);
  return updateActiveBranch(doc, { versions: nextVersions });
}

export function restoreBranchSnapshot(doc, versionId) {
  const branch = getActiveBranch(doc);
  if (!branch) return doc;
  const ver = (branch.versions || []).find((v) => v.id === versionId);
  if (!ver?.snapshot) return doc;
  // Auto-save current state before restoring so no work is lost
  const withSafetySnap = createBranchSnapshot(doc, 'Before restore', true);
  return updateActiveBranch(withSafetySnap, {
    nodes: JSON.parse(JSON.stringify(ver.snapshot.nodes || [])),
    edges: JSON.parse(JSON.stringify(ver.snapshot.edges || [])),
    layers: JSON.parse(JSON.stringify(ver.snapshot.layers || [{ id: 'layer_default', name: 'Default Layer', visible: true, locked: false }])),
    mermaidSource: ver.snapshot.mermaidSource || '',
  });
}

export function createDuplicateBranch(doc, newName) {
  const current = getActiveBranch(doc);
  if (!current) return doc;
  const cleanName = (newName || '').trim() || `branch-${doc.branches.length + 1}`;
  const cloned = {
    ...JSON.parse(JSON.stringify(current)),
    id: makeId('br'),
    name: cleanName,
    createdAt: Date.now(),
    updatedAt: Date.now(),
    versions: [
      {
        id: makeId('ver'),
        label: `Branched from ${current.name}`,
        createdAt: Date.now(),
        auto: false,
        snapshot: {
          nodes: JSON.parse(JSON.stringify(current.nodes || [])),
          edges: JSON.parse(JSON.stringify(current.edges || [])),
          layers: JSON.parse(JSON.stringify(current.layers || [])),
          mermaidSource: current.mermaidSource || '',
        },
      },
    ],
  };
  return {
    ...doc,
    updatedAt: Date.now(),
    activeBranchId: cloned.id,
    branches: [...doc.branches, cloned],
  };
}

export function renameBranchById(doc, branchId, newName) {
  const clean = (newName || '').trim();
  if (!clean) return doc;
  return {
    ...doc,
    updatedAt: Date.now(),
    branches: doc.branches.map((b) => (b.id === branchId ? { ...b, name: clean, updatedAt: Date.now() } : b)),
  };
}

export function switchActiveBranch(doc, branchId) {
  if (!doc.branches.some((b) => b.id === branchId)) return doc;
  return {
    ...doc,
    activeBranchId: branchId,
  };
}

export function compareBranchVersions(verA, verB) {
  const aNodes = new Map((verA?.snapshot?.nodes || []).map((n) => [n.id, n]));
  const bNodes = new Map((verB?.snapshot?.nodes || []).map((n) => [n.id, n]));
  const aEdges = new Map((verA?.snapshot?.edges || []).map((e) => [e.id, e]));
  const bEdges = new Map((verB?.snapshot?.edges || []).map((e) => [e.id, e]));

  const addedNodes = [];
  const removedNodes = [];
  const modifiedNodes = [];

  for (const [id, node] of bNodes) {
    if (!aNodes.has(id)) {
      addedNodes.push(node);
    } else {
      const prev = aNodes.get(id);
      if (
        prev.label !== node.label ||
        prev.shape !== node.shape ||
        Math.round(prev.x) !== Math.round(node.x) ||
        Math.round(prev.y) !== Math.round(node.y) ||
        prev.fill !== node.fill
      ) {
        modifiedNodes.push({ before: prev, after: node });
      }
    }
  }
  for (const [id, node] of aNodes) {
    if (!bNodes.has(id)) removedNodes.push(node);
  }

  const addedEdges = [];
  const removedEdges = [];
  for (const [id, edge] of bEdges) {
    if (!aEdges.has(id)) addedEdges.push(edge);
  }
  for (const [id, edge] of aEdges) {
    if (!bEdges.has(id)) removedEdges.push(edge);
  }

  return { addedNodes, removedNodes, modifiedNodes, addedEdges, removedEdges };
}

export async function loadDocumentsFromDB(fallbackDocs = []) {
  const localDocs = readLocalDocsSafe();
  const tombstones = readDeletedTombstones();

  try {
    const db = await openDatabase();
    const rawIdbDocs = await new Promise((resolve, reject) => {
      const tx = db.transaction(DOC_STORE, 'readonly');
      const store = tx.objectStore(DOC_STORE);
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();

    const idbDocs = rawIdbDocs.map(normalizeDocument).filter(Boolean);

    if (idbDocs.length === 0 && localDocs.length === 0) {
      const seed = fallbackDocs.map(normalizeDocument).filter(Boolean);
      if (seed.length > 0) {
        await saveAllDocumentsToDB(seed);
      }
      return seed;
    }

    // Reconcile IndexedDB and localStorage fallback without overwriting newer IDB versions
    const merged = new Map();
    let needsIdbSync = false;

    for (const doc of idbDocs) {
      const deletedAt = tombstones[doc.id];
      if (typeof deletedAt === 'number' && deletedAt >= (doc.updatedAt || 0)) {
        needsIdbSync = true;
        continue;
      }
      merged.set(doc.id, doc);
    }

    for (const localDoc of localDocs) {
      const deletedAt = tombstones[localDoc.id];
      if (typeof deletedAt === 'number' && deletedAt >= (localDoc.updatedAt || 0)) {
        continue;
      }
      const existing = merged.get(localDoc.id);
      if (!existing) {
        merged.set(localDoc.id, localDoc);
        needsIdbSync = true;
      } else if ((localDoc.updatedAt || 0) > (existing.updatedAt || 0)) {
        merged.set(localDoc.id, localDoc);
        needsIdbSync = true;
      }
    }

    const reconciled = Array.from(merged.values()).sort(
      (a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)
    );

    if (needsIdbSync) {
      await saveAllDocumentsToDB(reconciled);
    }

    return reconciled;
  } catch {
    // Fallback to localStorage (filtering out deleted tombstones)
    const filteredLocal = localDocs.filter((doc) => {
      const deletedAt = tombstones[doc.id];
      return !(typeof deletedAt === 'number' && deletedAt >= (doc.updatedAt || 0));
    });
    if (filteredLocal.length > 0) {
      return filteredLocal.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
    return fallbackDocs.map(normalizeDocument).filter(Boolean);
  }
}

export async function saveDocumentToDB(doc) {
  const normalized = normalizeDocument(doc);
  if (!normalized) {
    return { ok: false, idbSaved: false, localSaved: false, error: 'Invalid document' };
  }

  let idbSaved = false;
  let localSaved = false;
  const errors = [];

  try {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DOC_STORE, 'readwrite');
      tx.objectStore(DOC_STORE).put(normalized);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    idbSaved = true;
  } catch (err) {
    errors.push(err?.message || 'IndexedDB write failed');
  }

  if (!idbSaved) {
    try {
      if (typeof localStorage !== 'undefined') {
        let existing = [];
        try {
          const raw = localStorage.getItem(LEGACY_MAPS_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (Array.isArray(parsed)) existing = parsed;
          }
        } catch {
          existing = [];
        }
        const idx = existing.findIndex((d) => d && d.id === normalized.id);
        const nextList =
          idx >= 0
            ? existing.map((d, i) => (i === idx ? normalized : d))
            : [normalized, ...existing];
        localStorage.setItem(LEGACY_MAPS_KEY, JSON.stringify(nextList));
        localSaved = true;
      } else {
        errors.push('localStorage unavailable');
      }
    } catch (err) {
      errors.push(err?.message || 'localStorage write failed');
    }
  }

  const ok = idbSaved || localSaved;
  if (ok) clearDeletedTombstone(normalized.id);
  return {
    ok,
    idbSaved,
    localSaved,
    error: ok ? null : errors.join('; ') || 'No persistent storage available',
  };
}

export async function deleteDocumentFromDB(id) {
  let idbDeleted = false;
  let localDeleted = false;
  const errors = [];
  const hasIdb = typeof indexedDB !== 'undefined';

  if (hasIdb) {
    try {
      const db = await openDatabase();
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DOC_STORE, 'readwrite');
        tx.objectStore(DOC_STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      db.close();
      idbDeleted = true;
    } catch (err) {
      errors.push(err?.message || 'IndexedDB delete failed');
    }
  }

  let docRemainsInLocal = false;
  if (typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(LEGACY_MAPS_KEY);
      if (raw) {
        let parsed;
        try {
          parsed = JSON.parse(raw);
        } catch {
          parsed = null;
        }
        if (Array.isArray(parsed)) {
          const hadDoc = parsed.some((d) => d && d.id === id);
          const filtered = parsed.filter((d) => d && d.id !== id);
          if (hadDoc) {
            docRemainsInLocal = true;
            localStorage.setItem(LEGACY_MAPS_KEY, JSON.stringify(filtered));
            docRemainsInLocal = false;
          }
        }
      }
      localDeleted = true;
    } catch (err) {
      errors.push(err?.message || 'localStorage delete failed');
    }
  }

  // Never claim success if IndexedDB exists and failed, or if the doc remains in localStorage
  const ok = !docRemainsInLocal && (hasIdb ? idbDeleted : localDeleted);
  if (ok) recordDeletedTombstone(id);
  return {
    ok,
    idbDeleted,
    localDeleted,
    error: ok ? null : errors.join('; ') || 'Failed to delete document from persistent storage',
  };
}

export async function saveAllDocumentsToDB(docs) {
  const normalized = docs.map(normalizeDocument).filter(Boolean);
  let localSaved = false;
  let idbSaved = false;
  const errors = [];

  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(LEGACY_MAPS_KEY, JSON.stringify(normalized));
      localSaved = true;
    }
  } catch (err) {
    errors.push(err?.message || 'localStorage write failed');
  }

  try {
    const db = await openDatabase();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DOC_STORE, 'readwrite');
      const store = tx.objectStore(DOC_STORE);
      store.clear();
      for (const d of normalized) {
        store.put(d);
      }
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    idbSaved = true;
  } catch (err) {
    errors.push(err?.message || 'IndexedDB write failed');
  }

  return {
    ok: idbSaved || localSaved,
    idbSaved,
    localSaved,
    error: idbSaved || localSaved ? null : errors.join('; ') || 'No persistent storage available',
  };
}

export function getRecentTemplateIds() {
  try {
    const raw = localStorage.getItem(RECENT_TEMPLATES_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function recordRecentTemplateId(templateId) {
  try {
    const prev = getRecentTemplateIds().filter((id) => id !== templateId);
    const next = [templateId, ...prev].slice(0, 6);
    localStorage.setItem(RECENT_TEMPLATES_KEY, JSON.stringify(next));
    return next;
  } catch {
    return [];
  }
}

export function exportDocumentsBackupJSON(docs) {
  return JSON.stringify(
    {
      app: 'Branchwise',
      schemaVersion: CURRENT_SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      documents: docs,
    },
    null,
    2
  );
}

export function parseBackupJSON(rawText) {
  const parsed = JSON.parse(rawText);
  if (Array.isArray(parsed)) {
    return parsed.map(normalizeDocument).filter(Boolean);
  }
  if (parsed && Array.isArray(parsed.documents)) {
    return parsed.documents.map(normalizeDocument).filter(Boolean);
  }
  if (parsed && parsed.docType) {
    return [normalizeDocument(parsed)].filter(Boolean);
  }
  throw new Error('Unrecognized Branchwise JSON format.');
}

// mergeBackupDocuments — merge an imported backup into the current documents.
// Rules:
//   - A backup document with an id that does not exist here is ADDED.
//   - A backup document whose updatedAt is NEWER than the current one REPLACES it.
//   - A backup document whose updatedAt is older than, or equal to, the current
//     one is SKIPPED (the version here is kept).
//   - Existing list order is preserved; replaced documents stay in place and
//     genuinely new documents are prepended.
//   - If the backup itself contains the same id twice, the last one wins.
export function mergeBackupDocuments(currentDocs, importedDocs) {
  const importedById = new Map();
  for (const doc of importedDocs) {
    if (doc && doc.id) importedById.set(doc.id, doc);
  }

  const added = [];
  const updated = [];
  const skipped = [];

  const merged = currentDocs.map((doc) => {
    const incoming = importedById.get(doc.id);
    if (!incoming) return doc;
    importedById.delete(doc.id);
    if ((incoming.updatedAt || 0) > (doc.updatedAt || 0)) {
      updated.push(incoming);
      return incoming;
    }
    skipped.push(incoming);
    return doc;
  });

  for (const doc of importedById.values()) {
    added.push(doc);
  }

  return { merged: [...added, ...merged], added, updated, skipped };
}
