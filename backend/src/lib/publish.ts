import { broadcastToSession } from './broadcast.js';
import { getSession } from './sessionRepo.js';
import { listUsers } from './userRepo.js';
import { buildSessionState } from './state.js';

/** Rebuilds current session state from DynamoDB and pushes it to every connected client. */
export async function publishSessionState(
  sessionId: string,
  endpoint: string,
  nowMs: number,
): Promise<void> {
  const [session, users] = await Promise.all([getSession(sessionId), listUsers(sessionId)]);
  if (!session) {
    return;
  }
  const state = buildSessionState(session, users, nowMs);
  await broadcastToSession(sessionId, endpoint, { type: 'state', state });
}
