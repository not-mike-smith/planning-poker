import type { ClientAction } from '@planning-poker/shared-types';
import { InvalidActionError } from './applyAction.js';

export function parseClientAction(raw: unknown): ClientAction {
  if (typeof raw !== 'object' || raw === null || !('action' in raw)) {
    throw new InvalidActionError('missing action');
  }
  const action = (raw as { action: unknown }).action;

  switch (action) {
    case 'heartbeat':
    case 'leave':
    case 'sync':
      return { action };

    case 'setDisplayName': {
      const displayName = (raw as { displayName?: unknown }).displayName;
      if (typeof displayName !== 'string') {
        throw new InvalidActionError('displayName must be a string');
      }
      return { action, displayName };
    }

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

    default:
      throw new InvalidActionError(`unknown action: ${String(action)}`);
  }
}
