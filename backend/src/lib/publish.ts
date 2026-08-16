import { broadcastToSession, sendToConnection } from './broadcast.js';
import { getSession } from './sessionRepo.js';
import { listUsers } from './userRepo.js';
import { buildSessionState } from './state.js';
import type { SessionStateDTO } from '@planning-poker/shared-types';

async function loadState(sessionId: string, nowMs: number): Promise<SessionStateDTO | undefined> {
  const [session, users] = await Promise.all([getSession(sessionId), listUsers(sessionId)]);
  if (!session) {
    return undefined;
  }
  return buildSessionState(session, users, nowMs);
}

/**
 * Rebuilds current session state from DynamoDB and pushes it to every connected client.
 * `excludeConnectionId` — see broadcastToSession's doc comment.
 */
export async function publishSessionState(
  sessionId: string,
  endpoint: string,
  nowMs: number,
  excludeConnectionId?: string,
): Promise<void> {
  const state = await loadState(sessionId, nowMs);
  if (!state) {
    return;
  }
  await broadcastToSession(sessionId, endpoint, { type: 'state', state }, excludeConnectionId);
}

/** Sends current state to exactly one connection — used for the `sync` action. */
export async function sendSessionStateToConnection(
  sessionId: string,
  connectionId: string,
  endpoint: string,
  nowMs: number,
): Promise<void> {
  const state = await loadState(sessionId, nowMs);
  if (!state) {
    return;
  }
  await sendToConnection(connectionId, endpoint, { type: 'state', state });
}
