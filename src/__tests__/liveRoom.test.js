import { describe, it, expect, vi } from 'vitest';
import * as Y from 'yjs';
import {
  NOSTR_RELAYS,
  buildIceConfig,
  generateRoomId,
  extractRoomId,
  applyGraphToYDoc,
  extractGraphFromYDoc,
  createLiveRoomSession,
} from '../collab/liveRoom.js';

describe('Live Room (Yjs CRDT + Room ID helpers)', () => {
  it('generates valid 8-char room IDs and parses room IDs from URLs or codes', () => {
    const id = generateRoomId();
    expect(id).toMatch(/^[a-z0-9]{8}$/);
    expect(extractRoomId('https://mrsingh111.github.io/branchwise/?room=abc123xy')).toBe('abc123xy');
    expect(extractRoomId('?room=team_42')).toBe('team_42');
    expect(extractRoomId('  my-room-1  ')).toBe('my-room-1');
    expect(extractRoomId('')).toBe('');
  });

  it('syncs nodes, edges, and title between two Y.Doc instances without losing concurrent edits', () => {
    const docA = new Y.Doc();
    const docB = new Y.Doc();

    // User A creates initial diagram
    applyGraphToYDoc(docA, {
      title: 'Shared Flow',
      nodes: [{ id: 'n1', label: 'Start', x: 100, y: 100, w: 140, h: 56 }],
      edges: [],
    });

    // Sync A -> B
    Y.applyUpdate(docB, Y.encodeStateAsUpdate(docA), 'remote');
    expect(extractGraphFromYDoc(docB).title).toBe('Shared Flow');
    expect(extractGraphFromYDoc(docB).nodes).toHaveLength(1);

    // User B adds n2 and an edge, syncs B -> A
    const stateB = extractGraphFromYDoc(docB);
    applyGraphToYDoc(docB, {
      title: stateB.title,
      nodes: [...stateB.nodes, { id: 'n2', label: 'Process', x: 320, y: 100, w: 140, h: 56 }],
      edges: [{ id: 'e1', source: 'n1', target: 'n2', label: 'next' }],
    });

    Y.applyUpdate(docA, Y.encodeStateAsUpdate(docB), 'remote');
    const finalA = extractGraphFromYDoc(docA);
    expect(finalA.nodes.map((n) => n.id)).toEqual(['n1', 'n2']);
    expect(finalA.edges).toHaveLength(1);
    expect(finalA.edges[0].label).toBe('next');
  });

  it('sanitizes malicious remote peer nodes and edges extracted from Y.Doc', () => {
    const doc = new Y.Doc();
    applyGraphToYDoc(doc, {
      title: 'Peer Test',
      nodes: [
        {
          id: 'evil',
          label: 'Evil',
          x: NaN,
          y: 50,
          w: 150,
          h: 56,
          fill: '" onload="alert(1)',
          stroke: 'red" onclick="alert(2)',
          fontSize: '13" onload="x',
          metadata: { link: 'javascript:alert(3)' },
        },
      ],
      edges: [
        {
          id: 'e_evil',
          source: 'evil',
          target: 'evil',
          stroke: '" onload="alert(4)',
          strokeWidth: '99" x="1',
        },
      ],
    });

    const clean = extractGraphFromYDoc(doc);
    expect(clean.nodes[0].x).toBe(100);
    expect(clean.nodes[0].fill).toBeUndefined();
    expect(clean.nodes[0].stroke).toBeUndefined();
    expect(clean.nodes[0].fontSize).toBe(13);
    expect(clean.nodes[0].metadata.link).toBe('');
    expect(clean.edges[0].stroke).toBeUndefined();
    expect(clean.edges[0].strokeWidth).toBe(2);
  });

  it('uses trystero 0.27 action objects (send/onMessage) and reports relay health', () => {
    expect(NOSTR_RELAYS.length).toBeGreaterThanOrEqual(4);
    expect(NOSTR_RELAYS.some((u) => u.includes('no.str.cr'))).toBe(false);
    expect(NOSTR_RELAYS.some((u) => u.includes('relay.damus.io'))).toBe(false);

    const stunOnly = buildIceConfig({});
    expect(stunOnly.iceServers).toHaveLength(1);

    const withTurn = buildIceConfig({
      VITE_TURN_URL: 'turn:turn.example.com:3478',
      VITE_TURN_USER: 'u1',
      VITE_TURN_PASS: 'p1',
    });
    expect(withTurn.iceServers).toHaveLength(2);
    expect(withTurn.iceServers[1].urls).toBe('turn:turn.example.com:3478');

    const states = [];
    let errHandler = null;
    let joinHandler = null;
    let openSocket = false;
    const sentTargets = [];
    let listenersCount = 0;

    const session = createLiveRoomSession(
      'room1234',
      { title: 'T', nodes: [], edges: [] },
      {
        onSignalingChange: (s) => states.push(s),
        getRelaySocketsFn: () => (openSocket ? { 'wss://nos.lol': { readyState: 1 } } : {}),
        joinRoomFn: () => ({
          makeAction: () => ({
            send: (_data, target) => {
              sentTargets.push(target);
              return Promise.resolve();
            },
            onMessage: () => {
              listenersCount += 1;
              return () => {};
            },
          }),
          onPeerJoin: (fn) => {
            joinHandler = fn;
          },
          onPeerLeave: () => {},
          onError: (fn) => {
            errHandler = fn;
          },
          leave: () => {},
        }),
      }
    );

    expect(listenersCount).toBe(2);
    expect(session.getSignalingState()).toBe('connecting');

    openSocket = true;
    joinHandler?.('peer-tab-1');
    expect(session.getSignalingState()).toBe('connected');
    expect(sentTargets.every((t) => t === undefined)).toBe(true);

    errHandler?.({ code: 'relay-failed' });
    expect(session.getSignalingState()).toBe('unreachable');
    expect(states).toContain('unreachable');
    session.destroy();
  });

  it('heartbeats presence and prunes peers that stop responding after 30s', () => {
    vi.useFakeTimers();
    let presenceHandler = null;
    const peerLists = [];

    const session = createLiveRoomSession(
      'room9999',
      { title: 'T', nodes: [], edges: [] },
      {
        onPeersChange: (list) => peerLists.push(list),
        getRelaySocketsFn: () => ({}),
        joinRoomFn: () => ({
          makeAction: (name) => ({
            send: () => Promise.resolve(),
            onMessage: (fn) => {
              if (name === 'presence') presenceHandler = fn;
              return () => {};
            },
          }),
          onPeerJoin: () => {},
          onPeerLeave: () => {},
          leave: () => {},
        }),
      }
    );

    presenceHandler?.({ id: 'remote-1', name: 'Alice', color: '#6E8AE6' }, { peerId: 'peer-1' });
    // Receiving the same user over a different transport key (e.g. Trystero peerId vs BroadcastChannel)
    // must deduplicate by data.id instead of listing the peer twice.
    presenceHandler?.({ id: 'remote-1', name: 'Alice', color: '#6E8AE6' }, { peerId: 'rtc-abc' });
    expect(peerLists[peerLists.length - 1]).toHaveLength(1);

    vi.advanceTimersByTime(36000);
    expect(peerLists[peerLists.length - 1]).toHaveLength(0);

    session.destroy();
    vi.useRealTimers();
  });
});
