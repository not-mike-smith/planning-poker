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

export interface RoundRecord {
  roundId: string;
  ticketId: string;
  ticketTitle: string;
  estimatedFieldTypeId: string;
  estimatedFieldName: string;
  phase: RoundPhase;
  createdAt: string;
}

export interface TableRecord {
  currentRoundId: string | null;
}

export interface FieldTypeRecord {
  estimatedFieldTypeId: string;
  name: string;
}
