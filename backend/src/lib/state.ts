import type { SessionStateDTO, UserDTO } from '@planning-poker/shared-types';
import type { SessionRecord, UserRecord } from './records.js';
import { isStale } from './staleness.js';

export function buildSessionState(
  session: SessionRecord,
  users: UserRecord[],
  nowMs: number,
): SessionStateDTO {
  const visibleUsers: UserDTO[] = users
    .filter((u) => !isStale(u.lastSeenAtMs, nowMs))
    .map((u) => ({
      userId: u.userId,
      displayName: u.displayName,
      isEstimating: u.isEstimating,
      isFacilitator: u.isFacilitator,
    }));

  return {
    sessionId: session.sessionId,
    status: session.status,
    users: visibleUsers,
  };
}
