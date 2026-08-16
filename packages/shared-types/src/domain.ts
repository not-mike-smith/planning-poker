export type SessionStatus = 'open' | 'closed';

export interface UserRoles {
  isEstimating: boolean;
  isFacilitator: boolean;
}

export interface UserDTO extends UserRoles {
  userId: string;
  displayName: string;
}

export interface SessionStateDTO {
  sessionId: string;
  status: SessionStatus;
  users: UserDTO[];
}
