import type { RoundRecord, TicketRecord } from './records.js';
import { InvalidActionError } from './errors.js';

/**
 * Snapshots the Ticket title and Estimated Field name onto the new Round so it stays correct
 * even if the Ticket is later edited/deleted or the field type renamed — see DATA-MODEL.md.
 */
export function createStagedRound(
  roundId: string,
  ticket: TicketRecord,
  assignmentId: string,
  estimatedFieldName: string,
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
    phase: 'staged',
    createdAt: nowIso,
  };
}
