import React from 'react';
import {
  Lock,
  Unlock,
  ArrowUp,
  ArrowDown,
  Group,
  Ungroup,
  Copy,
  Trash2,
  AlignLeft,
  AlignCenterHorizontal,
  AlignRight,
  AlignStartVertical,
  AlignCenterVertical,
  AlignEndVertical,
} from 'lucide-react';
import { COLOR_SWATCHES, computeNodeSizeForLabel } from './shapeCatalog';
import { makeId, updateActiveBranch } from '../storage/db';
import { studioStyles as styles } from './studioStyles';

export default function StudioPropertiesPanel({
  rightOpen,
  isNarrow,
  selectedNodes,
  selectedNodeIds,
  setSelectedNodeIds,
  selectedEdge,
  nodes,
  edges,
  layers,
  activeBranch,
  onUpdateDoc,
  condRule,
  setCondRule,
  graphLocked,
  updateSelectedNodes,
  commitGraph,
  groupSelection,
  ungroupSelection,
  duplicateSelection,
  deleteSelection,
  alignSelectedNodes,
  distributeSelectedNodes,
  setSelectedEdgeId,
}) {
  if (!rightOpen) return null;
  return (
    <>
        {/* RIGHT SIDEBAR: PROPERTIES */}
        {rightOpen && (
          <aside
            style={{
              ...styles.rightSidebar,
              ...(isNarrow
                ? { position: 'absolute', right: 0, top: 0, bottom: 0, zIndex: 25, boxShadow: '-8px 0 24px rgba(0,0,0,0.35)' }
                : {}),
            }}
          >
            <div style={styles.propHeader}>Properties</div>
            <div style={styles.sideScroll}>
              {selectedNodes.length > 0 ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    {graphLocked && (
                      <div
                        style={{
                          marginBottom: 8,
                          padding: '6px 8px',
                          borderRadius: 6,
                          background: 'rgba(229, 192, 123, 0.14)',
                          border: '1px solid rgba(229, 192, 123, 0.35)',
                          color: '#E5C07B',
                          fontSize: 11,
                          fontWeight: 600,
                        }}
                      >
                        Graph locked (press L to unlock)
                      </div>
                    )}
                    <div style={styles.groupTitle}>Selection ({selectedNodes.length} node{selectedNodes.length > 1 ? 's' : ''})</div>
                    <div style={styles.actionGrid}>
                      <button onClick={duplicateSelection} style={styles.miniTextBtn} title="Duplicate (Ctrl+D)">
                        <Copy size={12} /> Dup
                      </button>
                      <button
                        onClick={() => updateSelectedNodes((n) => ({ ...n, locked: !n.locked }))}
                        style={styles.miniTextBtn}
                      >
                        {selectedNodes[0].locked ? <Unlock size={12} /> : <Lock size={12} />}
                        {selectedNodes[0].locked ? 'Unlock' : 'Lock'}
                      </button>
                      <button onClick={deleteSelection} style={{ ...styles.miniTextBtn, color: '#E06C75' }}>
                        <Trash2 size={12} /> Del
                      </button>
                    </div>
                  </div>

                  {selectedNodes.length === 1 && (
                    <>
                      <div>
                        <div style={styles.groupTitle}>Label</div>
                        <input
                          value={selectedNodes[0].label}
                          onChange={(e) => {
                            const nextLabel = e.target.value;
                            updateSelectedNodes((n) => {
                              const sized = computeNodeSizeForLabel(
                                nextLabel,
                                n.shape,
                                n.w,
                                n.h,
                                n.fontSize || 13
                              );
                              return { ...n, label: nextLabel, w: sized.w, h: sized.h };
                            });
                          }}
                          style={styles.propInput}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <div>
                          <div style={styles.groupTitle}>X</div>
                          <input
                            type="number"
                            value={Math.round(selectedNodes[0].x)}
                            onChange={(e) => updateSelectedNodes((n) => ({ ...n, x: Number(e.target.value) || 0 }))}
                            style={styles.propInput}
                          />
                        </div>
                        <div>
                          <div style={styles.groupTitle}>Y</div>
                          <input
                            type="number"
                            value={Math.round(selectedNodes[0].y)}
                            onChange={(e) => updateSelectedNodes((n) => ({ ...n, y: Number(e.target.value) || 0 }))}
                            style={styles.propInput}
                          />
                        </div>
                        <div>
                          <div style={styles.groupTitle}>Width</div>
                          <input
                            type="number"
                            value={Math.round(selectedNodes[0].w)}
                            onChange={(e) => updateSelectedNodes((n) => ({ ...n, w: Math.max(40, Number(e.target.value) || 40) }))}
                            style={styles.propInput}
                          />
                        </div>
                        <div>
                          <div style={styles.groupTitle}>Height</div>
                          <input
                            type="number"
                            value={Math.round(selectedNodes[0].h)}
                            onChange={(e) => updateSelectedNodes((n) => ({ ...n, h: Math.max(30, Number(e.target.value) || 30) }))}
                            style={styles.propInput}
                          />
                        </div>
                      </div>

                      <div>
                        <div style={styles.groupTitle}>Connect To Node</div>
                        <select
                          value=""
                          onChange={(e) => {
                            const targetId = e.target.value;
                            if (!targetId) return;
                            const newEdge = {
                              id: makeId('e'),
                              source: selectedNodes[0].id,
                              target: targetId,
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
                          }}
                          style={styles.propInput}
                        >
                          <option value="">Choose target node...</option>
                          {nodes
                            .filter((n) => n.id !== selectedNodes[0].id && n.shape !== 'container')
                            .map((n) => (
                              <option key={n.id} value={n.id}>
                                → {n.label}
                              </option>
                            ))}
                        </select>
                      </div>

                      <div>
                        <div style={styles.groupTitle}>External Hyperlink</div>
                        <input
                          value={selectedNodes[0].metadata?.link || ''}
                          onChange={(e) =>
                            updateSelectedNodes((n) => ({ ...n, metadata: { ...(n.metadata || {}), link: e.target.value } }))
                          }
                          placeholder="https://..."
                          style={styles.propInput}
                        />
                      </div>
                    </>
                  )}

                  <div>
                    <div style={styles.groupTitle}>Color Style</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {COLOR_SWATCHES.map((sw) => (
                        <button
                          key={sw.name}
                          onClick={() => updateSelectedNodes((n) => ({ ...n, fill: sw.fill, stroke: sw.stroke }))}
                          title={sw.name}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            background: sw.fill || 'var(--surface-2)',
                            border: `2px solid ${sw.stroke || 'var(--border-strong)'}`,
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>

                  <div>
                    <div style={styles.groupTitle}>Layer & Order</div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        style={styles.miniTextBtn}
                        onClick={() => {
                          const rest = nodes.filter((n) => !selectedNodeIds.includes(n.id));
                          commitGraph([...rest, ...selectedNodes], edges);
                        }}
                      >
                        <ArrowUp size={12} /> Forward
                      </button>
                      <button
                        style={styles.miniTextBtn}
                        onClick={() => {
                          const rest = nodes.filter((n) => !selectedNodeIds.includes(n.id));
                          commitGraph([...selectedNodes, ...rest], edges);
                        }}
                      >
                        <ArrowDown size={12} /> Backward
                      </button>
                    </div>
                  </div>

                  {selectedNodes.length >= 2 && (
                    <div>
                      <div style={styles.groupTitle}>Group, Align & Distribute</div>
                      <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                        <button onClick={groupSelection} style={styles.miniTextBtn}>
                          <Group size={12} /> Group
                        </button>
                        <button onClick={ungroupSelection} style={styles.miniTextBtn}>
                          <Ungroup size={12} /> Ungroup
                        </button>
                      </div>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                        <button onClick={() => commitGraph(alignSelectedNodes(nodes, selectedNodeIds, 'left'), edges)} style={styles.miniBtn} title="Align Left">
                          <AlignLeft size={13} />
                        </button>
                        <button onClick={() => commitGraph(alignSelectedNodes(nodes, selectedNodeIds, 'center'), edges)} style={styles.miniBtn} title="Align Center">
                          <AlignCenterHorizontal size={13} />
                        </button>
                        <button onClick={() => commitGraph(alignSelectedNodes(nodes, selectedNodeIds, 'right'), edges)} style={styles.miniBtn} title="Align Right">
                          <AlignRight size={13} />
                        </button>
                        <button onClick={() => commitGraph(alignSelectedNodes(nodes, selectedNodeIds, 'top'), edges)} style={styles.miniBtn} title="Align Top">
                          <AlignStartVertical size={13} />
                        </button>
                        <button onClick={() => commitGraph(alignSelectedNodes(nodes, selectedNodeIds, 'middle'), edges)} style={styles.miniBtn} title="Align Middle">
                          <AlignCenterVertical size={13} />
                        </button>
                        <button onClick={() => commitGraph(alignSelectedNodes(nodes, selectedNodeIds, 'bottom'), edges)} style={styles.miniBtn} title="Align Bottom">
                          <AlignEndVertical size={13} />
                        </button>
                      </div>
                      {selectedNodes.length >= 3 && (
                        <div style={{ display: 'flex', gap: 6, marginTop: 6 }}>
                          <button onClick={() => commitGraph(distributeSelectedNodes(nodes, selectedNodeIds, 'horizontal'), edges)} style={styles.miniTextBtn}>
                            Dist H
                          </button>
                          <button onClick={() => commitGraph(distributeSelectedNodes(nodes, selectedNodeIds, 'vertical'), edges)} style={styles.miniTextBtn}>
                            Dist V
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : selectedEdge ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={styles.groupTitle}>Connector Properties</div>
                  <div>
                    <div style={styles.groupTitle}>Source Endpoint</div>
                    <select
                      value={selectedEdge.source}
                      onChange={(e) =>
                        commitGraph(
                          nodes,
                          edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, source: e.target.value } : ed))
                        )
                      }
                      style={styles.propInput}
                    >
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Target Endpoint</div>
                    <select
                      value={selectedEdge.target}
                      onChange={(e) =>
                        commitGraph(
                          nodes,
                          edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, target: e.target.value } : ed))
                        )
                      }
                      style={styles.propInput}
                    >
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Label</div>
                    <input
                      value={selectedEdge.label || ''}
                      onChange={(e) =>
                        commitGraph(
                          nodes,
                          edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, label: e.target.value } : ed))
                        )
                      }
                      style={styles.propInput}
                    />
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Connector Color</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {COLOR_SWATCHES.filter((s) => s.name !== 'Sticky Yellow').map((sw) => (
                        <button
                          key={`edge-${sw.name}`}
                          onClick={() =>
                            commitGraph(
                              nodes,
                              edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, stroke: sw.stroke } : ed))
                            )
                          }
                          title={sw.name}
                          style={{
                            width: 24,
                            height: 24,
                            borderRadius: 6,
                            background: sw.stroke || 'var(--surface-2)',
                            border:
                              (selectedEdge.stroke || '') === sw.stroke
                                ? '2px solid #fff'
                                : '1.5px solid var(--border-strong)',
                            cursor: 'pointer',
                          }}
                        />
                      ))}
                    </div>
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Routing</div>
                    <select
                      value={selectedEdge.routing || 'orthogonal'}
                      onChange={(e) =>
                        commitGraph(
                          nodes,
                          edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, routing: e.target.value } : ed))
                        )
                      }
                      style={styles.propInput}
                    >
                      <option value="orthogonal">Orthogonal</option>
                      <option value="straight">Straight</option>
                      <option value="curved">Curved</option>
                    </select>
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Line Style</div>
                    <select
                      value={selectedEdge.lineStyle || 'solid'}
                      onChange={(e) =>
                        commitGraph(
                          nodes,
                          edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, lineStyle: e.target.value } : ed))
                        )
                      }
                      style={styles.propInput}
                    >
                      <option value="solid">Solid</option>
                      <option value="dashed">Dashed</option>
                      <option value="thick">Thick</option>
                    </select>
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Arrowhead</div>
                    <select
                      value={selectedEdge.arrowEnd || 'arrow'}
                      onChange={(e) =>
                        commitGraph(
                          nodes,
                          edges.map((ed) => (ed.id === selectedEdge.id ? { ...ed, arrowEnd: e.target.value } : ed))
                        )
                      }
                      style={styles.propInput}
                    >
                      <option value="arrow">Arrow End</option>
                      <option value="none">No Arrow</option>
                    </select>
                  </div>
                  <button onClick={deleteSelection} style={{ ...styles.miniTextBtn, color: '#E06C75' }}>
                    <Trash2 size={12} /> Delete Connector
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                  <div>
                    <div style={styles.groupTitle}>Document Metadata</div>
                    <textarea
                      value={activeBranch?.metadata?.description || ''}
                      onChange={(e) =>
                        onUpdateDoc((prev) =>
                          updateActiveBranch(prev, {
                            metadata: { ...(activeBranch?.metadata || {}), description: e.target.value },
                          })
                        )
                      }
                      placeholder="Architecture notes or description..."
                      rows={3}
                      style={styles.propInput}
                    />
                  </div>
                  <div>
                    <div style={styles.groupTitle}>Conditional Highlight</div>
                    <input
                      value={condRule.keyword}
                      onChange={(e) => setCondRule({ ...condRule, keyword: e.target.value })}
                      placeholder="Highlight nodes containing..."
                      style={styles.propInput}
                    />
                  </div>
                  <div style={styles.tipsBox}>
                    <div style={{ fontWeight: 600, marginBottom: 6, color: 'var(--text)' }}>Quick Controls</div>
                    <div>• Click shape on left to add</div>
                    <div>• Drag port dot to connect</div>
                    <div>• Double-click to edit label</div>
                    <div>• Drag empty space for marquee</div>
                    <div>• Ctrl+Z / Ctrl+Y Undo/Redo</div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        )}
    </>
  );
}
