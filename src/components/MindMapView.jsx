import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Link2,
  Database,
  Cog,
  GitFork,
  Lock,
} from 'lucide-react';
import { askAboutMap, editMapWithAI, expandNodeWithAI, synthesizeNodes } from '../services/aiProvider';

import { CANVAS_W, CANVAS_H, CX, CY, computeMindMapLayout } from './mindMapLayout';
import { exportMindMapMarkdown, exportMindMapSvg, exportMindMapPng, copyMindMapMermaid } from './mindMapExport';
import MindMapTopBar from './MindMapTopBar';
import MindMapWires from './MindMapWires';
import MindMapCards from './MindMapCards';
import MindMapBottomBar from './MindMapBottomBar';
import { mindMapStyles as styles } from './mindMapStyles';

export default function MindMapView({
  map,
  settings,
  theme,
  onToggleTheme,
  onUpdateMap,
  onBack,
  onOpenQuiz,
  onOpenSettings,
}) {
  const [expandedBranches, setExpandedBranches] = useState(() => new Set());
  const [selectedNode, setSelectedNode] = useState(null); // { branch, node, isBranch }
  const [highlightedIds, setHighlightedIds] = useState(new Set());
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // Responsive initial zoom so all 6 branches fit cleanly on mobile screens
  const isMobile = typeof window !== 'undefined' && window.innerWidth < 640;
  const defaultZoom = isMobile ? 0.44 : 0.82;

  // Pan & zoom
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(defaultZoom);
  const draggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0 });

  // Ask about this map
  const [askInput, setAskInput] = useState('');
  const [askLoading, setAskLoading] = useState(false);
  const [askHistory, setAskHistory] = useState([]);
  const [latestReply, setLatestReply] = useState(null);
  const [deepLoading, setDeepLoading] = useState(false);

  // Spatial Active Recall & Mastery
  const [recallMode, setRecallMode] = useState(false);
  const [revealedIds, setRevealedIds] = useState(() => new Set());

  // Cross-Node Synthesis
  const [linkMode, setLinkMode] = useState(false);
  const [linkSource, setLinkSource] = useState(null);
  const [linkLoading, setLinkLoading] = useState(false);
  const [activeLink, setActiveLink] = useState(null);

  // Layout switcher & draggable node offsets
  const [layoutMode, setLayoutMode] = useState('radial'); // 'radial' | 'tree' | 'org'
  const [nodeOffsets, setNodeOffsets] = useState({});
  const nodeDragRef = useRef({ active: false, id: null, startX: 0, startY: 0, origDx: 0, origDy: 0, moved: false });

  // Undo stack, inline editing, lock, and Ask vs Edit mode
  const [mapLocked, setMapLocked] = useState(false);
  const [undoStack, setUndoStack] = useState([]);
  const [barMode, setBarMode] = useState('ask'); // 'ask' | 'edit'
  const [editingNode, setEditingNode] = useState(null); // { id, text, isBranch, branchId }
  const [exportMenuOpen, setExportMenuOpen] = useState(false);
  const [copiedMermaid, setCopiedMermaid] = useState(false);
  const [presentIdx, setPresentIdx] = useState(null); // null | 0..branches.length-1

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || editingNode) return;
      if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setMapLocked((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [editingNode]);

  const commitMapUpdate = (nextMap) => {
    if (mapLocked) return;
    setUndoStack((prev) => [...prev.slice(-14), map]);
    onUpdateMap(nextMap);
  };

  const handleUndo = () => {
    if (mapLocked || undoStack.length === 0) return;
    const prev = undoStack[undoStack.length - 1];
    setUndoStack((s) => s.slice(0, -1));
    onUpdateMap(prev);
  };

  const layout = useMemo(
    () => computeMindMapLayout({ branches: map.branches, expandedBranches, layoutMode, nodeOffsets }),
    [map.branches, expandedBranches, layoutMode, nodeOffsets]
  );

  const nodeCoords = useMemo(() => {
    const coords = {};
    layout.forEach((b) => {
      coords[b.branch.id] = { x: b.bx, y: b.by };
      b.childPositions.forEach((cp) => {
        coords[cp.id] = { x: cp.x, y: cp.y };
      });
    });
    return coords;
  }, [layout]);

  const masteredSet = useMemo(() => new Set(map.masteredNodeIds || []), [map.masteredNodeIds]);
  const reviewSet = useMemo(() => new Set(map.reviewNodeIds || []), [map.reviewNodeIds]);

  const setNodeMastery = (nodeId, status) => {
    const mastered = new Set(map.masteredNodeIds || []);
    const review = new Set(map.reviewNodeIds || []);
    mastered.delete(nodeId);
    review.delete(nodeId);
    if (status === 'mastered') mastered.add(nodeId);
    if (status === 'review') review.add(nodeId);
    onUpdateMap({
      ...map,
      masteredNodeIds: Array.from(mastered),
      reviewNodeIds: Array.from(review),
    });
  };

  const handleNodeInteraction = async (branch, node, isBranch) => {
    if (linkMode) {
      if (!linkSource) {
        setLinkSource(node);
        return;
      }
      if (linkSource.id === node.id) return;
      setLinkLoading(true);
      try {
        const newLink = await synthesizeNodes(map, linkSource, node, settings);
        onUpdateMap({
          ...map,
          crossLinks: [...(map.crossLinks || []), newLink],
        });
        setActiveLink(newLink);
      } catch (err) {
        alert(err.message);
      } finally {
        setLinkLoading(false);
        setLinkMode(false);
        setLinkSource(null);
      }
      return;
    }

    if (recallMode) {
      setRevealedIds((prev) => new Set(prev).add(node.id));
    }
    setSelectedNode({ branch, node, isBranch });
  };

  const markBranchExplored = (branchId) => {
    const existing = new Set(map.exploredBranchIds || []);
    if (!existing.has(branchId)) {
      existing.add(branchId);
      onUpdateMap({ ...map, exploredBranchIds: Array.from(existing) });
    }
  };

  const toggleBranch = (branch, bx, by) => {
    const willExpand = !expandedBranches.has(branch.id);
    setExpandedBranches((prev) => {
      const next = new Set(prev);
      if (next.has(branch.id)) next.delete(branch.id);
      else next.add(branch.id);
      return next;
    });
    markBranchExplored(branch.id);
    setSelectedNode({ branch, node: branch, isBranch: true });

    // Gently pan toward the expanded branch so its sub-tree + explanations are in view
    if (willExpand) {
      setPan({
        x: Math.round((CX - bx) * zoom * 0.72),
        y: Math.round((CY - by) * zoom * 0.72),
      });
    }
  };

  const handleGoDeeper = async () => {
    if (!selectedNode || deepLoading) return;
    setDeepLoading(true);
    try {
      const newChildren = await expandNodeWithAI(
        map,
        selectedNode.branch,
        selectedNode.node,
        settings
      );
      const updatedBranches = map.branches.map((b) => {
        if (b.id !== selectedNode.branch.id) return b;
        return { ...b, children: [...(b.children || []), ...newChildren] };
      });
      onUpdateMap({ ...map, branches: updatedBranches });
      setExpandedBranches((prev) => new Set(prev).add(selectedNode.branch.id));
    } catch (err) {
      alert(err.message);
    } finally {
      setDeepLoading(false);
    }
  };

  const addNodeInline = (branchId, label = 'New idea') => {
    const newId = `n-${Math.random().toString(36).slice(2, 7)}`;
    const targetBranch = map.branches.find((b) => b.id === branchId) || map.branches[0];
    if (!targetBranch) return;
    const newChild = { id: newId, label, summary: 'Double-click or use Go Deeper to expand.', shape: 'card' };
    const updated = {
      ...map,
      branches: map.branches.map((b) =>
        b.id === targetBranch.id ? { ...b, children: [...(b.children || []), newChild] } : b
      ),
    };
    commitMapUpdate(updated);
    setExpandedBranches((prev) => new Set(prev).add(targetBranch.id));
    setSelectedNode({ branch: targetBranch, node: newChild, isBranch: false });
    setEditingNode({ id: newId, text: label, isBranch: false, branchId: targetBranch.id });
  };

  const deleteNodeById = (nodeId, isBranch) => {
    if (isBranch) {
      if (map.branches.length <= 1) return;
      commitMapUpdate({
        ...map,
        branches: map.branches.filter((b) => b.id !== nodeId),
      });
    } else {
      commitMapUpdate({
        ...map,
        branches: map.branches.map((b) => ({
          ...b,
          children: (b.children || []).filter((c) => c.id !== nodeId),
        })),
      });
    }
    setSelectedNode(null);
  };

  const saveInlineEdit = () => {
    if (!editingNode) return;
    const trimmed = editingNode.text.trim();
    if (trimmed) {
      if (editingNode.id === 'root') {
        commitMapUpdate({ ...map, title: trimmed });
      } else if (editingNode.isBranch) {
        commitMapUpdate({
          ...map,
          branches: map.branches.map((b) => (b.id === editingNode.id ? { ...b, label: trimmed } : b)),
        });
      } else {
        commitMapUpdate({
          ...map,
          branches: map.branches.map((b) => ({
            ...b,
            children: (b.children || []).map((c) => (c.id === editingNode.id ? { ...c, label: trimmed } : c)),
          })),
        });
      }
    }
    setEditingNode(null);
  };

  const setNodeShape = (nodeId, isBranch, shape) => {
    if (isBranch) {
      commitMapUpdate({
        ...map,
        branches: map.branches.map((b) => (b.id === nodeId ? { ...b, shape } : b)),
      });
    } else {
      commitMapUpdate({
        ...map,
        branches: map.branches.map((b) => ({
          ...b,
          children: (b.children || []).map((c) => (c.id === nodeId ? { ...c, shape } : c)),
        })),
      });
    }
    setSelectedNode((prev) => (prev ? { ...prev, node: { ...prev.node, shape } } : null));
  };

  useEffect(() => {
    const onKeyDown = (e) => {
      if (editingNode) return;
      const tag = e.target?.tagName || document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        handleUndo();
        return;
      }
      if (!selectedNode) return;
      if (e.key === 'Tab') {
        e.preventDefault();
        addNodeInline(selectedNode.branch.id, 'New sub-idea');
      } else if (e.key === 'Enter' && !selectedNode.isBranch) {
        e.preventDefault();
        addNodeInline(selectedNode.branch.id, 'Sibling idea');
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteNodeById(selectedNode.node.id, selectedNode.isBranch);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleAsk = async (e) => {
    e.preventDefault();
    const q = askInput.trim();
    if (!q || askLoading) return;
    setAskLoading(true);
    setAskInput('');
    try {
      if (barMode === 'edit') {
        const res = await editMapWithAI(map, q, settings);
        let nextBranches = [...map.branches];
        const newExpanded = new Set(expandedBranches);

        (res.operations || []).forEach((op) => {
          if (op.type === 'addBranch') {
            const bid = `b-${Math.random().toString(36).slice(2, 6)}`;
            nextBranches.push({
              id: bid,
              label: op.label || 'New branch',
              colorIdx: nextBranches.length % 6,
              shape: op.shape || 'card',
              summary: op.summary || '',
              children: (op.children || []).map((c, ci) => ({
                id: `${bid}-${ci + 1}`,
                label: c.label || 'Idea',
                summary: c.summary || '',
                shape: c.shape || 'card',
              })),
            });
            newExpanded.add(bid);
          } else if (op.type === 'addChild') {
            const targetId = op.parentBranchId || nextBranches[0]?.id;
            nextBranches = nextBranches.map((b) =>
              b.id === targetId
                ? {
                    ...b,
                    children: [
                      ...(b.children || []),
                      {
                        id: `${b.id}-${Math.random().toString(36).slice(2, 6)}`,
                        label: op.label || 'New idea',
                        summary: op.summary || '',
                        shape: op.shape || 'card',
                      },
                    ],
                  }
                : b
            );
            newExpanded.add(targetId);
          } else if (op.type === 'renameNode') {
            nextBranches = nextBranches.map((b) =>
              b.id === op.nodeId
                ? { ...b, label: op.label || b.label, summary: op.summary ?? b.summary }
                : {
                    ...b,
                    children: (b.children || []).map((c) =>
                      c.id === op.nodeId ? { ...c, label: op.label || c.label, summary: op.summary ?? c.summary } : c
                    ),
                  }
            );
          } else if (op.type === 'deleteNode') {
            nextBranches = nextBranches
              .filter((b) => b.id !== op.nodeId)
              .map((b) => ({ ...b, children: (b.children || []).filter((c) => c.id !== op.nodeId) }));
          } else if (op.type === 'deleteByLabel') {
            const needle = (op.label || '').toLowerCase();
            nextBranches = nextBranches
              .filter((b) => !b.label.toLowerCase().includes(needle))
              .map((b) => ({
                ...b,
                children: (b.children || []).filter((c) => !c.label.toLowerCase().includes(needle)),
              }));
          }
        });

        commitMapUpdate({ ...map, branches: nextBranches });
        setExpandedBranches(newExpanded);
        setLatestReply({ question: `Edit: ${q}`, answer: res.summary, referencedNodeIds: [], suggestedNodes: [] });
        return;
      }

      const res = await askAboutMap(map, q, askHistory, settings);
      setAskHistory((prev) => [
        ...prev,
        { role: 'user', text: q },
        { role: 'assistant', text: res.answer },
      ]);
      setLatestReply({ question: q, ...res });
      if (res.referencedNodeIds?.length) {
        setHighlightedIds(new Set(res.referencedNodeIds));
        setExpandedBranches((prev) => {
          const next = new Set(prev);
          map.branches.forEach((b) => {
            if (
              res.referencedNodeIds.includes(b.id) ||
              b.children?.some((c) => res.referencedNodeIds.includes(c.id))
            ) {
              next.add(b.id);
            }
          });
          return next;
        });
      }
    } catch (err) {
      setLatestReply({
        question: q,
        answer: `⚠️ ${err.message}`,
        referencedNodeIds: [],
        suggestedNodes: [],
      });
    } finally {
      setAskLoading(false);
    }
  };

  const addSuggestedNode = (suggestion) => {
    const targetBranchId = suggestion.parentBranchId || map.branches[0]?.id;
    const newId = `ai-${Math.random().toString(36).slice(2, 7)}`;
    const updatedBranches = map.branches.map((b) => {
      if (b.id !== targetBranchId) return b;
      return {
        ...b,
        children: [
          ...(b.children || []),
          { id: newId, label: suggestion.label, summary: suggestion.summary },
        ],
      };
    });
    onUpdateMap({ ...map, branches: updatedBranches });
    setExpandedBranches((prev) => new Set(prev).add(targetBranchId));
    setHighlightedIds(new Set([newId]));
    setLatestReply((prev) =>
      prev
        ? {
            ...prev,
            suggestedNodes: prev.suggestedNodes.filter((s) => s !== suggestion),
          }
        : null
    );
  };

  const focusNodeById = (id) => {
    setHighlightedIds(new Set([id]));
    for (const item of layout) {
      if (item.branch.id === id) {
        setExpandedBranches((prev) => new Set(prev).add(item.branch.id));
        setSelectedNode({ branch: item.branch, node: item.branch, isBranch: true });
        setPan({
          x: Math.round((CX - item.bx) * zoom * 0.7),
          y: Math.round((CY - item.by) * zoom * 0.7),
        });
        return;
      }
      const child = item.branch.children?.find((c) => c.id === id);
      if (child) {
        setExpandedBranches((prev) => new Set(prev).add(item.branch.id));
        setSelectedNode({ branch: item.branch, node: child, isBranch: false });
        setPan({
          x: Math.round((CX - item.bx) * zoom * 0.7),
          y: Math.round((CY - item.by) * zoom * 0.7),
        });
        return;
      }
    }
  };

  const rootBaseX = layoutMode === 'tree' ? CX - 120 : CX;
  const rootBaseY = layoutMode === 'org' ? CY - 180 : CY;
  const rootOff = nodeOffsets['root'] || { dx: 0, dy: 0 };
  const rootX = rootBaseX + rootOff.dx;
  const rootY = rootBaseY + rootOff.dy;

  const exportMarkdown = () => exportMindMapMarkdown(map);
  const exportSvgDiagram = () => { exportMindMapSvg({ map, layout, rootX, rootY }); setExportMenuOpen(false); };
  const exportPngDiagram = () => { exportMindMapPng({ map, layout, rootX, rootY }); setExportMenuOpen(false); };
  const copyMermaid = async () => {
    if (await copyMindMapMermaid(map)) {
      setCopiedMermaid(true);
      setTimeout(() => setCopiedMermaid(false), 1800);
    }
    setExportMenuOpen(false);
  };

  const goToPresentSlide = (idx) => {
    const clamped = Math.max(0, Math.min(map.branches.length - 1, idx));
    setPresentIdx(clamped);
    const item = layout[clamped];
    if (item) {
      setExpandedBranches((prev) => new Set(prev).add(item.branch.id));
      markBranchExplored(item.branch.id);
      setPan({
        x: Math.round((CX - item.bx) * zoom * 0.72),
        y: Math.round((CY - item.by) * zoom * 0.72),
      });
    }
  };

  const startNodeDrag = (e, id) => {
    e.stopPropagation();
    if (mapLocked) return;
    const cur = nodeOffsets[id] || { dx: 0, dy: 0 };
    nodeDragRef.current = {
      active: true,
      id,
      startX: e.clientX,
      startY: e.clientY,
      origDx: cur.dx,
      origDy: cur.dy,
      moved: false,
    };
  };

  const onPointerDown = (e) => {
    if (e.target.closest('button') || e.target.closest('[data-node]')) return;
    draggingRef.current = true;
    dragStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };
  const onPointerMove = (e) => {
    if (nodeDragRef.current.active) {
      const dxScreen = e.clientX - nodeDragRef.current.startX;
      const dyScreen = e.clientY - nodeDragRef.current.startY;
      if (Math.hypot(dxScreen, dyScreen) > 4) nodeDragRef.current.moved = true;
      const id = nodeDragRef.current.id;
      setNodeOffsets((prev) => ({
        ...prev,
        [id]: {
          dx: nodeDragRef.current.origDx + dxScreen / zoom,
          dy: nodeDragRef.current.origDy + dyScreen / zoom,
        },
      }));
      return;
    }
    if (!draggingRef.current) return;
    setPan({
      x: e.clientX - dragStartRef.current.x,
      y: e.clientY - dragStartRef.current.y,
    });
  };
  const onPointerUp = () => {
    draggingRef.current = false;
    if (nodeDragRef.current.active) {
      setTimeout(() => {
        nodeDragRef.current.active = false;
      }, 0);
    }
  };

  const exploredCount = (map.exploredBranchIds || []).length;
  const searchLower = searchQuery.trim().toLowerCase();

  return (
    <div
      className="blueprint-grid"
      style={styles.container}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onWheel={(e) => {
        if (e.target.closest('[data-scrollable]')) return;
        const delta = e.deltaY > 0 ? -0.06 : 0.06;
        setZoom((z) => Math.min(1.6, Math.max(0.38, +(z + delta).toFixed(2))));
      }}
    >
      {mapLocked && (
        <div
          className="no-print"
          style={{
            position: 'fixed',
            top: isMobile ? 62 : 70,
            left: '50%',
            transform: 'translateX(-50%)',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '5px 12px',
            borderRadius: 999,
            background: 'rgba(229, 192, 123, 0.16)',
            border: '1px solid rgba(229, 192, 123, 0.45)',
            color: '#E5C07B',
            fontSize: 12,
            fontWeight: 600,
            backdropFilter: 'blur(8px)',
            zIndex: 25,
          }}
        >
          <Lock size={13} />
          <span>Map locked · Pan & zoom active</span>
          <button
            type="button"
            onClick={() => setMapLocked(false)}
            style={{
              background: 'rgba(229, 192, 123, 0.22)',
              border: '1px solid rgba(229, 192, 123, 0.5)',
              color: '#E5C07B',
              borderRadius: 999,
              padding: '2px 8px',
              fontSize: 11,
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            Unlock (L)
          </button>
        </div>
      )}

      <MindMapTopBar
        map={map}
        isMobile={isMobile}
        exploredCount={exploredCount}
        masteredSet={masteredSet}
        undoStack={undoStack}
        handleUndo={handleUndo}
        onBack={onBack}
        onOpenQuiz={onOpenQuiz}
        exportMenuOpen={exportMenuOpen}
        setExportMenuOpen={setExportMenuOpen}
        copiedMermaid={copiedMermaid}
        exportPngDiagram={exportPngDiagram}
        exportSvgDiagram={exportSvgDiagram}
        exportMarkdown={exportMarkdown}
        copyMermaid={copyMermaid}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onOpenSettings={onOpenSettings}
        linkMode={linkMode}
        setLinkMode={setLinkMode}
        linkLoading={linkLoading}
        linkSource={linkSource}
        setLinkSource={setLinkSource}
        searchOpen={searchOpen}
        setSearchOpen={setSearchOpen}
        searchQuery={searchQuery}
        setSearchQuery={setSearchQuery}
      />

      {/* Radial 3-Level Mind Map Canvas */}
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: CANVAS_W,
          height: CANVAS_H,
          transform: `translate(calc(-50% + ${pan.x}px), calc(-50% + ${pan.y}px)) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: draggingRef.current ? 'none' : 'transform 0.2s ease-out',
          userSelect: 'none',
        }}
      >
        <MindMapWires
          layout={layout}
          rootX={rootX}
          rootY={rootY}
          map={map}
          nodeCoords={nodeCoords}
        />
        {/* Central Topic Node */}
        <div
          data-node
          onPointerDown={(e) => startNodeDrag(e, 'root')}
          onDoubleClick={(e) => {
            e.stopPropagation();
            if (mapLocked) return;
            setEditingNode({ id: 'root', text: map.title, isBranch: false, branchId: null });
          }}
          onClick={() => {
            if (!nodeDragRef.current.moved) setSelectedNode(null);
          }}
          style={{
            ...styles.centerNode,
            left: rootX,
            top: rootY,
          }}
        >
          {editingNode?.id === 'root' ? (
            <input
              autoFocus
              value={editingNode.text}
              onChange={(e) => setEditingNode({ ...editingNode, text: e.target.value })}
              onBlur={saveInlineEdit}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') saveInlineEdit();
                if (e.key === 'Escape') setEditingNode(null);
              }}
              style={styles.inlineInput}
            />
          ) : (
            map.title
          )}
        </div>

        {/* Level 1 Branch Cards, Level 2 Sub-Branch Pills, Level 3 Leaf Explanations */}
        {layout.map(({ branch, bx, by, color, isExpanded, childPositions }) => {
          const isMatched =
            searchLower && branch.label.toLowerCase().includes(searchLower);
          const isHighlighted = highlightedIds.has(branch.id) || isMatched;
          const isExplored = (map.exploredBranchIds || []).includes(branch.id);
          const bShape = branch.shape || 'card';

          return (
            <React.Fragment key={branch.id}>
              {/* Level 1: Architectural Branch Card with left accent stripe */}
              <div
                data-node
                className="ml-node"
                onPointerDown={(e) => startNodeDrag(e, branch.id)}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  if (mapLocked) return;
                  setEditingNode({ id: branch.id, text: branch.label, isBranch: true, branchId: branch.id });
                }}
                onClick={() => {
                  if (nodeDragRef.current.moved) return;
                  if (linkMode) {
                    handleNodeInteraction(branch, branch, true);
                  } else {
                    toggleBranch(branch, bx, by);
                  }
                }}
                style={{
                  ...styles.branchNode,
                  left: bx,
                  top: by,
                  background: 'var(--surface)',
                  color: 'var(--text)',
                  border: bShape === 'decision' ? `1.5px dashed ${color.accent}` : '1px solid var(--border)',
                  borderLeft: `4px solid ${color.accent}`,
                  borderRadius: bShape === 'process' ? 3 : bShape === 'store' ? '14px 14px 4px 4px' : 12,
                  maxWidth: isExpanded ? 275 : 230,
                  padding: isExpanded ? '13px 17px' : '11px 18px',
                  boxShadow: isHighlighted
                    ? `0 0 0 2px ${color.accent}, 0 12px 28px var(--shadow)`
                    : '0 8px 22px var(--shadow)',
                }}
              >
                {editingNode?.id === branch.id ? (
                  <input
                    autoFocus
                    value={editingNode.text}
                    onChange={(e) => setEditingNode({ ...editingNode, text: e.target.value })}
                    onBlur={saveInlineEdit}
                    onKeyDown={(e) => {
                      e.stopPropagation();
                      if (e.key === 'Enter') saveInlineEdit();
                      if (e.key === 'Escape') setEditingNode(null);
                    }}
                    style={styles.inlineInput}
                  />
                ) : (
                  <div style={{ fontWeight: 600, fontSize: 15, lineHeight: 1.32, display: 'flex', alignItems: 'center', gap: 8 }}>
                    {bShape === 'process' && <Cog size={17} color={color.accent} style={{ flexShrink: 0 }} />}
                    {bShape === 'decision' && <GitFork size={17} color={color.accent} style={{ flexShrink: 0 }} />}
                    {bShape === 'store' && <Database size={17} color={color.accent} style={{ flexShrink: 0 }} />}
                    <span>{branch.label}</span>
                  </div>
                )}
                {isExpanded && branch.summary && (
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 400,
                      lineHeight: 1.45,
                      marginTop: 7,
                      color: 'var(--text-soft)',
                    }}
                  >
                    {branch.summary}
                  </div>
                )}
                <span
                  style={{
                    ...styles.badge,
                    background: isExplored ? color.accent : 'var(--surface-2)',
                    color: isExplored ? '#FFFFFF' : color.accent,
                    borderColor: color.accent,
                  }}
                >
                  {isExpanded ? '−' : `+${branch.children?.length || 0}`}
                </span>
              </div>

              {/* Level 2 Sub-Nodes + Level 3 Callout Explanations */}
              {childPositions.map((cp) => {
                const cMatch =
                  searchLower &&
                  (cp.label.toLowerCase().includes(searchLower) ||
                    cp.summary?.toLowerCase().includes(searchLower));
                const cHigh = highlightedIds.has(cp.id) || cMatch || linkSource?.id === cp.id;
                const isBlurred = recallMode && !revealedIds.has(cp.id) && !masteredSet.has(cp.id);
                const isMastered = masteredSet.has(cp.id);
                const isReview = reviewSet.has(cp.id);
                return (
                  <React.Fragment key={cp.id}>
                    <div
                      data-node
                      className="ml-node"
                      onPointerDown={(e) => startNodeDrag(e, cp.id)}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (mapLocked) return;
                        setEditingNode({ id: cp.id, text: cp.label, isBranch: false, branchId: branch.id });
                      }}
                      onClick={() => {
                        if (!nodeDragRef.current.moved) handleNodeInteraction(branch, cp, false);
                      }}
                      style={{
                        ...styles.childNode,
                        left: cp.x,
                        top: cp.y,
                        borderRadius: cp.shape === 'process' ? 3 : cp.shape === 'store' ? '12px 12px 4px 4px' : 8,
                        borderStyle: cp.shape === 'decision' ? 'dashed' : 'solid',
                        borderColor: isMastered
                          ? '#52A87A'
                          : isReview
                          ? '#D49B38'
                          : cHigh
                          ? color.accent
                          : 'var(--border)',
                        boxShadow: cHigh
                          ? `0 0 0 2px ${color.accent}, 0 8px 20px var(--shadow)`
                          : '0 6px 16px var(--shadow)',
                      }}
                    >
                      <span
                        style={{
                          width: 7,
                          height: 7,
                          borderRadius: 999,
                          background: isMastered ? '#52A87A' : isReview ? '#D49B38' : color.accent,
                          flexShrink: 0,
                        }}
                      />
                      {cp.shape === 'process' && <Cog size={16} color={color.accent} style={{ flexShrink: 0 }} />}
                      {cp.shape === 'decision' && <GitFork size={16} color={color.accent} style={{ flexShrink: 0 }} />}
                      {cp.shape === 'store' && <Database size={16} color={color.accent} style={{ flexShrink: 0 }} />}
                      {editingNode?.id === cp.id ? (
                        <input
                          autoFocus
                          value={editingNode.text}
                          onChange={(e) => setEditingNode({ ...editingNode, text: e.target.value })}
                          onBlur={saveInlineEdit}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter') saveInlineEdit();
                            if (e.key === 'Escape') setEditingNode(null);
                          }}
                          style={styles.inlineInput}
                        />
                      ) : (
                        <span style={{ filter: isBlurred ? 'blur(5px)' : 'none', transition: 'filter 0.2s ease' }}>
                          {cp.label}
                        </span>
                      )}
                    </div>

                    {/* Level 3: Callout explanation card right on the canvas */}
                    {cp.summary && (
                      <div
                        data-node
                        onPointerDown={(e) => startNodeDrag(e, `leaf-${cp.id}`)}
                        onClick={() => {
                          if (!nodeDragRef.current.moved) handleNodeInteraction(branch, cp, false);
                        }}
                        style={{
                          ...styles.leafText,
                          left: cp.lx,
                          top: cp.ly,
                          borderLeft: `2.5px solid ${color.accent}`,
                        }}
                      >
                        <div style={{ filter: isBlurred ? 'blur(5px)' : 'none', transition: 'filter 0.2s ease' }}>
                          {cp.summary}
                        </div>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </React.Fragment>
          );
        })}

        {/* Cross-Node Synthesis Badges */}
        {(map.crossLinks || []).map((link) => {
          const a = nodeCoords[link.fromId];
          const b = nodeCoords[link.toId];
          if (!a || !b) return null;
          const mx = (a.x + b.x) / 2;
          const my = (a.y + b.y) / 2 - 24;
          return (
            <button
              key={link.id}
              data-node
              onClick={() => setActiveLink(link)}
              style={{ ...styles.linkBadge, left: mx, top: my }}
              title={`${link.fromLabel} ↔ ${link.toLabel}`}
            >
              <Link2 size={11} />
              <span>Synthesis</span>
            </button>
          );
        })}
      </div>

      <MindMapCards
        isMobile={isMobile}
        selectedNode={selectedNode}
        setSelectedNode={setSelectedNode}
        setNodeShape={setNodeShape}
        addNodeInline={addNodeInline}
        setEditingNode={setEditingNode}
        deleteNodeById={deleteNodeById}
        handleGoDeeper={handleGoDeeper}
        deepLoading={deepLoading}
        masteredSet={masteredSet}
        reviewSet={reviewSet}
        setNodeMastery={setNodeMastery}
        setLinkSource={setLinkSource}
        setLinkMode={setLinkMode}
        activeLink={activeLink}
        onUpdateMap={onUpdateMap}
        setActiveLink={setActiveLink}
        latestReply={latestReply}
        setLatestReply={setLatestReply}
        focusNodeById={focusNodeById}
        addSuggestedNode={addSuggestedNode}
        presentIdx={presentIdx}
        setPresentIdx={setPresentIdx}
        map={map}
        goToPresentSlide={goToPresentSlide}
      />

      <MindMapBottomBar
        defaultZoom={defaultZoom}
        setZoom={setZoom}
        setPan={setPan}
        setSearchOpen={setSearchOpen}
        recallMode={recallMode}
        setRecallMode={setRecallMode}
        setRevealedIds={setRevealedIds}
        linkMode={linkMode}
        setLinkMode={setLinkMode}
        setLinkSource={setLinkSource}
        layoutMode={layoutMode}
        setLayoutMode={setLayoutMode}
        setNodeOffsets={setNodeOffsets}
        mapLocked={mapLocked}
        setMapLocked={setMapLocked}
        presentIdx={presentIdx}
        setPresentIdx={setPresentIdx}
        goToPresentSlide={goToPresentSlide}
        expandedBranches={expandedBranches}
        setExpandedBranches={setExpandedBranches}
        map={map}
        barMode={barMode}
        setBarMode={setBarMode}
        askInput={askInput}
        setAskInput={setAskInput}
        askLoading={askLoading}
        handleAsk={handleAsk}
      />
    </div>
  );
}

