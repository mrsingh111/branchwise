import React from 'react';
import {
  Shapes,
  Layers,
  Search,
  Plus,
  Eye,
  EyeOff,
  Lock,
  Unlock,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { SHAPE_GROUPS } from './shapeCatalog';
import { makeId, updateActiveBranch } from '../storage/db';
import { studioStyles as styles } from './studioStyles';

export default function StudioLeftSidebar({
  leftOpen,
  isNarrow,
  leftTab,
  setLeftTab,
  shapeSearch,
  setShapeSearch,
  addShapeAtCenter,
  layers,
  onUpdateDoc,
  nodes,
  edges,
  commitGraph,
  diagramWarnings,
  findQuery,
  setFindQuery,
  replaceQuery,
  setReplaceQuery,
  setSelectedNodeIds,
  zoomToBounds,
}) {
  if (!leftOpen) return null;
  return (
    <>
        {/* LEFT SIDEBAR */}
        {leftOpen && (
          <aside
            style={{
              ...styles.leftSidebar,
              ...(isNarrow
                ? { position: 'absolute', left: 0, top: 0, bottom: 0, zIndex: 25, boxShadow: '8px 0 24px rgba(0,0,0,0.35)' }
                : {}),
            }}
          >
            <div style={styles.tabRow}>
              {[
                { id: 'shapes', label: 'Shapes', Icon: Shapes },
                { id: 'layers', label: 'Layers', Icon: Layers },
                { id: 'find', label: 'Find', Icon: Search },
              ].map(({ id, label, Icon }) => (
                <button
                  key={id}
                  onClick={() => setLeftTab(id)}
                  style={{
                    ...styles.tabBtn,
                    borderBottomColor: leftTab === id ? '#6E8AE6' : 'transparent',
                    color: leftTab === id ? 'var(--text)' : 'var(--muted)',
                  }}
                >
                  <Icon size={13} /> {label}
                </button>
              ))}
            </div>

            {leftTab === 'shapes' && (
              <div style={styles.sideScroll}>
                <div style={styles.searchBox}>
                  <Search size={13} color="var(--muted)" />
                  <input
                    value={shapeSearch}
                    onChange={(e) => setShapeSearch(e.target.value)}
                    placeholder="Search shapes..."
                    style={styles.searchInput}
                  />
                </div>
                {SHAPE_GROUPS.map((grp) => {
                  const items = grp.items.filter(
                    (it) => !shapeSearch.trim() || it.label.toLowerCase().includes(shapeSearch.toLowerCase())
                  );
                  if (!items.length) return null;
                  return (
                    <div key={grp.name} style={{ marginBottom: 14 }}>
                      <div style={styles.groupTitle}>{grp.name}</div>
                      <div style={styles.shapeGrid}>
                        {items.map((it) => (
                          <button
                            key={it.shape}
                            onClick={() => addShapeAtCenter(it)}
                            style={styles.shapeCard}
                            title={`Add ${it.label}`}
                          >
                            <span style={styles.shapePreview}>{it.shape.slice(0, 3).toUpperCase()}</span>
                            <span style={styles.shapeLabel}>{it.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {leftTab === 'layers' && (
              <div style={styles.sideScroll}>
                <button
                  onClick={() => {
                    const nl = { id: makeId('lyr'), name: `Layer ${layers.length + 1}`, visible: true, locked: false };
                    onUpdateDoc((prev) => updateActiveBranch(prev, { layers: [...layers, nl] }));
                  }}
                  style={styles.fullBtn}
                >
                  <Plus size={14} /> Add Layer
                </button>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 10 }}>
                  {layers.map((lyr) => (
                    <div key={lyr.id} style={styles.layerRow}>
                      <span style={{ flex: 1, fontSize: 12.5, fontWeight: 500, color: 'var(--text)' }}>{lyr.name}</span>
                      <button
                        style={styles.miniBtn}
                        onClick={() =>
                          onUpdateDoc((prev) =>
                            updateActiveBranch(prev, {
                              layers: layers.map((l) => (l.id === lyr.id ? { ...l, visible: !l.visible } : l)),
                            })
                          )
                        }
                        title="Toggle Visibility"
                      >
                        {lyr.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                      </button>
                      <button
                        style={styles.miniBtn}
                        onClick={() =>
                          onUpdateDoc((prev) =>
                            updateActiveBranch(prev, {
                              layers: layers.map((l) => (l.id === lyr.id ? { ...l, locked: !l.locked } : l)),
                            })
                          )
                        }
                        title="Toggle Layer Lock"
                      >
                        {lyr.locked ? <Lock size={13} /> : <Unlock size={13} />}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {leftTab === 'find' && (
              <div style={styles.sideScroll}>
                <div style={styles.groupTitle}>Find & Replace Labels</div>
                <input
                  value={findQuery}
                  onChange={(e) => setFindQuery(e.target.value)}
                  placeholder="Find label text..."
                  style={styles.propInput}
                />
                <input
                  value={replaceQuery}
                  onChange={(e) => setReplaceQuery(e.target.value)}
                  placeholder="Replace with..."
                  style={{ ...styles.propInput, marginTop: 6 }}
                />
                <button
                  onClick={() => {
                    if (!findQuery) return;
                    const next = nodes.map((n) => ({
                      ...n,
                      label: String(n.label || '').split(findQuery).join(replaceQuery),
                    }));
                    commitGraph(next, edges);
                  }}
                  style={{ ...styles.fullBtn, marginTop: 8 }}
                >
                  Replace All
                </button>

                <div style={{ ...styles.groupTitle, marginTop: 16 }}>
                  Matching Nodes ({nodes.filter((n) => !findQuery || n.label.toLowerCase().includes(findQuery.toLowerCase())).length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {nodes
                    .filter((n) => !findQuery || n.label.toLowerCase().includes(findQuery.toLowerCase()))
                    .map((n) => (
                      <button
                        key={n.id}
                        style={styles.findItem}
                        onClick={() => {
                          setSelectedNodeIds([n.id]);
                          zoomToBounds([n]);
                        }}
                      >
                        {n.label}
                      </button>
                    ))}
                </div>

                <div style={{ ...styles.groupTitle, marginTop: 18 }}>Diagram Validation</div>
                {diagramWarnings.length === 0 ? (
                  <div style={{ fontSize: 12, color: '#52A87A', display: 'flex', alignItems: 'center', gap: 6 }}>
                    <CheckCircle2 size={14} /> No structural warnings
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                    {diagramWarnings.map((w, i) => (
                      <div key={i} style={{ fontSize: 11.5, color: '#D49B38', display: 'flex', gap: 6 }}>
                        <AlertTriangle size={13} style={{ flexShrink: 0, marginTop: 2 }} />
                        <span>{w}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </aside>
        )}
    </>
  );
}
