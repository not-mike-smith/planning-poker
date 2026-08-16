import type { SessionStatus } from '@planning-poker/shared-types';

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
