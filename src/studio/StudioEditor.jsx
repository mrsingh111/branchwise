import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  executeOfflineWorkflow,
  createWorkflowDemoPreset,
} from '../workflow/workflowEngine';
import {
  getDefaultStyleForShape,
  alignSelectedNodes,
  distributeSelectedNodes,
  findNonOverlappingPosition,
} from './shapeCatalog';
import {
  detectMermaidType,
  serializeToMermaid,
} from '../mermaid/mermaidEngine';
import {
  computeFlowTrace,
  computeDiagramWarnings,
  computeSelectionBounds,
  computeMinimapData,
} from './studioGraphUtils';
import { generateDiagramSVG } from './exportEngine';
import { loadExportBranding, saveExportBranding } from './exportBranding';
import BranchHistoryDrawer from './BranchHistoryDrawer';
import {
  createBranchSnapshot,
  createDuplicateBranch,
  getActiveBranch,
  makeId,
  renameBranchById,
  restoreBranchSnapshot,
  switchActiveBranch,
  updateActiveBranch,
} from '../storage/db';
import { generateRoomId, extractRoomId } from '../collab/liveRoom';
import StudioTopBar from './StudioTopBar';
import StudioLeftSidebar from './StudioLeftSidebar';
import StudioCanvas from './StudioCanvas';
import StudioPropertiesPanel from './StudioPropertiesPanel';
import StudioModals from './StudioModals';
import { useStudioLiveRoom } from './useStudioLiveRoom';
import { useStudioMermaidAndAI } from './useStudioMermaidAndAI';
import { useStudioShortcuts } from './useStudioShortcuts';
import { studioStyles as styles } from './studioStyles';

const GRID_SIZE = 20;
const snapVal = (v, enabled) => (enabled ? Math.round(v / GRID_SIZE) * GRID_SIZE : v);

export default function StudioEditor({
  doc,
  theme,
  saveStatus,
  initialRoomId = '',
  onToggleTheme,
  onUpdateDoc,
  onBack,
  onOpenTemplates,
  settings = {},
  onOpenSettings,
}) {
  const activeBranch = useMemo(() => getActiveBranch(doc), [doc]);
  // Memoize these so their identity is stable between renders. A fresh
  // `|| []` / `|| [{...}]` array on every render made every downstream
  // useMemo/useCallback re-run and tripped exhaustive-deps warnings.
  const nodes = useMemo(() => activeBranch?.nodes || [], [activeBranch]);
  const edges = useMemo(() => activeBranch?.edges || [], [activeBranch]);
  const layers = useMemo(
    () => activeBranch?.layers || [{ id: 'layer_default', name: 'Default Layer', visible: true, locked: false }],
    [activeBranch]
  );

  const isMobileInit = typeof window !== 'undefined' && window.innerWidth < 768;
  const [isNarrow, setIsNarrow] = useState(isMobileInit);

  const [tool, setTool] = useState('select'); // 'select' | 'pan' | 'connect'
  const [connectSourceId, setConnectSourceId] = useState(null);

  // Live WebRTC + BroadcastChannel multiplayer room state
  const {
    liveModalOpen,
    setLiveModalOpen,
    liveRoomId,
    liveJoinInput,
    setLiveJoinInput,
    livePeers,
    liveSignaling,
    liveName,
    setLiveName,
    liveLinkCopied,
    setLiveLinkCopied,
    liveSessionRef,
    joinLiveRoomById,
    leaveLiveRoom,
  } = useStudioLiveRoom({ doc, nodes, edges, initialRoomId, onUpdateDoc });
  const [selectedNodeIds, setSelectedNodeIds] = useState([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [viewport, setViewport] = useState(() => activeBranch?.viewport || { x: 80, y: 80, zoom: 1 });
  const [showGrid, setShowGrid] = useState(true);
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [graphLocked, setGraphLocked] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [canvasToast, setCanvasToast] = useState(null);
  const toastTimerRef = useRef(null);
  const showCanvasToast = useCallback((msg) => {
    setCanvasToast(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setCanvasToast(null), 1800);
  }, []);
  const [leftOpen, setLeftOpen] = useState(!isMobileInit);
  const [rightOpen, setRightOpen] = useState(!isMobileInit);

  useEffect(() => {
    const onResize = () => {
      const narrow = window.innerWidth < 768;
      setIsNarrow(narrow);
      if (narrow) {
        setLeftOpen(false);
        setRightOpen(false);
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  const [leftTab, setLeftTab] = useState('shapes'); // 'shapes' | 'layers' | 'find'
  const [shapeSearch, setShapeSearch] = useState('');
  const [findQuery, setFindQuery] = useState('');
  const [replaceQuery, setReplaceQuery] = useState('');
  const [splitMermaid, setSplitMermaid] = useState(false);
  const [mermaidCode, setMermaidCode] = useState(() => activeBranch?.mermaidSource || serializeToMermaid(nodes, edges));
  const [mermaidType, setMermaidType] = useState(() => detectMermaidType(activeBranch?.mermaidSource || '') || 'flowchart');
  const [historyOpen, setHistoryOpen] = useState(false);
  const [aiOpen, setAiOpen] = useState(false);
  const [aiMode, setAiMode] = useState('build'); // 'build' | 'edit'
  const [aiInput, setAiInput] = useState('');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiError, setAiError] = useState('');
  const [aiSummary, setAiSummary] = useState('');
  const [wfRunning, setWfRunning] = useState(false);
  const [wfActiveNodeId, setWfActiveNodeId] = useState(null);
  const [wfLogs, setWfLogs] = useState([]);

  const handleRunWorkflow = async (targetNodes = nodes, targetEdges = edges) => {
    if (!targetNodes.length || wfRunning) return;
    setWfRunning(true);
    setWfLogs([]);
    try {
      await executeOfflineWorkflow(
        targetNodes,
        targetEdges,
        { user: 'User', plan: 'pro', event: 'run' },
        ({ activeNodeId, logs }) => {
          setWfActiveNodeId(activeNodeId);
          setWfLogs(logs);
        }
      );
    } finally {
      setWfRunning(false);
      setWfActiveNodeId(null);
    }
  };

  const [exportOpen, setExportOpen] = useState(false);
  const [exportTransparent, setExportTransparent] = useState(false);
  const [exportScale, setExportScale] = useState(2);
  const [exportBranding, setExportBranding] = useState(() => loadExportBranding());
  const [layoutMenuOpen, setLayoutMenuOpen] = useState(false);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState(doc.title);
  const [inlineEdit, setInlineEdit] = useState(null); // { type: 'node' | 'edge', id, value }
  const [alignGuides, setAlignGuides] = useState({ x: null, y: null });
  const [marquee, setMarquee] = useState(null); // { x1, y1, x2, y2 }
  const [connecting, setConnecting] = useState(null); // { sourceId, startX, startY, curX, curY }
  const [clipboard, setClipboard] = useState([]);
  const [condRule, setCondRule] = useState({ keyword: '', fill: 'rgba(224, 108, 117, 0.2)', stroke: '#E06C75' });

  // Undo / Redo stacks (store { nodes, edges } snapshots)
  const [undoStack, setUndoStack] = useState([]);
  const [redoStack, setRedoStack] = useState([]);

  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const interactionRef = useRef(null);
  const spaceHeldRef = useRef(false);

  // Sync mermaid code when switching branches. Depend on the whole branch
  // (not just its id) so exhaustive-deps is satisfied, but only sync when
  // the branch id actually changes — otherwise every edit would reset the
  // editor, viewport, selection and undo stack.
  const syncedBranchIdRef = useRef(activeBranch?.id);
  useEffect(() => {
    if (syncedBranchIdRef.current === activeBranch?.id) return;
    syncedBranchIdRef.current = activeBranch?.id;
    setMermaidCode(activeBranch?.mermaidSource || serializeToMermaid(activeBranch?.nodes || [], activeBranch?.edges || []));
    setViewport(activeBranch?.viewport || { x: 80, y: 80, zoom: 1 });
    setSelectedNodeIds([]);
    setSelectedEdgeId(null);
    setUndoStack([]);
    setRedoStack([]);
  }, [activeBranch]);

  // Persist pan/zoom back onto the active branch (debounced) so viewport state
  // survives branch switches and reloads. The first render after a branch switch
  // is skipped because viewport is being restored from that branch's saved value.
  const persistedBranchIdRef = useRef(activeBranch?.id);
  useEffect(() => {
    if (persistedBranchIdRef.current !== activeBranch?.id) {
      persistedBranchIdRef.current = activeBranch?.id;
      return undefined;
    }
    const saved = activeBranch?.viewport;
    if (saved && saved.x === viewport.x && saved.y === viewport.y && saved.zoom === viewport.zoom) {
      return undefined;
    }
    const timer = setTimeout(() => {
      onUpdateDoc((prev) => updateActiveBranch(prev, { viewport }));
    }, 400);
    return () => clearTimeout(timer);
  }, [viewport, activeBranch?.id, activeBranch?.viewport, onUpdateDoc]);

  // Periodic automatic snapshot every 90s if nodes exist. onUpdateDoc is
  // read through a ref so the 90s timer is not reset on every parent
  // re-render (the parent recreates onUpdateDoc each render). The timer
  // only resets when the branch changes or the node count changes.
  const onUpdateDocRef = useRef(onUpdateDoc);
  useEffect(() => {
    onUpdateDocRef.current = onUpdateDoc;
  });
  useEffect(() => {
    const timer = setInterval(() => {
      if (nodes.length > 0) {
        onUpdateDocRef.current((prev) => createBranchSnapshot(prev, '', true));
      }
    }, 90000);
    return () => clearInterval(timer);
  }, [activeBranch?.id, nodes.length]);

  const commitGraph = useCallback(
    (nextNodes, nextEdges, pushUndo = true) => {
      if (graphLocked) return;
      if (pushUndo) {
        setUndoStack((prev) => [...prev.slice(-39), { nodes, edges }]);
        setRedoStack([]);
      }
      onUpdateDoc((prev) =>
        updateActiveBranch(prev, {
          nodes: nextNodes,
          edges: nextEdges,
        })
      );
    },
    [graphLocked, nodes, edges, onUpdateDoc]
  );

  const handleUndo = useCallback(() => {
    if (graphLocked || !undoStack.length) return;
    const prevSnap = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, { nodes, edges }]);
    setUndoStack((u) => u.slice(0, -1));
    onUpdateDoc((prev) => updateActiveBranch(prev, { nodes: prevSnap.nodes, edges: prevSnap.edges }));
  }, [graphLocked, undoStack, nodes, edges, onUpdateDoc]);

  const handleRedo = useCallback(() => {
    if (graphLocked || !redoStack.length) return;
    const nextSnap = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, { nodes, edges }]);
    setRedoStack((r) => r.slice(0, -1));
    onUpdateDoc((prev) => updateActiveBranch(prev, { nodes: nextSnap.nodes, edges: nextSnap.edges }));
  }, [graphLocked, redoStack, nodes, edges, onUpdateDoc]);

  const selectedNodes = useMemo(() => nodes.filter((n) => selectedNodeIds.includes(n.id)), [nodes, selectedNodeIds]);
  const selectedEdge = useMemo(() => edges.find((e) => e.id === selectedEdgeId) || null, [edges, selectedEdgeId]);

  // Downstream flow trace when an arrow/connector is clicked
  const flowTrace = useMemo(() => computeFlowTrace(selectedEdge, edges), [selectedEdge, edges]);

  const layerMap = useMemo(() => new Map(layers.map((l) => [l.id, l])), [layers]);
  const visibleNodes = useMemo(
    () => nodes.filter((n) => layerMap.get(n.layerId || 'layer_default')?.visible !== false),
    [nodes, layerMap]
  );
  const visibleNodeMap = useMemo(() => new Map(visibleNodes.map((n) => [n.id, n])), [visibleNodes]);

  const screenToCanvas = useCallback(
    (clientX, clientY) => {
      const rect = canvasRef.current?.getBoundingClientRect();
      if (!rect) return { x: 0, y: 0 };
      return {
        x: (clientX - rect.left - viewport.x) / viewport.zoom,
        y: (clientY - rect.top - viewport.y) / viewport.zoom,
      };
    },
    [viewport]
  );

  const zoomToBounds = useCallback((targetNodes) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || !targetNodes.length) {
      setViewport({ x: 80, y: 80, zoom: 1 });
      return;
    }
    const minX = Math.min(...targetNodes.map((n) => n.x));
    const minY = Math.min(...targetNodes.map((n) => n.y));
    const maxX = Math.max(...targetNodes.map((n) => n.x + n.w));
    const maxY = Math.max(...targetNodes.map((n) => n.y + n.h));
    const bw = Math.max(120, maxX - minX);
    const bh = Math.max(120, maxY - minY);
    const pad = 70;
    const zoom = Math.max(0.2, Math.min(1.6, Math.min((rect.width - pad * 2) / bw, (rect.height - pad * 2) / bh)));
    const x = (rect.width - bw * zoom) / 2 - minX * zoom;
    const y = (rect.height - bh * zoom) / 2 - minY * zoom;
    setViewport({ x, y, zoom });
  }, []);

  const addShapeAtCenter = (item) => {
    if (graphLocked) return;
    const anchor = selectedNodes.length === 1 && selectedNodes[0].shape !== 'container' && item.shape !== 'container'
      ? selectedNodes[0]
      : null;
    const rect = canvasRef.current?.getBoundingClientRect();
    const cx = rect ? (rect.width / 2 - viewport.x) / viewport.zoom : 300;
    const cy = rect ? (rect.height / 2 - viewport.y) / viewport.zoom : 250;
    const baseX = anchor
      ? snapVal(anchor.x + anchor.w + 80, snapToGrid)
      : snapVal(cx - item.w / 2, snapToGrid);
    const baseY = anchor
      ? snapVal(anchor.y + (anchor.h - item.h) / 2, snapToGrid)
      : snapVal(cy - item.h / 2, snapToGrid);
    const { x, y } = anchor
      ? { x: baseX, y: baseY }
      : findNonOverlappingPosition(baseX, baseY, item.w, item.h, nodes, snapToGrid, snapVal);

    const defStyle = getDefaultStyleForShape(item.shape);
    const newNode = {
      id: makeId('n'),
      label: item.label,
      shape: item.shape,
      x,
      y,
      w: item.w,
      h: item.h,
      fill: defStyle.fill,
      stroke: defStyle.stroke,
      textColor: '',
      fontSize: 13,
      layerId: layers[0]?.id || 'layer_default',
      locked: false,
      groupId: null,
      metadata:
        item.shape === 'class'
          ? { members: ['+id: string', '+execute()'] }
          : item.shape === 'er_table'
          ? { columns: ['PK uuid id', 'string name'] }
          : {},
    };
    const nextEdges = anchor
      ? [
          ...edges,
          {
            id: makeId('e'),
            source: anchor.id,
            target: newNode.id,
            label: '',
            routing: 'orthogonal',
            lineStyle: 'solid',
            arrowEnd: 'arrow',
            arrowStart: 'none',
            stroke: '',
            strokeWidth: 2,
            layerId: layers[0]?.id || 'layer_default',
          },
        ]
      : edges;
    commitGraph([...nodes, newNode], nextEdges);
    setSelectedNodeIds([newNode.id]);
    setSelectedEdgeId(null);
  };

  const deleteSelection = useCallback(() => {
    if (graphLocked) return;
    if (selectedEdgeId) {
      commitGraph(nodes, edges.filter((e) => e.id !== selectedEdgeId));
      setSelectedEdgeId(null);
      return;
    }
    if (!selectedNodeIds.length) return;
    const unlockedIds = new Set(
      nodes.filter((n) => selectedNodeIds.includes(n.id) && !n.locked).map((n) => n.id)
    );
    if (!unlockedIds.size) return;
    commitGraph(
      nodes.filter((n) => !unlockedIds.has(n.id)),
      edges.filter((e) => !unlockedIds.has(e.source) && !unlockedIds.has(e.target))
    );
    setSelectedNodeIds([]);
  }, [graphLocked, selectedEdgeId, selectedNodeIds, nodes, edges, commitGraph]);

  const duplicateSelection = useCallback(() => {
    if (graphLocked || !selectedNodeIds.length) return;
    const clones = nodes
      .filter((n) => selectedNodeIds.includes(n.id))
      .map((n) => ({
        ...JSON.parse(JSON.stringify(n)),
        id: makeId('n'),
        x: n.x + 32,
        y: n.y + 32,
        locked: false,
      }));
    commitGraph([...nodes, ...clones], edges);
    setSelectedNodeIds(clones.map((c) => c.id));
  }, [graphLocked, selectedNodeIds, nodes, edges, commitGraph]);

  const groupSelection = useCallback(() => {
    if (graphLocked || selectedNodeIds.length < 2) return;
    const gid = makeId('grp');
    commitGraph(
      nodes.map((n) => (selectedNodeIds.includes(n.id) ? { ...n, groupId: gid } : n)),
      edges
    );
  }, [graphLocked, selectedNodeIds, nodes, edges, commitGraph]);

  const ungroupSelection = useCallback(() => {
    if (graphLocked || !selectedNodeIds.length) return;
    commitGraph(
      nodes.map((n) => (selectedNodeIds.includes(n.id) ? { ...n, groupId: null } : n)),
      edges
    );
  }, [graphLocked, selectedNodeIds, nodes, edges, commitGraph]);

  useStudioShortcuts({
    canvasRef,
    spaceHeldRef,
    inlineEdit,
    graphLocked,
    setGraphLocked,
    shortcutsOpen,
    setShortcutsOpen,
    handleUndo,
    handleRedo,
    duplicateSelection,
    selectedNodes,
    clipboard,
    setClipboard,
    nodes,
    edges,
    commitGraph,
    setSelectedNodeIds,
    groupSelection,
    ungroupSelection,
    visibleNodes,
    deleteSelection,
    showCanvasToast,
    setViewport,
  });

  // Canvas pointer handlers
  const handleCanvasPointerDown = (e) => {
    window.getSelection?.()?.removeAllRanges?.();
    if (e.button === 1 || tool === 'pan' || spaceHeldRef.current) {
      interactionRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        origVp: { ...viewport },
      };
      return;
    }
    if (e.target === canvasRef.current || e.target.dataset?.canvasBg === 'true') {
      const pt = screenToCanvas(e.clientX, e.clientY);
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
      interactionRef.current = { mode: 'marquee', startPt: pt };
      setMarquee({ x1: pt.x, y1: pt.y, x2: pt.x, y2: pt.y });
    }
  };

  const handleNodePointerDown = (e, node) => {
    e.stopPropagation();
    if (tool === 'pan' || spaceHeldRef.current) return;
    if (tool === 'connect' && !graphLocked) {
      if (!connectSourceId) {
        setConnectSourceId(node.id);
        setSelectedNodeIds([node.id]);
        setSelectedEdgeId(null);
      } else if (connectSourceId !== node.id) {
        const newEdge = {
          id: makeId('e'),
          source: connectSourceId,
          target: node.id,
          label: '',
          routing: 'orthogonal',
          lineStyle: 'solid',
          arrowEnd: 'arrow',
          arrowStart: 'none',
          stroke: '',
          strokeWidth: 2,
          layerId: layers[0]?.id || 'layer_default',
        };
        commitGraph(nodes, [...edges, newEdge]);
        setSelectedEdgeId(newEdge.id);
        setSelectedNodeIds([]);
        setConnectSourceId(null);
        setTool('select');
      }
      return;
    }
    setSelectedEdgeId(null);

    let nextSel = selectedNodeIds;
    if (e.shiftKey) {
      nextSel = selectedNodeIds.includes(node.id)
        ? selectedNodeIds.filter((id) => id !== node.id)
        : [...selectedNodeIds, node.id];
    } else if (!selectedNodeIds.includes(node.id)) {
      if (node.groupId) {
        nextSel = nodes.filter((n) => n.groupId === node.groupId).map((n) => n.id);
      } else {
        nextSel = [node.id];
      }
    }
    setSelectedNodeIds(nextSel);

    const layerLocked = layerMap.get(node.layerId || 'layer_default')?.locked;
    if (graphLocked || node.locked || layerLocked) return;

    const pt = screenToCanvas(e.clientX, e.clientY);
    const movingNodes = nodes.filter((n) => nextSel.includes(n.id) && !n.locked);
    interactionRef.current = {
      mode: 'drag',
      startPt: pt,
      origPositions: new Map(movingNodes.map((n) => [n.id, { x: n.x, y: n.y }])),
      anchorId: node.id,
      snapshotBefore: { nodes, edges },
    };
  };

  const handleResizePointerDown = (e) => {
    e.stopPropagation();
    if (graphLocked || !selectedNodes.length) return;
    const minX = Math.min(...selectedNodes.map((n) => n.x));
    const minY = Math.min(...selectedNodes.map((n) => n.y));
    const maxX = Math.max(...selectedNodes.map((n) => n.x + n.w));
    const maxY = Math.max(...selectedNodes.map((n) => n.y + n.h));
    interactionRef.current = {
      mode: 'resize',
      startPt: screenToCanvas(e.clientX, e.clientY),
      bounds: { minX, minY, w: Math.max(40, maxX - minX), h: Math.max(30, maxY - minY) },
      origNodes: new Map(selectedNodes.map((n) => [n.id, { ...n }])),
      snapshotBefore: { nodes, edges },
    };
  };

  const handlePortPointerDown = (e, node, portPoint) => {
    e.stopPropagation();
    if (graphLocked) return;
    interactionRef.current = { mode: 'connect', sourceId: node.id };
    setConnecting({
      sourceId: node.id,
      startX: portPoint.x,
      startY: portPoint.y,
      curX: portPoint.x,
      curY: portPoint.y,
    });
  };

  const handleCanvasPointerMove = (e) => {
    if (liveSessionRef.current) {
      const cursorPt = screenToCanvas(e.clientX, e.clientY);
      liveSessionRef.current.sendCursor(cursorPt.x, cursorPt.y);
    }
    const act = interactionRef.current;
    if (!act) return;

    if (act.mode === 'pan') {
      setViewport({
        ...act.origVp,
        x: act.origVp.x + (e.clientX - act.startX),
        y: act.origVp.y + (e.clientY - act.startY),
      });
      return;
    }

    const pt = screenToCanvas(e.clientX, e.clientY);

    if (act.mode === 'marquee') {
      setMarquee((m) => (m ? { ...m, x2: pt.x, y2: pt.y } : null));
      return;
    }

    if (act.mode === 'connect') {
      setConnecting((c) => (c ? { ...c, curX: pt.x, curY: pt.y } : null));
      return;
    }

    if (act.mode === 'drag') {
      const dx = pt.x - act.startPt.x;
      const dy = pt.y - act.startPt.y;
      let guideX = null;
      let guideY = null;

      const anchorOrig = act.origPositions.get(act.anchorId);
      const anchorNode = nodes.find((n) => n.id === act.anchorId);
      let adjDx = dx;
      let adjDy = dy;

      if (anchorOrig && anchorNode) {
        const rawX = anchorOrig.x + dx;
        const rawY = anchorOrig.y + dy;
        const aCx = rawX + anchorNode.w / 2;
        const aCy = rawY + anchorNode.h / 2;

        // Smart alignment guides against non-moving nodes (skip full scan on >200 nodes for 60fps drag)
        if (visibleNodes.length <= 200) {
          for (const other of visibleNodes) {
            if (act.origPositions.has(other.id)) continue;
            const oCx = other.x + other.w / 2;
            const oCy = other.y + other.h / 2;
            if (guideX === null) {
              if (Math.abs(aCx - oCx) < 7) {
                adjDx += oCx - aCx;
                guideX = oCx;
              } else if (Math.abs(rawX - other.x) < 7) {
                adjDx += other.x - rawX;
                guideX = other.x;
              }
            }
            if (guideY === null) {
              if (Math.abs(aCy - oCy) < 7) {
                adjDy += oCy - aCy;
                guideY = oCy;
              } else if (Math.abs(rawY - other.y) < 7) {
                adjDy += other.y - rawY;
                guideY = other.y;
              }
            }
            if (guideX !== null && guideY !== null) break;
          }
        }
      }

      setAlignGuides({ x: guideX, y: guideY });

      const nextNodes = nodes.map((n) => {
        const orig = act.origPositions.get(n.id);
        if (!orig) return n;
        const nx = guideX !== null ? orig.x + adjDx : snapVal(orig.x + adjDx, snapToGrid);
        const ny = guideY !== null ? orig.y + adjDy : snapVal(orig.y + adjDy, snapToGrid);
        return { ...n, x: nx, y: ny };
      });
      onUpdateDoc((prev) => updateActiveBranch(prev, { nodes: nextNodes }));
      return;
    }

    if (act.mode === 'resize') {
      const dx = pt.x - act.startPt.x;
      const dy = pt.y - act.startPt.y;
      const { minX, minY, w, h } = act.bounds;
      const scaleX = Math.max(0.25, (w + dx) / w);
      const scaleY = Math.max(0.25, (h + dy) / h);

      const nextNodes = nodes.map((n) => {
        const orig = act.origNodes.get(n.id);
        if (!orig || n.locked) return n;
        return {
          ...n,
          x: minX + (orig.x - minX) * scaleX,
          y: minY + (orig.y - minY) * scaleY,
          w: Math.max(44, Math.round(orig.w * scaleX)),
          h: Math.max(32, Math.round(orig.h * scaleY)),
        };
      });
      onUpdateDoc((prev) => updateActiveBranch(prev, { nodes: nextNodes }));
    }
  };

  const handleCanvasPointerUp = (e) => {
    const act = interactionRef.current;
    interactionRef.current = null;
    setAlignGuides({ x: null, y: null });

    if (!act) return;

    if (act.mode === 'drag' || act.mode === 'resize') {
      setUndoStack((u) => [...u.slice(-39), act.snapshotBefore]);
      setRedoStack([]);
    }

    if (act.mode === 'marquee' && marquee) {
      const minX = Math.min(marquee.x1, marquee.x2);
      const maxX = Math.max(marquee.x1, marquee.x2);
      const minY = Math.min(marquee.y1, marquee.y2);
      const maxY = Math.max(marquee.y1, marquee.y2);
      if (maxX - minX > 6 || maxY - minY > 6) {
        const hit = visibleNodes
          .filter((n) => n.x + n.w >= minX && n.x <= maxX && n.y + n.h >= minY && n.y <= maxY)
          .map((n) => n.id);
        setSelectedNodeIds(hit);
      }
      setMarquee(null);
    }

    if (act.mode === 'connect' && connecting) {
      const pt = screenToCanvas(e.clientX, e.clientY);
      const target = [...visibleNodes]
        .reverse()
        .find((n) => n.id !== act.sourceId && pt.x >= n.x && pt.x <= n.x + n.w && pt.y >= n.y && pt.y <= n.y + n.h);
      if (target) {
        const newEdge = {
          id: makeId('e'),
          source: act.sourceId,
          target: target.id,
          label: '',
          routing: 'orthogonal',
          lineStyle: 'solid',
          arrowEnd: 'arrow',
          arrowStart: 'none',
          stroke: '',
          strokeWidth: 2,
          layerId: layers[0]?.id || 'layer_default',
        };
        commitGraph(nodes, [...edges, newEdge]);
        setSelectedEdgeId(newEdge.id);
        setSelectedNodeIds([]);
      }
      setConnecting(null);
    }
  };

  const {
    mermaidValidation,
    handleApplyMermaidToCanvas,
    handleSyncCanvasToMermaid,
    aiHasKey,
    handleRunAI,
    handleImportFile,
  } = useStudioMermaidAndAI({
    mermaidCode,
    setMermaidCode,
    setSplitMermaid,
    mermaidType,
    nodes,
    edges,
    commitGraph,
    onUpdateDoc,
    zoomToBounds,
    settings,
    aiInput,
    setAiInput,
    aiMode,
    aiLoading,
    setAiLoading,
    setAiError,
    setAiSummary,
    setSelectedNodeIds,
    setSelectedEdgeId,
  });

  // Validation inside Find tab
  const diagramWarnings = useMemo(() => computeDiagramWarnings(nodes, edges), [nodes, edges]);

  // Selection bounding box for multi-resize
  const selectionBounds = useMemo(() => computeSelectionBounds(selectedNodes), [selectedNodes]);

  // Minimap bounds
  const minimapData = useMemo(() => computeMinimapData(visibleNodes), [visibleNodes]);

  const updateSelectedNodes = (patchFn) => {
    const next = nodes.map((n) => (selectedNodeIds.includes(n.id) ? patchFn(n) : n));
    commitGraph(next, edges);
  };

  return (
    <div style={styles.root}>
      <StudioTopBar
        onBack={onBack}
        editingTitle={editingTitle}
        setEditingTitle={setEditingTitle}
        titleDraft={titleDraft}
        setTitleDraft={setTitleDraft}
        onUpdateDoc={onUpdateDoc}
        doc={doc}
        saveStatus={saveStatus}
        aiOpen={aiOpen}
        setAiOpen={setAiOpen}
        wfRunning={wfRunning}
        wfLogs={wfLogs}
        nodes={nodes}
        edges={edges}
        createWorkflowDemoPreset={createWorkflowDemoPreset}
        commitGraph={commitGraph}
        zoomToBounds={zoomToBounds}
        handleRunWorkflow={handleRunWorkflow}
        splitMermaid={splitMermaid}
        setSplitMermaid={setSplitMermaid}
        setHistoryOpen={setHistoryOpen}
        activeBranch={activeBranch}
        onOpenTemplates={onOpenTemplates}
        fileInputRef={fileInputRef}
        handleImportFile={handleImportFile}
        setExportOpen={setExportOpen}
        setLiveModalOpen={setLiveModalOpen}
        liveRoomId={liveRoomId}
        livePeers={livePeers}
        setLeftOpen={setLeftOpen}
        setRightOpen={setRightOpen}
        theme={theme}
        onToggleTheme={onToggleTheme}
      />


      {/* MAIN 3-PANE BODY */}
      <div style={styles.workspace}>
        <StudioLeftSidebar
          leftOpen={leftOpen}
          isNarrow={isNarrow}
          leftTab={leftTab}
          setLeftTab={setLeftTab}
          shapeSearch={shapeSearch}
          setShapeSearch={setShapeSearch}
          addShapeAtCenter={addShapeAtCenter}
          layers={layers}
          onUpdateDoc={onUpdateDoc}
          nodes={nodes}
          edges={edges}
          commitGraph={commitGraph}
          diagramWarnings={diagramWarnings}
          findQuery={findQuery}
          setFindQuery={setFindQuery}
          replaceQuery={replaceQuery}
          setReplaceQuery={setReplaceQuery}
          setSelectedNodeIds={setSelectedNodeIds}
          zoomToBounds={zoomToBounds}
        />

        <StudioCanvas
          splitMermaid={splitMermaid}
          mermaidType={mermaidType}
          setMermaidType={setMermaidType}
          handleSyncCanvasToMermaid={handleSyncCanvasToMermaid}
          handleApplyMermaidToCanvas={handleApplyMermaidToCanvas}
          mermaidCode={mermaidCode}
          setMermaidCode={setMermaidCode}
          mermaidValidation={mermaidValidation}
          canvasRef={canvasRef}
          handleCanvasPointerDown={handleCanvasPointerDown}
          handleCanvasPointerMove={handleCanvasPointerMove}
          handleCanvasPointerUp={handleCanvasPointerUp}
          graphLocked={graphLocked}
          tool={tool}
          snapVal={snapVal}
          snapToGrid={snapToGrid}
          layers={layers}
          nodes={nodes}
          edges={edges}
          commitGraph={commitGraph}
          setSelectedNodeIds={setSelectedNodeIds}
          setSelectedEdgeId={setSelectedEdgeId}
          setInlineEdit={setInlineEdit}
          screenToCanvas={screenToCanvas}
          showGrid={showGrid}
          viewport={viewport}
          setViewport={setViewport}
          selectedNodeIds={selectedNodeIds}
          selectedEdgeId={selectedEdgeId}
          visibleNodes={visibleNodes}
          visibleNodeMap={visibleNodeMap}
          flowTrace={flowTrace}
          wfActiveNodeId={wfActiveNodeId}
          wfLogs={wfLogs}
          alignGuides={alignGuides}
          connecting={connecting}
          condRule={condRule}
          theme={theme}
          handleNodePointerDown={handleNodePointerDown}
          handlePortPointerDown={handlePortPointerDown}
          inlineEdit={inlineEdit}
          selectionBounds={selectionBounds}
          selectedNodes={selectedNodes}
          handleResizePointerDown={handleResizePointerDown}
          setTool={setTool}
          setConnectSourceId={setConnectSourceId}
          connectSourceId={connectSourceId}
          duplicateSelection={duplicateSelection}
          updateSelectedNodes={updateSelectedNodes}
          deleteSelection={deleteSelection}
          marquee={marquee}
          livePeers={livePeers}
          setGraphLocked={setGraphLocked}
          showCanvasToast={showCanvasToast}
          canvasToast={canvasToast}
          handleUndo={handleUndo}
          handleRedo={handleRedo}
          undoStack={undoStack}
          redoStack={redoStack}
          zoomToBounds={zoomToBounds}
          setShowGrid={setShowGrid}
          setSnapToGrid={setSnapToGrid}
          layoutMenuOpen={layoutMenuOpen}
          setLayoutMenuOpen={setLayoutMenuOpen}
          shortcutsOpen={shortcutsOpen}
          setShortcutsOpen={setShortcutsOpen}
          minimapData={minimapData}
        />

        <StudioPropertiesPanel
          rightOpen={rightOpen}
          isNarrow={isNarrow}
          selectedNodes={selectedNodes}
          selectedNodeIds={selectedNodeIds}
          setSelectedNodeIds={setSelectedNodeIds}
          selectedEdge={selectedEdge}
          nodes={nodes}
          edges={edges}
          layers={layers}
          activeBranch={activeBranch}
          onUpdateDoc={onUpdateDoc}
          condRule={condRule}
          setCondRule={setCondRule}
          graphLocked={graphLocked}
          updateSelectedNodes={updateSelectedNodes}
          commitGraph={commitGraph}
          groupSelection={groupSelection}
          ungroupSelection={ungroupSelection}
          duplicateSelection={duplicateSelection}
          deleteSelection={deleteSelection}
          alignSelectedNodes={alignSelectedNodes}
          distributeSelectedNodes={distributeSelectedNodes}
          setSelectedEdgeId={setSelectedEdgeId}
        />
      </div>

      {/* BRANCH & VERSION HISTORY DRAWER */}
      <BranchHistoryDrawer
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        doc={doc}
        activeBranch={activeBranch}
        onSwitchBranch={(id) => onUpdateDoc((prev) => switchActiveBranch(prev, id))}
        onCreateBranch={(name) => onUpdateDoc((prev) => createDuplicateBranch(prev, name))}
        onRenameBranch={(id, name) => onUpdateDoc((prev) => renameBranchById(prev, id, name))}
        onSaveSnapshot={(label) => onUpdateDoc((prev) => createBranchSnapshot(prev, label, false))}
        onRestoreSnapshot={(verId) => onUpdateDoc((prev) => restoreBranchSnapshot(prev, verId))}
      />

      <StudioModals
        liveModalOpen={liveModalOpen}
        setLiveModalOpen={setLiveModalOpen}
        liveRoomId={liveRoomId}
        liveSignaling={liveSignaling}
        liveSessionRef={liveSessionRef}
        liveLinkCopied={liveLinkCopied}
        setLiveLinkCopied={setLiveLinkCopied}
        liveName={liveName}
        setLiveName={setLiveName}
        livePeers={livePeers}
        leaveLiveRoom={leaveLiveRoom}
        joinLiveRoomById={joinLiveRoomById}
        generateRoomId={generateRoomId}
        liveJoinInput={liveJoinInput}
        setLiveJoinInput={setLiveJoinInput}
        extractRoomId={extractRoomId}
        aiOpen={aiOpen}
        setAiOpen={setAiOpen}
        aiMode={aiMode}
        setAiMode={setAiMode}
        aiInput={aiInput}
        setAiInput={setAiInput}
        aiLoading={aiLoading}
        aiError={aiError}
        aiSummary={aiSummary}
        aiHasKey={aiHasKey}
        onOpenSettings={onOpenSettings}
        handleRunAI={handleRunAI}
        exportOpen={exportOpen}
        setExportOpen={setExportOpen}
        exportTransparent={exportTransparent}
        setExportTransparent={setExportTransparent}
        exportScale={exportScale}
        setExportScale={setExportScale}
        exportBranding={exportBranding}
        setExportBranding={setExportBranding}
        saveExportBranding={saveExportBranding}
        doc={doc}
        nodes={nodes}
        edges={edges}
        theme={theme}
        mermaidType={mermaidType}
        generateDiagramSVG={generateDiagramSVG}
      />
    </div>
  );
}

