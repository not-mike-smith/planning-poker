export type SessionStatus = 'open' | 'closed';

export interface UserRoles {
  isEstimating: boolean;
  isFacilitator: boolean;
}

export interface UserDTO extends UserRoles {
  userId: string;
  displayName: string;
}

export interface EstimatedFieldTypeDTO {
  estimatedFieldTypeId: string;
  name: string;
}

export interface TicketAssignmentDTO {
  assignmentId: string;
  estimatedFieldTypeId: string;
  /** Joined from the Admin config catalog at read time — see DATA-MODEL.md. */
  estimatedFieldName: string;
}

export interface TicketDTO {
  ticketId: string;
  title: string;
  assignments: TicketAssignmentDTO[];
}

export type RoundPhase = 'staged' | 'active' | 'closed';

export interface CardDTO {
  cardId: string;
  value: number;
  description: string;
}

/**
 * One Estimator's standing for the current Round. While `phase !== 'closed'`, `cardId`/`value`/
 * `description` are always null even for the viewer's own connection — the server never puts a
 * card value on the wire pre-reveal, see backend/src/lib/redact.ts. The frontend tracks its own
 * in-flight selection locally instead of relying on this DTO to show "what did I pick".
 */
export interface RoundSelectionDTO {
  userId: string;
  hasPosted: boolean;
  cardId: string | null;
  value: number | null;
  description: string | null;
}

export interface RoundResultsDTO {
  mean: number;
  median: number;
  modes: number[];
  postedCount: number;
}

export interface CurrentRoundDTO {
  roundId: string;
  ticketId: string;
  ticketTitle: string;
  estimatedFieldTypeId: string;
  estimatedFieldName: string;
  phase: RoundPhase;
  cardPool: CardDTO[];
  selections: RoundSelectionDTO[];
  /** userIds who've asked to re-estimate; only ever non-empty while `phase === 'closed'`. */
  repointRequestedBy: string[];
  /** Set once `phase === 'closed'`, null before that. */
  results: RoundResultsDTO | null;
}

export interface SessionStateDTO {
  sessionId: string;
  status: SessionStatus;
  users: UserDTO[];
  tickets: TicketDTO[];
  estimatedFieldTypes: EstimatedFieldTypeDTO[];
  currentRound: CurrentRoundDTO | null;
}
