import type { SessionStateDTO } from './domain.js';

/**
 * Messages a client sends over the WebSocket connection. Dispatched by the `$default` route.
 * The `addTicket` .. `removeRoundFromTable` actions are Facilitator-only (see
 * backend/src/lib/requireFacilitator.ts) — any connected client can send them, but a non-
 * Facilitator's attempt is rejected server-side with an error message.
 */
export type ClientAction =
  | { action: 'setDisplayName'; displayName: string }
  | { action: 'setEstimating'; isEstimating: boolean }
  | { action: 'setFacilitator'; isFacilitator: boolean }
  | { action: 'leave' }
  | { action: 'heartbeat' }
  | { action: 'sync' }
  | { action: 'addTicket'; title: string }
  | { action: 'removeTicket'; ticketId: string }
  | { action: 'reorderTicket'; ticketId: string; direction: 'up' | 'down' }
  | { action: 'addEstimatedField'; ticketId: string; estimatedFieldTypeId: string }
  | { action: 'removeEstimatedField'; ticketId: string; assignmentId: string }
  | { action: 'putRoundOnTable'; ticketId: string; assignmentId: string }
  | { action: 'removeRoundFromTable' };

export type ClientActionType = ClientAction['action'];

/** Messages the server pushes to a client over the WebSocket connection. */
export type ServerMessage =
  { type: 'state'; state: SessionStateDTO } | { type: 'error'; message: string };
