// ErrorBoundary.jsx — catches render errors so one bad view can't whitescreen the app.
// React class component: function components cannot be error boundaries.
// The fallback uses the app's CSS vars with hard-coded fallbacks, so it renders
// correctly even when theming itself failed.
//
// Props:
//   title         - heading shown in the fallback (default: "Something went wrong").
//   resetLabel    - label of the reset button (default: "Try again").
//   onReset       - called after the boundary resets; use it to navigate away
//                   from the crashing view (e.g. back to Home).
//   onError       - called with (error, errorInfo) when an error is caught.
//   showDataReset - when true, also offer "Clear saved data & reload", the
//                   escape hatch for a crash that happens on every load
//                   (e.g. a stored document that always crashes the renderer).

import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null, errorInfo: null, copied: false };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    if (typeof this.props.onError === 'function') {
      try {
        this.props.onError(error, errorInfo);
      } catch {
        // The error reporter must never crash the boundary itself.
      }
    }
    console.error('Branchwise caught a render error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    this.setState({ error: null, errorInfo: null, copied: false });
    if (typeof this.props.onReset === 'function') {
      try {
        this.props.onReset();
      } catch {
        // Ignore: the reset handler runs after the boundary has recovered.
      }
    }
  };

  handleCopyDetails = () => {
    const { error, errorInfo } = this.state;
    const details = [
      error ? `${error.name}: ${error.message}` : '',
      error && error.stack ? error.stack : '',
      errorInfo && errorInfo.componentStack ? `Component stack:${errorInfo.componentStack}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const done = () => this.setState({ copied: true });

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(details).then(done, done);
    } else {
      // Fallback for browsers without the async clipboard API.
      const ta = document.createElement('textarea');
      ta.value = details;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } catch {
        // Ignore: copying is best-effort here.
      }
      document.body.removeChild(ta);
      done();
    }
  };

  handleResetData = () => {
    const confirmed = window.confirm(
      'This clears all Branchwise data stored in this browser (diagrams, mind maps, ' +
        'theme and AI settings) and reloads the app. Only use this if the app keeps ' +
        'crashing on every load.\n\nAre you sure?'
    );
    if (!confirmed) return;

    const keys = [
      'branchwise_saved_maps_v1',
      'branchwise_theme_v1',
      'branchwise_deleted_ids_v1',
      'branchwise_recent_templates_v1',
      'branchwise_ai_settings_v1',
    ];
    keys.forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // Ignore: the key is either already gone or storage is blocked.
      }
    });

    try {
      const req = indexedDB.deleteDatabase('branchwise_db');
      req.onsuccess = () => window.location.reload();
      req.onerror = () => window.location.reload();
      req.onblocked = () => window.location.reload();
    } catch {
      window.location.reload();
    }
  };

  render() {
    const { error, copied } = this.state;
    const { children, title, resetLabel, showDataReset } = this.props;
    if (!error) return children;

    return (
      <div style={styles.wrap} role="alert">
        <div style={styles.card}>
          <h1 style={styles.title}>{title || 'Something went wrong'}</h1>
          <p style={styles.text}>
            Branchwise hit an error and couldn&rsquo;t show this screen. Your documents are stored
            on this device &mdash; nothing was deleted.
          </p>
          {error.message && <p style={styles.errorText}>{error.message}</p>}
          <div style={styles.buttons}>
            <button type="button" onClick={this.handleReload} style={styles.primary}>
              Reload the app
            </button>
            <button type="button" onClick={this.handleReset} style={styles.secondary}>
              {resetLabel || 'Try again'}
            </button>
            <button type="button" onClick={this.handleCopyDetails} style={styles.secondary}>
              {copied ? 'Copied!' : 'Copy error details'}
            </button>
          </div>
          {showDataReset && (
            <button type="button" onClick={this.handleResetData} style={styles.danger}>
              Clear saved data &amp; reload
            </button>
          )}
          {showDataReset && (
            <p style={styles.hint}>
              If the crash happens on every load, use &ldquo;Clear saved data &amp; reload&rdquo; &mdash;
              it wipes the stored documents that may be causing it.
            </p>
          )}
        </div>
      </div>
    );
  }
}

const styles = {
  wrap: {
    minHeight: '100vh',
    display: 'grid',
    placeItems: 'center',
    padding: 24,
    background: 'var(--bg, #0F1115)',
    color: 'var(--text, #F2F4F8)',
    fontFamily: 'system-ui, -apple-system, "Segoe UI", sans-serif',
    boxSizing: 'border-box',
  },
  card: {
    width: 'min(520px, 100%)',
    padding: 28,
    borderRadius: 12,
    border: '1px solid var(--border-strong, #2A2F3A)',
    background: 'var(--surface, #171A21)',
    boxShadow: '0 12px 40px rgba(0, 0, 0, 0.35)',
    boxSizing: 'border-box',
  },
  title: { fontSize: 20, lineHeight: 1.3, margin: '0 0 10px' },
  text: {
    fontSize: 14,
    lineHeight: 1.55,
    margin: '0 0 12px',
    color: 'var(--text-soft, #B6BCC8)',
  },
  errorText: {
    fontSize: 13,
    lineHeight: 1.5,
    margin: '0 0 16px',
    padding: '10px 12px',
    borderRadius: 8,
    background: 'rgba(224, 108, 117, 0.12)',
    border: '1px solid rgba(224, 108, 117, 0.4)',
    color: '#F0A8AD',
    wordBreak: 'break-word',
  },
  buttons: { display: 'flex', flexWrap: 'wrap', gap: 10 },
  primary: {
    border: 'none',
    borderRadius: 8,
    padding: '10px 16px',
    fontSize: 14,
    fontWeight: 600,
    cursor: 'pointer',
    background: 'var(--accent, #F2F4F8)',
    color: 'var(--accent-inv, #0F1115)',
  },
  secondary: {
    border: '1px solid var(--border-strong, #2A2F3A)',
    borderRadius: 8,
    padding: '10px 16px',
    fontSize: 14,
    cursor: 'pointer',
    background: 'transparent',
    color: 'var(--text, #F2F4F8)',
  },
  danger: {
    marginTop: 14,
    border: 'none',
    background: 'transparent',
    color: '#E06C75',
    fontSize: 13,
    cursor: 'pointer',
    padding: 0,
    textDecoration: 'underline',
  },
  hint: {
    fontSize: 12,
    lineHeight: 1.5,
    color: 'var(--muted, #7C8494)',
    margin: '14px 0 0',
  },
};
