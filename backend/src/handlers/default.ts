import type { APIGatewayProxyResultV2, APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import type { ClientAction, DomainEvent } from '@planning-poker/shared-types';
import { getConnectionLookup } from '../lib/connectionRepo.js';
import { deleteUser, getUser, putUser } from '../lib/userRepo.js';
import { writeEvent } from '../lib/eventLogRepo.js';
import { applyClientAction } from '../lib/applyAction.js';
import { InvalidActionError } from '../lib/errors.js';
import { parseClientAction } from '../lib/parseAction.js';
import { managementApiEndpoint } from '../lib/endpoint.js';
import { sendToConnection } from '../lib/broadcast.js';
import { publishSessionState, sendSessionStateToConnection } from '../lib/publish.js';
import { getSession } from '../lib/sessionRepo.js';
import { requireFacilitator } from '../lib/requireFacilitator.js';
import { requireEstimator } from '../lib/requireEstimator.js';
import * as ticketActions from '../lib/ticketActions.js';
import * as roundActions from '../lib/roundActions.js';
import type { UserRecord } from '../lib/records.js';

type DispatchableAction = Exclude<ClientAction, { action: 'leave' } | { action: 'sync' }>;

interface DispatchContext {
  sessionId: string;
  user: UserRecord;
  nowMs: number;
}

async function dispatchAction(
  action: DispatchableAction,
  ctx: DispatchContext,
): Promise<DomainEvent[]> {
  switch (action.action) {
    case 'heartbeat':
    case 'setDisplayName':
    case 'setEstimating':
    case 'setFacilitator': {
      const { user: updated, event } = applyClientAction(ctx.user, action, ctx.nowMs);
      await putUser(ctx.sessionId, updated);
      return event ? [event] : [];
    }

    case 'addTicket':
      requireFacilitator(ctx.user);
      return [(await ticketActions.addTicket(ctx.sessionId, action.title)).event];

    case 'removeTicket':
      requireFacilitator(ctx.user);
      return [(await ticketActions.removeTicket(ctx.sessionId, action.ticketId)).event];

    case 'reorderTicket': {
      requireFacilitator(ctx.user);
      const result = await ticketActions.reorderTicket(
        ctx.sessionId,
        action.ticketId,
        action.direction,
      );
      return result ? [result.event] : [];
    }

    case 'addEstimatedField':
      requireFacilitator(ctx.user);
      return [
        (
          await ticketActions.addEstimatedField(
            ctx.sessionId,
            action.ticketId,
            action.estimatedFieldTypeId,
          )
        ).event,
      ];

    case 'removeEstimatedField':
      requireFacilitator(ctx.user);
      return [
        (
          await ticketActions.removeEstimatedField(
            ctx.sessionId,
            action.ticketId,
            action.assignmentId,
          )
        ).event,
      ];

    case 'putRoundOnTable': {
      requireFacilitator(ctx.user);
      const nowIso = new Date(ctx.nowMs).toISOString();
      const result = await ticketActions.putRoundOnTable(
        ctx.sessionId,
        action.ticketId,
        action.assignmentId,
        nowIso,
      );
      return result.events;
    }

    case 'removeRoundFromTable':
      requireFacilitator(ctx.user);
      return [(await ticketActions.removeRoundFromTable(ctx.sessionId)).event];

    case 'activateRound':
      requireFacilitator(ctx.user);
      return [(await roundActions.activateRound(ctx.sessionId)).event];

    case 'closeRound':
      requireFacilitator(ctx.user);
      return (await roundActions.closeRound(ctx.sessionId)).events;

    case 'postCard':
      requireEstimator(ctx.user);
      return [(await roundActions.postCard(ctx.sessionId, ctx.user.userId, action.cardId)).event];

    case 'unpostCard':
      requireEstimator(ctx.user);
      return [(await roundActions.unpostCard(ctx.sessionId, ctx.user.userId)).event];

    case 'requestRepoint':
      requireEstimator(ctx.user);
      return [(await roundActions.requestRepoint(ctx.sessionId, ctx.user.userId)).event];

    case 'withdrawRepointRequest':
      requireEstimator(ctx.user);
      return [(await roundActions.withdrawRepointRequest(ctx.sessionId, ctx.user.userId)).event];
  }
}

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

  let action: ClientAction;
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
    const events = await dispatchAction(action, { sessionId, user, nowMs: now });
    if (events.length > 0) {
      await Promise.all(
        events.map((domainEvent) => writeEvent(sessionId, domainEvent, userId, now)),
      );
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
