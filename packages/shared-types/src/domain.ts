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

export interface CurrentRoundDTO {
  roundId: string;
  ticketId: string;
  ticketTitle: string;
  estimatedFieldTypeId: string;
  estimatedFieldName: string;
  phase: RoundPhase;
}

export interface SessionStateDTO {
  sessionId: string;
  status: SessionStatus;
  users: UserDTO[];
  tickets: TicketDTO[];
  estimatedFieldTypes: EstimatedFieldTypeDTO[];
  currentRound: CurrentRoundDTO | null;
}
