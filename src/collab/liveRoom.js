// liveRoom.js — Zero-backend real-time collaboration via Yjs + WebRTC (Trystero)
// + BroadcastChannel for instant same-browser multi-tab sync.

import * as Y from 'yjs';
import { joinRoom, getRelaySockets } from 'trystero';
import { sanitizeColor, sanitizeFontSize, sanitizeNumber } from '../studio/sanitizeSvg.js';
import { sanitizeExternalUrl } from '../studio/importValidation.js';

const APP_ID = 'branchwise-live-v1';
const PEER_COLORS = ['#6E8AE6', '#52A87A', '#E06C75', '#D49B38', '#C084FC', '#38BDF8', '#FB923C'];

export const NOSTR_RELAYS = [
  'wss://nos.lol',
  'wss://nostr.mom',
  'wss://relay.primal.net',
  'wss://relay.snort.social',
];

export function buildIceConfig(env = typeof import.meta !== 'undefined' ? import.meta.env : {}) {
  const iceServers = [{ urls: 'stun:stun.l.google.com:19302' }];
  if (env?.VITE_TURN_URL) {
    iceServers.push({
      urls: env.VITE_TURN_URL,
      ...(env.VITE_TURN_USER ? { username: env.VITE_TURN_USER } : {}),
      ...(env.VITE_TURN_PASS ? { credential: env.VITE_TURN_PASS } : {}),
    });
  }
  return { iceServers };
}

export function generateRoomId() {
  const chars = 'abcdefghjkmnpqrstuvwxyz23456789';
  let id = '';
  for (let i = 0; i < 8; i += 1) {
    id += chars[Math.floor(Math.random() * chars.length)];
  }
  return id;
}

export function extractRoomId(input) {
  const trimmed = String(input || '').trim();
  if (!trimmed) return '';
  try {
    if (trimmed.includes('://') || trimmed.includes('room=')) {
      const url = new URL(trimmed.startsWith('http') ? trimmed : `https://example.com/?${trimmed.replace(/^\?/, '')}`);
      const fromParam = url.searchParams.get('room');
      if (fromParam) return fromParam.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
    }
  } catch {
    // Fall through to plain ID normalization
  }
  return trimmed.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32);
}

function stableEquals(a, b) {
  return JSON.stringify(a) === JSON.stringify(b);
}

export function applyGraphToYDoc(yDoc, { title, nodes = [], edges = [] }, origin = 'local') {
  yDoc.transact(() => {
    const yMeta = yDoc.getMap('meta');
    const yNodes = yDoc.getMap('nodes');
    const yEdges = yDoc.getMap('edges');

    if (typeof title === 'string' && yMeta.get('title') !== title) {
      yMeta.set('title', title);
    }

    const nextOrder = nodes.map((n) => n.id);
    if (!stableEquals(yMeta.get('nodeOrder'), nextOrder)) {
      yMeta.set('nodeOrder', nextOrder);
    }

    const nodeIds = new Set(nextOrder);
    for (const existingId of Array.from(yNodes.keys())) {
      if (!nodeIds.has(existingId)) yNodes.delete(existingId);
    }
    for (const n of nodes) {
      const cur = yNodes.get(n.id);
      if (!cur || !stableEquals(cur, n)) {
        yNodes.set(n.id, JSON.parse(JSON.stringify(n)));
      }
    }

    const nextEdgeOrder = edges.map((e) => e.id);
    if (!stableEquals(yMeta.get('edgeOrder'), nextEdgeOrder)) {
      yMeta.set('edgeOrder', nextEdgeOrder);
    }

    const edgeIds = new Set(nextEdgeOrder);
    for (const existingId of Array.from(yEdges.keys())) {
      if (!edgeIds.has(existingId)) yEdges.delete(existingId);
    }
    for (const e of edges) {
      const cur = yEdges.get(e.id);
      if (!cur || !stableEquals(cur, e)) {
        yEdges.set(e.id, JSON.parse(JSON.stringify(e)));
      }
    }
  }, origin);
}

function sanitizeRemoteNode(n, idx) {
  if (!n || typeof n !== 'object') return null;
  const fallbackFill = n.shape === 'container' ? 'rgba(110,138,230,0.05)' : undefined;
  const safeMeta =
    n.metadata && typeof n.metadata === 'object' && !Array.isArray(n.metadata)
      ? {
          ...(typeof n.metadata.link === 'string' ? { link: sanitizeExternalUrl(n.metadata.link) } : {}),
          ...(Array.isArray(n.metadata.members)
            ? { members: n.metadata.members.filter((m) => typeof m === 'string').slice(0, 20) }
            : {}),
          ...(Array.isArray(n.metadata.columns)
            ? { columns: n.metadata.columns.filter((c) => typeof c === 'string').slice(0, 20) }
            : {}),
        }
      : {};
  return {
    id: String(n.id || `peer_n_${idx}`).slice(0, 64),
    label: String(n.label ?? 'Node').slice(0, 200),
    shape: String(n.shape || 'rect').slice(0, 32),
    x: n.x != null && typeof n.x !== 'boolean' && Number.isFinite(Number(n.x)) ? Number(n.x) : 100,
    y: n.y != null && typeof n.y !== 'boolean' && Number.isFinite(Number(n.y)) ? Number(n.y) : 100,
    w: sanitizeNumber(n.w, 160, 40, 2000),
    h: sanitizeNumber(n.h, 64, 30, 2000),
    fill: n.fill == null ? fallbackFill : sanitizeColor(n.fill, fallbackFill),
    stroke: n.stroke == null ? undefined : sanitizeColor(n.stroke, undefined),
    textColor: n.textColor == null ? undefined : sanitizeColor(n.textColor, undefined),
    fontSize: n.fontSize == null ? 13 : sanitizeFontSize(n.fontSize, 13),
    layerId: typeof n.layerId === 'string' ? n.layerId.slice(0, 64) : 'layer_default',
    locked: Boolean(n.locked),
    groupId: typeof n.groupId === 'string' ? n.groupId.slice(0, 64) : null,
    metadata: safeMeta,
  };
}

function sanitizeRemoteEdge(e, nodeIds, idx) {
  if (!e || typeof e !== 'object') return null;
  const source = String(e.source || '').slice(0, 64);
  const target = String(e.target || '').slice(0, 64);
  if (!nodeIds.has(source) || !nodeIds.has(target)) return null;
  return {
    id: String(e.id || `peer_e_${idx}`).slice(0, 64),
    source,
    target,
    label: typeof e.label === 'string' ? e.label.slice(0, 200) : '',
    routing: ['orthogonal', 'straight', 'curved'].includes(e.routing) ? e.routing : 'orthogonal',
    lineStyle: e.lineStyle === 'dashed' ? 'dashed' : 'solid',
    arrowEnd: e.arrowEnd === 'none' ? 'none' : 'arrow',
    arrowStart: e.arrowStart === 'arrow' ? 'arrow' : 'none',
    stroke: e.stroke == null ? undefined : sanitizeColor(e.stroke, undefined),
    strokeWidth: e.strokeWidth == null ? 2 : sanitizeNumber(e.strokeWidth, 2, 0.5, 10),
    layerId: typeof e.layerId === 'string' ? e.layerId.slice(0, 64) : 'layer_default',
  };
}

export function extractGraphFromYDoc(yDoc) {
  const yMeta = yDoc.getMap('meta');
  const yNodes = yDoc.getMap('nodes');
  const yEdges = yDoc.getMap('edges');

  const nodeOrder = Array.isArray(yMeta.get('nodeOrder')) ? yMeta.get('nodeOrder') : [];
  const edgeOrder = Array.isArray(yMeta.get('edgeOrder')) ? yMeta.get('edgeOrder') : [];

  const rawNodes = [];
  const seenNodes = new Set();
  for (const id of nodeOrder) {
    const n = yNodes.get(id);
    if (n) {
      rawNodes.push(n);
      seenNodes.add(id);
    }
  }
  for (const [id, n] of yNodes.entries()) {
    if (!seenNodes.has(id)) rawNodes.push(n);
  }

  const nodes = rawNodes
    .slice(0, 500)
    .map((n, idx) => sanitizeRemoteNode(n, idx))
    .filter(Boolean);
  const nodeIds = new Set(nodes.map((n) => n.id));

  const rawEdges = [];
  const seenEdges = new Set();
  for (const id of edgeOrder) {
    const e = yEdges.get(id);
    if (e) {
      rawEdges.push(e);
      seenEdges.add(id);
    }
  }
  for (const [id, e] of yEdges.entries()) {
    if (!seenEdges.has(id)) rawEdges.push(e);
  }

  const edges = rawEdges
    .slice(0, 1000)
    .map((e, idx) => sanitizeRemoteEdge(e, nodeIds, idx))
    .filter(Boolean);

  const rawTitle = yMeta.get('title');
  return {
    title: typeof rawTitle === 'string' ? rawTitle.slice(0, 120) : undefined,
    nodes,
    edges,
  };
}

export function createLiveRoomSession(roomId, initialGraph, options = {}) {
  const cleanRoomId = extractRoomId(roomId);
  if (!cleanRoomId) throw new Error('Invalid room ID.');

  const selfId = `p_${Math.random().toString(36).slice(2, 9)}`;
  const selfColor = options.color || PEER_COLORS[Math.floor(Math.random() * PEER_COLORS.length)];
  let selfName = options.name || `User ${Math.floor(100 + Math.random() * 899)}`;

  const yDoc = new Y.Doc();
  if (initialGraph && (initialGraph.nodes?.length || initialGraph.edges?.length)) {
    applyGraphToYDoc(yDoc, initialGraph, 'init');
  }

  const peers = new Map(); // stable user id (data.id || peerKey) -> { id, name, color, x, y, lastSeen }
  const rtcPeerToStableId = new Map(); // trystero peerId -> stable user id
  let destroyed = false;
  let rtcRoom = null;
  let sendRtcUpdate = null;
  let sendRtcPresence = null;
  let bc = null;
  let signalingState = 'connecting'; // 'connecting' | 'connected' | 'unreachable'
  let relayPollTimer = null;
  let presenceTimer = null;

  const updateSignalingState = (next) => {
    if (destroyed || next === signalingState) return;
    signalingState = next;
    options.onSignalingChange?.(next);
  };

  const iceConfig = options.rtcConfig || buildIceConfig();
  const hasTurn = Boolean(iceConfig.iceServers?.some((s) => String(s.urls || '').startsWith('turn:')));

  const notifyPeers = () => {
    if (destroyed) return;
    options.onPeersChange?.(Array.from(peers.values()));
  };

  // Remote updates -> React state
  yDoc.on('update', (update, origin) => {
    if (destroyed) return;
    if (origin === 'remote') {
      options.onRemoteGraph?.(extractGraphFromYDoc(yDoc));
      return;
    }
    if (origin === 'local') {
      const payload = Array.from(update);
      try {
        sendRtcUpdate?.(payload);
      } catch {
        // Ignore transient WebRTC send failures
      }
      try {
        bc?.postMessage({ type: 'update', sender: selfId, update: payload });
      } catch {
        // Ignore BroadcastChannel errors
      }
    }
  });

  const handleIncomingUpdate = (arr) => {
    if (destroyed || !arr) return;
    try {
      Y.applyUpdate(yDoc, new Uint8Array(arr), 'remote');
    } catch {
      // Ignore malformed update packets
    }
  };

  const handleIncomingPresence = (peerKey, data) => {
    if (destroyed || !data || data.id === selfId) return;
    const stableId = String(data.id || peerKey || '');
    if (!stableId) return;
    if (peerKey && data.id) rtcPeerToStableId.set(peerKey, stableId);
    if (data.leaving) {
      peers.delete(stableId);
      notifyPeers();
      return;
    }
    peers.set(stableId, {
      id: stableId,
      name: String(data.name || 'Guest').slice(0, 24),
      color: sanitizeColor(data.color, '#6E8AE6'),
      x: Number.isFinite(data.x) ? data.x : null,
      y: Number.isFinite(data.y) ? data.y : null,
      lastSeen: Date.now(),
    });
    notifyPeers();
  };

  // 1. BroadcastChannel for instant same-browser multi-tab collaboration
  if (typeof BroadcastChannel !== 'undefined') {
    try {
      bc = new BroadcastChannel(`branchwise-room-${cleanRoomId}`);
      bc.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg || msg.sender === selfId) return;
        if (msg.type === 'hello') {
          handleIncomingPresence(msg.sender, { id: msg.sender, name: msg.name, color: msg.color });
          const full = Array.from(Y.encodeStateAsUpdate(yDoc));
          bc.postMessage({ type: 'sync', sender: selfId, target: msg.sender, update: full });
          bc.postMessage({ type: 'presence', sender: selfId, id: selfId, name: selfName, color: selfColor });
        } else if (msg.type === 'sync' && (!msg.target || msg.target === selfId)) {
          handleIncomingUpdate(msg.update);
        } else if (msg.type === 'update') {
          handleIncomingUpdate(msg.update);
        } else if (msg.type === 'presence') {
          handleIncomingPresence(msg.sender, msg);
        }
      };
      bc.postMessage({ type: 'hello', sender: selfId, name: selfName, color: selfColor });
    } catch {
      bc = null;
    }
  }

  // 2. WebRTC via Trystero for cross-device internet collaboration
  const joinFn = options.joinRoomFn || joinRoom;
  const getSocketsFn = options.getRelaySocketsFn || getRelaySockets;
  try {
    rtcRoom = joinFn(
      {
        appId: APP_ID,
        relayConfig: {
          urls: options.relayUrls || NOSTR_RELAYS,
          redundancy: 3,
          warnOnRelayFailure: true,
        },
        rtcConfig: iceConfig,
      },
      cleanRoomId
    );
    // Trystero >= 0.27 returns an action object ({ send, onMessage, ... }),
    // not the legacy [send, receive] tuple.
    const updateAction = rtcRoom.makeAction('yupdate');
    const presenceAction = rtcRoom.makeAction('presence');

    const sendTo = (action, data, targetPeerId) => {
      try {
        const sent = action.send(data, targetPeerId ? { target: targetPeerId } : undefined);
        if (sent && typeof sent.catch === 'function') sent.catch(() => {});
      } catch {
        // Ignore send failures for departed peers.
      }
    };

    sendRtcUpdate = (data, targetPeerId) => sendTo(updateAction, data, targetPeerId);
    sendRtcPresence = (data, targetPeerId) => sendTo(presenceAction, data, targetPeerId);

    updateAction.onMessage((data) => handleIncomingUpdate(data));
    presenceAction.onMessage((data, meta) => handleIncomingPresence(meta?.peerId, data));

    rtcRoom.onPeerJoin(() => {
      updateSignalingState('connected');
      try {
        const full = Array.from(Y.encodeStateAsUpdate(yDoc));
        // Broadcast instead of targeting: trystero's `target` expects a userId,
        // while onPeerJoin gives a per-tab peerId.
        sendRtcUpdate(full);
        sendRtcPresence({ id: selfId, name: selfName, color: selfColor });
      } catch {
        // Ignore peer handshake errors
      }
    });

    rtcRoom.onPeerLeave((peerId) => {
      const stableId = rtcPeerToStableId.get(peerId) || peerId;
      rtcPeerToStableId.delete(peerId);
      if (peers.delete(stableId)) notifyPeers();
    });

    if (typeof rtcRoom.onError === 'function') {
      rtcRoom.onError((err) => {
        if (err?.code === 'relay-failed') {
          updateSignalingState('unreachable');
        }
      });
    }

    const inspectRelays = () => {
      if (destroyed) return;
      try {
        const sockets = getSocketsFn?.() || {};
        const values = Object.values(sockets);
        if (values.some((s) => s && s.readyState === 1)) {
          updateSignalingState('connected');
        } else if (values.length > 0 && values.every((s) => s && s.readyState >= 2)) {
          updateSignalingState('unreachable');
        }
      } catch {
        // Ignore socket inspection errors
      }
    };
    inspectRelays();
    relayPollTimer = setInterval(inspectRelays, 1500);
  } catch (err) {
    console.warn('[liveRoom] WebRTC signaling unavailable, using same-browser sync only:', err);
    updateSignalingState('unreachable');
  }

  let lastCursorSent = 0;
  const broadcastPresence = (cursor = null) => {
    if (destroyed) return;
    const now = Date.now();
    if (cursor && now - lastCursorSent < 45) return;
    if (cursor) lastCursorSent = now;
    const payload = {
      id: selfId,
      name: selfName,
      color: selfColor,
      ...(cursor ? { x: cursor.x, y: cursor.y } : {}),
    };
    try {
      sendRtcPresence?.(payload);
    } catch {
      // Ignore
    }
    try {
      bc?.postMessage({ type: 'presence', sender: selfId, ...payload });
    } catch {
      // Ignore
    }
  };

  // Peers only send presence on join, rename or cursor move, so prune stale peers after 30s
  presenceTimer = setInterval(() => {
    if (destroyed) return;
    const now = Date.now();
    let changed = false;
    peers.forEach((peer, key) => {
      if (now - (peer.lastSeen || 0) > 30000) {
        peers.delete(key);
        changed = true;
      }
    });
    if (changed) notifyPeers();
    broadcastPresence();
  }, 12000);

  return {
    roomId: cleanRoomId,
    selfId,
    selfColor,
    hasTurn,
    getSignalingState: () => signalingState,
    getSelfName: () => selfName,
    setSelfName: (nextName) => {
      const clean = String(nextName || '').trim().slice(0, 24);
      if (clean) {
        selfName = clean;
        broadcastPresence();
      }
    },
    pushLocalGraph: (graph) => {
      if (destroyed) return;
      applyGraphToYDoc(yDoc, graph, 'local');
    },
    sendCursor: (x, y) => broadcastPresence({ x, y }),
    destroy: () => {
      if (destroyed) return;
      destroyed = true;
      if (relayPollTimer) clearInterval(relayPollTimer);
      if (presenceTimer) clearInterval(presenceTimer);
      try {
        sendRtcPresence?.({ id: selfId, leaving: true });
      } catch {
        // Ignore
      }
      try {
        bc?.postMessage({ type: 'presence', sender: selfId, id: selfId, leaving: true });
        bc?.close();
      } catch {
        // Ignore
      }
      try {
        rtcRoom?.leave();
      } catch {
        // Ignore
      }
      yDoc.destroy();
    },
  };
}
