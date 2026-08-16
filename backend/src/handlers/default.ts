import type { APIGatewayProxyResultV2, APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import { getConnectionLookup } from '../lib/connectionRepo.js';
import { deleteUser, getUser, putUser } from '../lib/userRepo.js';
import { writeEvent } from '../lib/eventLogRepo.js';
import { applyClientAction, InvalidActionError } from '../lib/applyAction.js';
import { parseClientAction } from '../lib/parseAction.js';
import { managementApiEndpoint } from '../lib/endpoint.js';
import { sendToConnection } from '../lib/broadcast.js';
import { publishSessionState, sendSessionStateToConnection } from '../lib/publish.js';
import { getSession } from '../lib/sessionRepo.js';

export async function handler(
  event: APIGatewayProxyWebsocketEventV2,
): Promise<APIGatewayProxyResultV2> {
  const connectionId = event.requestContext.connectionId;
  const endpoint = managementApiEndpoint(event.requestContext);
  const now = Date.now();

  const lookup = await getConnectionLookup(connectionId);
  if (!lookup) {
    return { statusCode: 410, body: 'unknown connection' };
  }
  const { sessionId, userId } = lookup;

  let action;
  try {
    action = parseClientAction(JSON.parse(event.body ?? '{}'));
  } catch {
    await sendToConnection(connectionId, endpoint, {
      type: 'error',
      message: 'malformed or unknown action',
    });
    return { statusCode: 200, body: 'ok' };
  }

  const session = await getSession(sessionId);
  if (!session || session.status !== 'open') {
    await sendToConnection(connectionId, endpoint, { type: 'error', message: 'session is closed' });
    return { statusCode: 200, body: 'ok' };
  }

  const user = await getUser(sessionId, userId);
  if (!user) {
    await sendToConnection(connectionId, endpoint, { type: 'error', message: 'unknown user' });
    return { statusCode: 200, body: 'ok' };
  }

  if (action.action === 'sync') {
    await sendSessionStateToConnection(sessionId, connectionId, endpoint, now);
    return { statusCode: 200, body: 'ok' };
  }

  if (action.action === 'leave') {
    await deleteUser(sessionId, userId);
    await writeEvent(sessionId, { type: 'user_removed', userId, reason: 'left' }, userId, now);
    await publishSessionState(sessionId, endpoint, now);
    return { statusCode: 200, body: 'ok' };
  }

  try {
    const { user: updated, event: domainEvent } = applyClientAction(user, action, now);
    await putUser(sessionId, updated);
    if (domainEvent) {
      await writeEvent(sessionId, domainEvent, userId, now);
      await publishSessionState(sessionId, endpoint, now);
    }
  } catch (err) {
    if (err instanceof InvalidActionError) {
      await sendToConnection(connectionId, endpoint, { type: 'error', message: err.message });
      return { statusCode: 200, body: 'ok' };
    }
    throw err;
  }

  return { statusCode: 200, body: 'ok' };
}
