import type { RoundPhase, SessionStatus } from '@planning-poker/shared-types';

export interface SessionRecord {
  sessionId: string;
  status: SessionStatus;
  createdAt: string;
}

export interface UserRecord {
  userId: string;
  displayName: string;
  isEstimating: boolean;
  isFacilitator: boolean;
  lastSeenAtMs: number;
}

export interface TicketAssignmentRecord {
  assignmentId: string;
  estimatedFieldTypeId: string;
}

export interface TicketRecord {
  ticketId: string;
  title: string;
  sortOrder: number;
  assignments: TicketAssignmentRecord[];
}

export interface RoundCardRecord {
  cardId: string;
  value: number;
  description: string;
}

export interface RoundSelectionRecord {
  cardId: string;
  value: number;
  description: string;
}

export interface RoundResultsRecord {
  mean: number;
  median: number;
  modes: number[];
  postedCount: number;
}

export interface RoundRecord {
  roundId: string;
  ticketId: string;
  ticketTitle: string;
  estimatedFieldTypeId: string;
  estimatedFieldName: string;
  phase: RoundPhase;
  createdAt: string;
  /** Snapshotted from the Admin config Card Pool when the Round is created — see DATA-MODEL.md. */
  cardPool: RoundCardRecord[];
  /** Keyed by userId. Only ever mutated via roundRepo's atomic per-key updates — see its doc comment. */
  selections: Record<string, RoundSelectionRecord>;
  /** userIds; only meaningful while `phase === 'closed'`. */
  repointRequestedBy: string[];
  results: RoundResultsRecord | null;
}

export interface TableRecord {
  currentRoundId: string | null;
}

export interface FieldTypeRecord {
  estimatedFieldTypeId: string;
  name: string;
}
