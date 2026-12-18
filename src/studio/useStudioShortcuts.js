import { useEffect } from 'react';
import { makeId } from '../storage/db';

/**
 * Attaches global keyboard shortcuts and mouse-wheel pan/zoom handlers for StudioEditor.
 */
export function useStudioShortcuts({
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
}) {
  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || inlineEdit) return;
      if (e.code === 'Space') {
        spaceHeldRef.current = true;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateSelection();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedNodes.length) setClipboard(JSON.parse(JSON.stringify(selectedNodes)));
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (!graphLocked && clipboard.length) {
          e.preventDefault();
          const pasted = clipboard.map((n) => ({ ...n, id: makeId('n'), x: n.x + 36, y: n.y + 36 }));
          commitGraph([...nodes, ...pasted], edges);
          setSelectedNodeIds(pasted.map((p) => p.id));
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'g') {
        e.preventDefault();
        if (e.shiftKey) ungroupSelection();
        else groupSelection();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedNodeIds(visibleNodes.map((n) => n.id));
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelection();
      } else if (e.key === '?') {
        e.preventDefault();
        setShortcutsOpen((s) => !s);
      } else if (e.key === 'Escape' && shortcutsOpen) {
        setShortcutsOpen(false);
      } else if (!e.ctrlKey && !e.metaKey && !e.altKey && e.key.toLowerCase() === 'l') {
        e.preventDefault();
        setGraphLocked((g) => {
          const next = !g;
          showCanvasToast(next ? 'Graph locked (read-only)' : 'Graph unlocked');
          return next;
        });
      }
    };
    const onKeyUp = (e) => {
      if (e.code === 'Space') spaceHeldRef.current = false;
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    inlineEdit,
    graphLocked,
    handleUndo,
    handleRedo,
    duplicateSelection,
    selectedNodes,
    clipboard,
    nodes,
    edges,
    commitGraph,
    groupSelection,
    ungroupSelection,
    visibleNodes,
    deleteSelection,
    shortcutsOpen,
    setShortcutsOpen,
    setGraphLocked,
    setClipboard,
    setSelectedNodeIds,
    showCanvasToast,
    spaceHeldRef,
  ]);

  // Smooth mouse-wheel panning & Ctrl/Cmd+wheel (or trackpad pinch) zooming
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return;
    const onWheel = (e) => {
      e.preventDefault();
      // Normalize delta across pixel (0), line (1), and page (2) wheel modes
      const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
      const dx = e.deltaX * scale;
      const dy = e.deltaY * scale;

      if (e.ctrlKey || e.metaKey) {
        const rect = el.getBoundingClientRect();
        const mx = e.clientX - rect.left;
        const my = e.clientY - rect.top;
        const clamped = Math.max(-120, Math.min(120, dy));
        const factor = Math.exp(-clamped * 0.0022);
        setViewport((v) => {
          const nextZoom = Math.max(0.2, Math.min(2.5, v.zoom * factor));
          const cx = (mx - v.x) / v.zoom;
          const cy = (my - v.y) / v.zoom;
          return {
            zoom: nextZoom,
            x: mx - cx * nextZoom,
            y: my - cy * nextZoom,
          };
        });
      } else {
        const panX = e.shiftKey && dx === 0 ? dy : dx;
        const panY = e.shiftKey && dx === 0 ? 0 : dy;
        setViewport((v) => ({
          ...v,
          x: v.x - panX,
          y: v.y - panY,
        }));
      }
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [canvasRef, setViewport]);
}
