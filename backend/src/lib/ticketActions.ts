import { generateId } from '@planning-poker/shared-types/ids';
import { computeReorderSwap, nextSortOrder, type DomainEvent } from '@planning-poker/shared-types';
import { deleteTicket, getTicket, listTickets, putTicket } from './ticketRepo.js';
import { getTable, putRound, putTable } from './roundRepo.js';
import { getFieldType, listCards } from './adminConfigRepo.js';
import {
  addAssignmentToTicket,
  normalizeTicketTitle,
  removeAssignmentFromTicket,
} from './ticketLogic.js';
import { createActiveRound } from './roundLogic.js';
import { InvalidActionError } from './errors.js';
import type { TicketRecord } from './records.js';

export async function addTicket(sessionId: string, title: string): Promise<{ event: DomainEvent }> {
  const normalizedTitle = normalizeTicketTitle(title);
  const existing = await listTickets(sessionId);
  const ticket: TicketRecord = {
    ticketId: generateId(),
    title: normalizedTitle,
    sortOrder: nextSortOrder(existing.map((t) => ({ id: t.ticketId, sortOrder: t.sortOrder }))),
    assignments: [],
  };
  await putTicket(sessionId, ticket);
  return { event: { type: 'ticket_put', ticketId: ticket.ticketId, title: ticket.title } };
}

export async function removeTicket(
  sessionId: string,
  ticketId: string,
): Promise<{ event: DomainEvent }> {
  const ticket = await getTicket(sessionId, ticketId);
  if (!ticket) {
    throw new InvalidActionError('no such Ticket');
  }
  await deleteTicket(sessionId, ticketId);
  return { event: { type: 'ticket_deleted', ticketId } };
}

export async function reorderTicket(
  sessionId: string,
  ticketId: string,
  direction: 'up' | 'down',
): Promise<{ event: DomainEvent } | null> {
  const tickets = await listTickets(sessionId);
  const swap = computeReorderSwap(
    tickets.map((t) => ({ id: t.ticketId, sortOrder: t.sortOrder })),
    ticketId,
    direction,
  );
  if (!swap) {
    return null;
  }
  const target = tickets.find((t) => t.ticketId === swap.targetId);
  const neighbor = tickets.find((t) => t.ticketId === swap.neighborId);
  if (!target || !neighbor) {
    return null;
  }
  await Promise.all([
    putTicket(sessionId, { ...target, sortOrder: swap.targetNewSortOrder }),
    putTicket(sessionId, { ...neighbor, sortOrder: swap.neighborNewSortOrder }),
  ]);
  return { event: { type: 'ticket_order_changed', ticketId, direction } };
}

export async function addEstimatedField(
  sessionId: string,
  ticketId: string,
  estimatedFieldTypeId: string,
): Promise<{ event: DomainEvent }> {
  const [ticket, fieldType] = await Promise.all([
    getTicket(sessionId, ticketId),
    getFieldType(estimatedFieldTypeId),
  ]);
  if (!ticket) {
    throw new InvalidActionError('no such Ticket');
  }
  if (!fieldType) {
    throw new InvalidActionError('no such Estimated Field type');
  }
  const assignmentId = generateId();
  const updated = addAssignmentToTicket(ticket, assignmentId, estimatedFieldTypeId);
  await putTicket(sessionId, updated);
  return { event: { type: 'estimated_field_put', ticketId, assignmentId, estimatedFieldTypeId } };
}

export async function removeEstimatedField(
  sessionId: string,
  ticketId: string,
  assignmentId: string,
): Promise<{ event: DomainEvent }> {
  const ticket = await getTicket(sessionId, ticketId);
  if (!ticket) {
    throw new InvalidActionError('no such Ticket');
  }
  const updated = removeAssignmentFromTicket(ticket, assignmentId);
  await putTicket(sessionId, updated);
  return { event: { type: 'estimated_field_deleted', ticketId, assignmentId } };
}

export async function putRoundOnTable(
  sessionId: string,
  ticketId: string,
  assignmentId: string,
  nowIso: string,
): Promise<{ events: DomainEvent[] }> {
  const table = await getTable(sessionId);
  if (table.currentRoundId) {
    throw new InvalidActionError('the Table already has a Round on it');
  }
  const ticket = await getTicket(sessionId, ticketId);
  if (!ticket) {
    throw new InvalidActionError('no such Ticket');
  }
  const assignment = ticket.assignments.find((a) => a.assignmentId === assignmentId);
  if (!assignment) {
    throw new InvalidActionError('no such Estimated Field assignment on this Ticket');
  }
  const fieldType = await getFieldType(assignment.estimatedFieldTypeId);
  if (!fieldType) {
    throw new InvalidActionError('the Estimated Field type for this assignment no longer exists');
  }
  const cardPool = await listCards(assignment.estimatedFieldTypeId);
  const round = createActiveRound(
    generateId(),
    ticket,
    assignmentId,
    fieldType.name,
    cardPool,
    nowIso,
  );
  const ticketWithoutAssignment = removeAssignmentFromTicket(ticket, assignmentId);

  await Promise.all([
    putRound(sessionId, round),
    putTicket(sessionId, ticketWithoutAssignment),
    putTable(sessionId, { currentRoundId: round.roundId }),
  ]);

  return {
    events: [
      { type: 'round_dequeued', ticketId, assignmentId },
      {
        type: 'round_put_on_table',
        roundId: round.roundId,
        ticketId,
        estimatedFieldTypeId: assignment.estimatedFieldTypeId,
      },
    ],
  };
}

export async function removeRoundFromTable(sessionId: string): Promise<{ event: DomainEvent }> {
  const table = await getTable(sessionId);
  if (!table.currentRoundId) {
    throw new InvalidActionError('no Round is on the Table');
  }
  const roundId = table.currentRoundId;
  // Unlike Phase 2 (which only ever staged rounds with nothing worth keeping), the Round item is
  // now preserved for its results/selection history — only the Table pointer is cleared.
  await putTable(sessionId, { currentRoundId: null });
  return { event: { type: 'round_removed_from_table', roundId } };
}
