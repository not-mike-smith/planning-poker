import type { RoundCardRecord, RoundRecord, TicketRecord } from './records.js';
import { InvalidActionError } from './errors.js';

/**
 * Snapshots the Ticket title, Estimated Field name, and Card Pool onto the new Round so it stays
 * correct even if the Ticket is later edited/deleted, the field type renamed, or its Cards
 * edited/removed by an Admin — see DATA-MODEL.md. A Round is born Active — Card selection opens
 * immediately, no separate "staged, not yet open" step (see project-plan.md's Round Phase note).
 */
export function createActiveRound(
  roundId: string,
  ticket: TicketRecord,
  assignmentId: string,
  estimatedFieldName: string,
  cardPool: RoundCardRecord[],
  nowIso: string,
): RoundRecord {
  const assignment = ticket.assignments.find((a) => a.assignmentId === assignmentId);
  if (!assignment) {
    throw new InvalidActionError('no such Estimated Field assignment on this Ticket');
  }
  return {
    roundId,
    ticketId: ticket.ticketId,
    ticketTitle: ticket.title,
    estimatedFieldTypeId: assignment.estimatedFieldTypeId,
    estimatedFieldName,
    phase: 'active',
    createdAt: nowIso,
    cardPool,
    selections: {},
    repointRequestedBy: [],
    results: null,
  };
}

/** Withdrawing/re-requesting repoint is only meaningful once a Round is Closed and revealed. */
export function addRepointRequest(round: RoundRecord, userId: string): string[] {
  if (round.phase !== 'closed') {
    throw new InvalidActionError('can only request a repoint on a Closed Round');
  }
  if (round.repointRequestedBy.includes(userId)) {
    throw new InvalidActionError('already requested a repoint for this Round');
  }
  return [...round.repointRequestedBy, userId];
}

export function withdrawRepointRequest(round: RoundRecord, userId: string): string[] {
  if (round.phase !== 'closed') {
    throw new InvalidActionError('can only withdraw a repoint request on a Closed Round');
  }
  if (!round.repointRequestedBy.includes(userId)) {
    throw new InvalidActionError('no repoint request to withdraw');
  }
  return round.repointRequestedBy.filter((id) => id !== userId);
}
