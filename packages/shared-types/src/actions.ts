import type { SessionStateDTO } from './domain.js';

/** Messages a client sends over the WebSocket connection. Dispatched by the `$default` route. */
export type ClientAction =
  | { action: 'setDisplayName'; displayName: string }
  | { action: 'setEstimating'; isEstimating: boolean }
  | { action: 'setFacilitator'; isFacilitator: boolean }
  | { action: 'leave' }
  | { action: 'heartbeat' }
  | { action: 'sync' };

export type ClientActionType = ClientAction['action'];

/** Messages the server pushes to a client over the WebSocket connection. */
export type ServerMessage =
  { type: 'state'; state: SessionStateDTO } | { type: 'error'; message: string };
