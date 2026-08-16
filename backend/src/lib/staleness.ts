import { USER_STALE_AFTER_MS } from '@planning-poker/shared-types';

export function isStale(lastSeenAtMs: number, nowMs: number): boolean {
  return nowMs - lastSeenAtMs > USER_STALE_AFTER_MS;
}
