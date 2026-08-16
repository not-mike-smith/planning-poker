import { useCallback, useEffect, useRef, useState } from 'react';
import type { ClientAction, ServerMessage, SessionStateDTO } from '@planning-poker/shared-types';
import { HEARTBEAT_INTERVAL_MS } from '@planning-poker/shared-types';

export type ConnectionStatus = 'connecting' | 'open' | 'closed';

interface RuntimeConfig {
  webSocketUrl: string;
}

interface UseSessionSocketResult {
  status: ConnectionStatus;
  state: SessionStateDTO | null;
  error: string | null;
  send: (action: ClientAction) => void;
  leave: () => void;
}

const INITIAL_BACKOFF_MS = 1000;
const MAX_BACKOFF_MS = 30_000;

export function useSessionSocket(sessionId: string, userId: string): UseSessionSocketResult {
  const [status, setStatus] = useState<ConnectionStatus>('connecting');
  const [state, setState] = useState<SessionStateDTO | null>(null);
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const shouldReconnectRef = useRef(true);
  const backoffRef = useRef(INITIAL_BACKOFF_MS);
  const heartbeatIntervalRef = useRef<number | undefined>(undefined);
  const reconnectTimeoutRef = useRef<number | undefined>(undefined);

  const send = useCallback((action: ClientAction) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify(action));
    }
  }, []);

  useEffect(() => {
    shouldReconnectRef.current = true;

    function connect(): void {
      fetch('/config.json')
        .then((res) => res.json() as Promise<RuntimeConfig>)
        .then(({ webSocketUrl }) => {
          if (!shouldReconnectRef.current) {
            return;
          }
          const url = `${webSocketUrl}?sessionId=${encodeURIComponent(sessionId)}&userId=${encodeURIComponent(userId)}`;
          const socket = new WebSocket(url);
          socketRef.current = socket;
          setStatus('connecting');

          socket.addEventListener('open', () => {
            setStatus('open');
            setError(null);
            backoffRef.current = INITIAL_BACKOFF_MS;
            heartbeatIntervalRef.current = window.setInterval(() => {
              send({ action: 'heartbeat' });
            }, HEARTBEAT_INTERVAL_MS);
          });

          socket.addEventListener('message', (event: MessageEvent<string>) => {
            const message = JSON.parse(event.data) as ServerMessage;
            if (message.type === 'state') {
              setState(message.state);
            } else {
              setError(message.message);
            }
          });

          socket.addEventListener('close', () => {
            setStatus('closed');
            window.clearInterval(heartbeatIntervalRef.current);
            if (shouldReconnectRef.current) {
              reconnectTimeoutRef.current = window.setTimeout(() => {
                backoffRef.current = Math.min(backoffRef.current * 2, MAX_BACKOFF_MS);
                connect();
              }, backoffRef.current);
            }
          });

          socket.addEventListener('error', () => {
            socket.close();
          });
        })
        .catch(() => {
          setError('failed to load runtime config');
        });
    }

    connect();

    return () => {
      shouldReconnectRef.current = false;
      window.clearInterval(heartbeatIntervalRef.current);
      window.clearTimeout(reconnectTimeoutRef.current);
      socketRef.current?.close();
    };
  }, [sessionId, userId, send]);

  const leave = useCallback(() => {
    shouldReconnectRef.current = false;
    send({ action: 'leave' });
    socketRef.current?.close();
  }, [send]);

  return { status, state, error, send, leave };
}
