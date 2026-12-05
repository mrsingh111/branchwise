import { describe, it, expect } from 'vitest';
import * as Y from 'yjs';
import {
  generateRoomId,
  extractRoomId,
  applyGraphToYDoc,
  extractGraphFromYDoc,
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
});
