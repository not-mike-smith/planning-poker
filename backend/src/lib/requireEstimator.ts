import type { UserRecord } from './records.js';
import { InvalidActionError } from './errors.js';

/** Defense against buggy clients, not adversarial ones — see SECURITY-NOTES.md. */
export function requireEstimator(user: UserRecord): void {
  if (!user.isEstimating) {
    throw new InvalidActionError('only an Estimator can do that');
  }
}
