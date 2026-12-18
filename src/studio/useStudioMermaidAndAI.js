import { useMemo } from 'react';
import { autoLayoutNodes, parseMermaid, serializeToMermaid } from '../mermaid/mermaidEngine';
import { parseCsvToDiagram } from '../mermaid/csvImport';
import { validateAndNormalizeDiagramJson } from './importValidation';
import { generateDiagramWithAI, normalizeAiDiagram } from '../services/aiProvider';
import { updateActiveBranch } from '../storage/db';

/**
 * Encapsulates Mermaid split-screen sync/validation, AI diagram generation/modification,
 * and CSV/JSON/Mermaid file import for StudioEditor.
 */
export function useStudioMermaidAndAI({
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
}) {
  // Mermaid Split-Screen Validation & Sync (runs full parse so syntax/directive errors & warnings are never hidden)
  const mermaidValidation = useMemo(() => parseMermaid(mermaidCode), [mermaidCode]);

  const handleApplyMermaidToCanvas = () => {
    const parsed = parseMermaid(mermaidCode);
    if (parsed.nodes.length === 0 && !parsed.valid) return;
    commitGraph(parsed.nodes, parsed.edges);
    onUpdateDoc((prev) => updateActiveBranch(prev, { mermaidSource: mermaidCode }));
    setTimeout(() => zoomToBounds(parsed.nodes), 30);
  };

  const handleSyncCanvasToMermaid = () => {
    const generated = serializeToMermaid(nodes, edges, mermaidType, 'TD');
    setMermaidCode(generated);
    onUpdateDoc((prev) => updateActiveBranch(prev, { mermaidSource: generated }));
  };

  // AI diagram builder/editor (BYOK) — shares the mind-map module's provider settings.
  const aiHasKey = Boolean(
    settings?.apiKey?.trim() ||
      settings?.baseUrl?.includes('localhost') ||
      settings?.baseUrl?.includes('127.0.0.1')
  );

  const handleRunAI = async () => {
    const instruction = aiInput.trim();
    if (!instruction || aiLoading) return;
    setAiLoading(true);
    setAiError('');
    setAiSummary('');
    try {
      const result = await generateDiagramWithAI(instruction, settings, { mode: aiMode, nodes, edges });
      const normalized = normalizeAiDiagram(result);
      if (normalized.nodes.length === 0) throw new Error('The AI response contained no usable nodes.');

      let nextNodes = normalized.nodes;
      let nextEdges = normalized.edges;

      if (aiMode === 'build') {
        nextNodes = autoLayoutNodes(normalized.nodes, normalized.edges, 'TD');
      } else {
        // Modify keeps the current layout and only places genuinely new nodes.
        const byId = new Map(nodes.map((n) => [n.id, n]));
        const byLabel = new Map(nodes.map((n) => [n.label.trim().toLowerCase(), n]));
        const remap = new Map();
        const kept = [];
        const added = [];
        for (const n of normalized.nodes) {
          const keep = byId.get(n.id) || byLabel.get(n.label.trim().toLowerCase());
          if (keep) {
            remap.set(n.id, keep.id);
            kept.push({
              ...n,
              id: keep.id,
              x: keep.x,
              y: keep.y,
              w: keep.w,
              h: keep.h,
              fill: keep.fill,
              stroke: keep.stroke,
              textColor: keep.textColor,
            });
          } else {
            remap.set(n.id, n.id);
            added.push(n);
          }
        }
        const maxY = kept.length ? Math.max(...kept.map((n) => n.y + n.h)) : 140;
        const minX = kept.length ? Math.min(...kept.map((n) => n.x)) : 100;
        added.forEach((n, i) => {
          n.x = minX + (i % 4) * 230;
          n.y = maxY + 90 + Math.floor(i / 4) * 150;
        });
        nextNodes = [...kept, ...added];
        nextEdges = normalized.edges
          .map((e, i) => ({
            ...e,
            id: `ai_e${i + 1}`,
            source: remap.get(e.source) || e.source,
            target: remap.get(e.target) || e.target,
          }))
          .filter((e) => e.source !== e.target);
      }

      commitGraph(nextNodes, nextEdges);
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
      zoomToBounds(nextNodes);
      setAiSummary(result.summary || `Updated the canvas with ${nextNodes.length} nodes.`);
      setAiInput('');
    } catch (err) {
      setAiError(err?.message || 'AI request failed.');
    } finally {
      setAiLoading(false);
    }
  };

  // File Import (Mermaid / CSV / JSON)
  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const ext = file.name.split('.').pop()?.toLowerCase();
    try {
      if (ext === 'csv') {
        const { nodes: cn, edges: ce } = parseCsvToDiagram(text);
        commitGraph(cn, ce);
        zoomToBounds(cn);
      } else if (ext === 'json') {
        const { nodes: safeNodes, edges: safeEdges } = validateAndNormalizeDiagramJson(text);
        commitGraph(safeNodes, safeEdges);
        zoomToBounds(safeNodes);
      } else {
        setMermaidCode(text);
        setSplitMermaid(true);
        const parsed = parseMermaid(text);
        if (parsed.nodes.length) {
          commitGraph(parsed.nodes, parsed.edges);
          zoomToBounds(parsed.nodes);
        }
      }
    } catch (err) {
      alert(`Import failed: ${err.message}`);
    }
    e.target.value = '';
  };

  return {
    mermaidValidation,
    handleApplyMermaidToCanvas,
    handleSyncCanvasToMermaid,
    aiHasKey,
    handleRunAI,
    handleImportFile,
  };
}
