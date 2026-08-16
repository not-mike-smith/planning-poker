import type { TicketRecord } from './records.js';
import { InvalidActionError } from './errors.js';

export const MAX_TICKET_TITLE_LENGTH = 200;

export function normalizeTicketTitle(rawTitle: string): string {
  const title = rawTitle.trim();
  if (title.length === 0) {
    throw new InvalidActionError('title must not be empty');
  }
  if (title.length > MAX_TICKET_TITLE_LENGTH) {
    throw new InvalidActionError(`title must be at most ${MAX_TICKET_TITLE_LENGTH} characters`);
  }
  return title;
}

export function addAssignmentToTicket(
  ticket: TicketRecord,
  assignmentId: string,
  estimatedFieldTypeId: string,
): TicketRecord {
  if (ticket.assignments.some((a) => a.estimatedFieldTypeId === estimatedFieldTypeId)) {
    throw new InvalidActionError('this Estimated Field is already assigned to this Ticket');
  }
  return {
    ...ticket,
    assignments: [...ticket.assignments, { assignmentId, estimatedFieldTypeId }],
  };
}

export function removeAssignmentFromTicket(
  ticket: TicketRecord,
  assignmentId: string,
): TicketRecord {
  if (!ticket.assignments.some((a) => a.assignmentId === assignmentId)) {
    throw new InvalidActionError('no such Estimated Field assignment on this Ticket');
  }
  return {
    ...ticket,
    assignments: ticket.assignments.filter((a) => a.assignmentId !== assignmentId),
  };
}
