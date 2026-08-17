import type { ClientAction, DomainEvent } from '@planning-poker/shared-types';
import type { UserRecord } from './records.js';
import { InvalidActionError } from './errors.js';

export const MAX_DISPLAY_NAME_LENGTH = 60;

type NonUserAction =
  | { action: 'leave' }
  | { action: 'sync' }
  | { action: 'addTicket' }
  | { action: 'removeTicket' }
  | { action: 'reorderTicket' }
  | { action: 'addEstimatedField' }
  | { action: 'removeEstimatedField' }
  | { action: 'putRoundOnTable' }
  | { action: 'removeRoundFromTable' }
  | { action: 'activateRound' }
  | { action: 'closeRound' }
  | { action: 'postCard' }
  | { action: 'unpostCard' }
  | { action: 'requestRepoint' }
  | { action: 'withdrawRepointRequest' };

export type ApplicableAction = Exclude<ClientAction, NonUserAction>;

export interface ApplyActionResult {
  user: UserRecord;
  event: DomainEvent | null;
}

export function applyClientAction(
  user: UserRecord,
  action: ApplicableAction,
  nowMs: number,
): ApplyActionResult {
  switch (action.action) {
    case 'heartbeat':
      return { user: { ...user, lastSeenAtMs: nowMs }, event: null };

    case 'setDisplayName': {
      const displayName = action.displayName.trim();
      if (displayName.length === 0) {
        throw new InvalidActionError('displayName must not be empty');
      }
      if (displayName.length > MAX_DISPLAY_NAME_LENGTH) {
        throw new InvalidActionError(
          `displayName must be at most ${MAX_DISPLAY_NAME_LENGTH} characters`,
        );
      }
      return {
        user: { ...user, displayName, lastSeenAtMs: nowMs },
        event: { type: 'user_updated', userId: user.userId, displayName },
      };
    }

    case 'setEstimating':
      return {
        user: { ...user, isEstimating: action.isEstimating, lastSeenAtMs: nowMs },
        event: {
          type: 'user_estimating_assigned',
          userId: user.userId,
          isEstimating: action.isEstimating,
        },
      };

    case 'setFacilitator':
      return {
        user: { ...user, isFacilitator: action.isFacilitator, lastSeenAtMs: nowMs },
        event: {
          type: action.isFacilitator ? 'facilitator_assigned' : 'facilitator_unassigned',
          userId: user.userId,
        },
      };
  }
}
