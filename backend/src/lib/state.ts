import type {
  CurrentRoundDTO,
  EstimatedFieldTypeDTO,
  RoundSelectionDTO,
  SessionStateDTO,
  TicketDTO,
  UserDTO,
} from '@planning-poker/shared-types';
import type {
  FieldTypeRecord,
  RoundRecord,
  SessionRecord,
  TicketRecord,
  UserRecord,
} from './records.js';
import { isStale } from './staleness.js';
import { redactSelection } from './redact.js';

export interface BuildSessionStateInput {
  session: SessionRecord;
  users: UserRecord[];
  tickets: TicketRecord[];
  fieldTypes: FieldTypeRecord[];
  currentRound: RoundRecord | null;
  nowMs: number;
}

export function buildSessionState(input: BuildSessionStateInput): SessionStateDTO {
  const { session, users, tickets, fieldTypes, currentRound, nowMs } = input;
  const fieldTypeNameById = new Map(fieldTypes.map((f) => [f.estimatedFieldTypeId, f.name]));

  const visibleUsers: UserDTO[] = users
    .filter((u) => !isStale(u.lastSeenAtMs, nowMs))
    .map((u) => ({
      userId: u.userId,
      displayName: u.displayName,
      isEstimating: u.isEstimating,
      isFacilitator: u.isFacilitator,
    }));

  const ticketDTOs: TicketDTO[] = [...tickets]
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((t) => ({
      ticketId: t.ticketId,
      title: t.title,
      assignments: t.assignments.map((a) => ({
        assignmentId: a.assignmentId,
        estimatedFieldTypeId: a.estimatedFieldTypeId,
        estimatedFieldName: fieldTypeNameById.get(a.estimatedFieldTypeId) ?? '(unknown field)',
      })),
    }));

  const estimatedFieldTypeDTOs: EstimatedFieldTypeDTO[] = fieldTypes.map((f) => ({
    estimatedFieldTypeId: f.estimatedFieldTypeId,
    name: f.name,
  }));

  const currentRoundDTO: CurrentRoundDTO | null = currentRound
    ? {
        roundId: currentRound.roundId,
        ticketId: currentRound.ticketId,
        ticketTitle: currentRound.ticketTitle,
        estimatedFieldTypeId: currentRound.estimatedFieldTypeId,
        estimatedFieldName: currentRound.estimatedFieldName,
        phase: currentRound.phase,
        cardPool: currentRound.cardPool,
        selections: buildRoundSelections(currentRound, visibleUsers),
        repointRequestedBy: currentRound.repointRequestedBy,
        results: currentRound.results,
      }
    : null;

  return {
    sessionId: session.sessionId,
    status: session.status,
    users: visibleUsers,
    tickets: ticketDTOs,
    estimatedFieldTypes: estimatedFieldTypeDTOs,
    currentRound: currentRoundDTO,
  };
}

/**
 * One entry per visible Estimator — including those who haven't posted — so the UI can show
 * "waiting on Bob" during an Active Round. Card values are redacted per `redactSelection`.
 */
function buildRoundSelections(round: RoundRecord, visibleUsers: UserDTO[]): RoundSelectionDTO[] {
  return visibleUsers
    .filter((u) => u.isEstimating)
    .map((u) => {
      const redacted = redactSelection(round.selections[u.userId], round.phase);
      return { userId: u.userId, ...redacted };
    });
}
