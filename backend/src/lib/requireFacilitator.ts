import type { UserRecord } from './records.js';
import { InvalidActionError } from './errors.js';

/** Defense against buggy clients, not adversarial ones — see SECURITY-NOTES.md. */
export function requireFacilitator(user: UserRecord): void {
  if (!user.isFacilitator) {
    throw new InvalidActionError('only a Facilitator can do that');
  }
}
