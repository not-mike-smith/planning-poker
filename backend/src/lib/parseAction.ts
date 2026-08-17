import type { ClientAction } from '@planning-poker/shared-types';
import { InvalidActionError } from './errors.js';

function requireString(raw: object, field: string): string {
  const value = (raw as Record<string, unknown>)[field];
  if (typeof value !== 'string') {
    throw new InvalidActionError(`${field} must be a string`);
  }
  return value;
}

function requireDirection(raw: object): 'up' | 'down' {
  const value = (raw as Record<string, unknown>).direction;
  if (value !== 'up' && value !== 'down') {
    throw new InvalidActionError("direction must be 'up' or 'down'");
  }
  return value;
}

export function parseClientAction(raw: unknown): ClientAction {
  if (typeof raw !== 'object' || raw === null || !('action' in raw)) {
    throw new InvalidActionError('missing action');
  }
  const action = (raw as { action: unknown }).action;

  switch (action) {
    case 'heartbeat':
    case 'leave':
    case 'sync':
    case 'removeRoundFromTable':
    case 'activateRound':
    case 'closeRound':
    case 'unpostCard':
    case 'requestRepoint':
    case 'withdrawRepointRequest':
      return { action };

    case 'setDisplayName':
      return { action, displayName: requireString(raw, 'displayName') };

    case 'setEstimating': {
      const isEstimating = (raw as { isEstimating?: unknown }).isEstimating;
      if (typeof isEstimating !== 'boolean') {
        throw new InvalidActionError('isEstimating must be a boolean');
      }
      return { action, isEstimating };
    }

    case 'setFacilitator': {
      const isFacilitator = (raw as { isFacilitator?: unknown }).isFacilitator;
      if (typeof isFacilitator !== 'boolean') {
        throw new InvalidActionError('isFacilitator must be a boolean');
      }
      return { action, isFacilitator };
    }

    case 'addTicket':
      return { action, title: requireString(raw, 'title') };

    case 'removeTicket':
      return { action, ticketId: requireString(raw, 'ticketId') };

    case 'reorderTicket':
      return { action, ticketId: requireString(raw, 'ticketId'), direction: requireDirection(raw) };

    case 'addEstimatedField':
      return {
        action,
        ticketId: requireString(raw, 'ticketId'),
        estimatedFieldTypeId: requireString(raw, 'estimatedFieldTypeId'),
      };

    case 'removeEstimatedField':
      return {
        action,
        ticketId: requireString(raw, 'ticketId'),
        assignmentId: requireString(raw, 'assignmentId'),
      };

    case 'putRoundOnTable':
      return {
        action,
        ticketId: requireString(raw, 'ticketId'),
        assignmentId: requireString(raw, 'assignmentId'),
      };

    case 'postCard':
      return { action, cardId: requireString(raw, 'cardId') };

    default:
      throw new InvalidActionError(`unknown action: ${String(action)}`);
  }
}
