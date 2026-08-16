import type { APIGatewayProxyResultV2, APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import { getSession } from '../lib/sessionRepo.js';
import { getUser, putUser } from '../lib/userRepo.js';
import { putConnection } from '../lib/connectionRepo.js';
import { writeEvent } from '../lib/eventLogRepo.js';
import { publishSessionState } from '../lib/publish.js';
import { managementApiEndpoint } from '../lib/endpoint.js';
import type { UserRecord } from '../lib/records.js';

export async function handler(
  event: APIGatewayProxyWebsocketEventV2,
): Promise<APIGatewayProxyResultV2> {
  const sessionId = event.queryStringParameters?.sessionId;
  const userId = event.queryStringParameters?.userId;
  if (!sessionId || !userId) {
    return { statusCode: 400, body: 'sessionId and userId query parameters are required' };
  }

  const session = await getSession(sessionId);
  if (!session) {
    return { statusCode: 404, body: 'session not found' };
  }
  if (session.status !== 'open') {
    return { statusCode: 403, body: 'session is closed' };
  }

  const now = Date.now();
  const connectionId = event.requestContext.connectionId;

  const existing = await getUser(sessionId, userId);
  const user: UserRecord = existing
    ? { ...existing, lastSeenAtMs: now }
    : { userId, displayName: '', isEstimating: true, isFacilitator: false, lastSeenAtMs: now };

  await putUser(sessionId, user);
  await putConnection(sessionId, connectionId, userId, now);
  if (!existing) {
    await writeEvent(sessionId, { type: 'user_arrived', userId }, userId, now);
  }

  // Notify everyone already in the session; the newly-connecting client fetches its own initial
  // state via a `sync` action once its socket reports 'open' (see publishSessionState's doc
  // comment for why we can't reliably push to this connectionId from within $connect itself).
  await publishSessionState(
    sessionId,
    managementApiEndpoint(event.requestContext),
    now,
    connectionId,
  );

  return { statusCode: 200, body: 'connected' };
}
