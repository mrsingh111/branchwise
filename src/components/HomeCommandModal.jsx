import React from 'react';
import { Search } from 'lucide-react';
import { homeStyles as styles } from './homeStyles';

export default function HomeCommandModal({
  cmdOpen,
  setCmdOpen,
  cmdQuery,
  setCmdQuery,
  cmdIndex,
  setCmdIndex,
  cmdItems,
  cmdInputRef,
}) {
  if (!cmdOpen) return null;
  return (
    <>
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
    </>
  );
}
