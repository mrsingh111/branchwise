import { useCallback, useEffect, useRef, useState } from 'react';
import { createLiveRoomSession, extractRoomId } from '../collab/liveRoom';
import { safeSetItem, safeRemoveItem } from '../storage/safeStorage';
import { updateActiveBranch } from '../storage/db';

export function useStudioLiveRoom({ doc, nodes, edges, initialRoomId, onUpdateDoc }) {
  const [liveModalOpen, setLiveModalOpen] = useState(false);
  const [liveRoomId, setLiveRoomId] = useState('');
  const [liveJoinInput, setLiveJoinInput] = useState('');
  const [livePeers, setLivePeers] = useState([]);
  const [liveSignaling, setLiveSignaling] = useState('connecting');
  const [liveName, setLiveName] = useState('');
  const [liveLinkCopied, setLiveLinkCopied] = useState(false);
  const liveSessionRef = useRef(null);
  const liveNameRef = useRef(liveName);
  liveNameRef.current = liveName;
  const docIdRef = useRef(doc.id);
  docIdRef.current = doc.id;
  const suppressLocalSyncRef = useRef(false);
  const latestGraphRef = useRef({ title: doc.title, nodes, edges });
  latestGraphRef.current = { title: doc.title, nodes, edges };

  const leaveLiveRoom = useCallback(() => {
    const prevId = liveSessionRef.current?.roomId;
    liveSessionRef.current?.destroy();
    liveSessionRef.current = null;
    if (prevId) safeRemoveItem(`branchwise_room_doc_${prevId}`);
    setLiveRoomId('');
    setLivePeers([]);
    setLiveSignaling('connecting');
    if (typeof window !== 'undefined' && window.location.search.includes('room=')) {
      const url = new URL(window.location.href);
      url.searchParams.delete('room');
      window.history.replaceState({}, '', url.toString());
    }
  }, []);

  const joinLiveRoomById = useCallback(
    (rawId) => {
      const cleanId = extractRoomId(rawId);
      if (!cleanId) return;
      liveSessionRef.current?.destroy();
      setLiveSignaling('connecting');
      const session = createLiveRoomSession(cleanId, latestGraphRef.current, {
        name: liveNameRef.current || undefined,
        onSignalingChange: (nextState) => setLiveSignaling(nextState),
        onPeersChange: (nextPeers) => setLivePeers(nextPeers),
        onRemoteGraph: (remote) => {
          suppressLocalSyncRef.current = true;
          onUpdateDoc((prev) => {
            let updated = updateActiveBranch(prev, {
              nodes: remote.nodes || [],
              edges: remote.edges || [],
            });
            if (typeof remote.title === 'string' && remote.title && remote.title !== updated.title) {
              updated = { ...updated, title: remote.title };
            }
            return updated;
          });
          setTimeout(() => {
            suppressLocalSyncRef.current = false;
          }, 0);
        },
      });
      liveSessionRef.current = session;
      if (docIdRef.current) {
        safeSetItem(`branchwise_room_doc_${session.roomId}`, docIdRef.current);
      }
      setLiveRoomId(session.roomId);
      setLiveSignaling(session.getSignalingState());
      setLiveName(session.getSelfName());
      setLivePeers([]);
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('room', session.roomId);
        window.history.replaceState({}, '', url.toString());
      }
    },
    [onUpdateDoc]
  );

  useEffect(() => {
    if (initialRoomId && !liveSessionRef.current) {
      joinLiveRoomById(initialRoomId);
    }
  }, [initialRoomId, joinLiveRoomById]);

  useEffect(() => {
    return () => {
      liveSessionRef.current?.destroy();
      liveSessionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!liveSessionRef.current || suppressLocalSyncRef.current) return;
    liveSessionRef.current.pushLocalGraph({ title: doc.title, nodes, edges });
  }, [doc.title, nodes, edges]);
  return {
    liveModalOpen,
    setLiveModalOpen,
    liveRoomId,
    liveJoinInput,
    setLiveJoinInput,
    livePeers,
    liveSignaling,
    liveName,
    setLiveName,
    liveLinkCopied,
    setLiveLinkCopied,
    liveSessionRef,
    joinLiveRoomById,
    leaveLiveRoom,
  };
}
