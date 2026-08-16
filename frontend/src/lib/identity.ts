const USER_ID_STORAGE_KEY = 'planning-poker:userId';
const DISPLAY_NAME_STORAGE_KEY = 'planning-poker:displayName';

/** Anonymous per-browser identity — see project-plan.md's Authentication section. */
export function getOrCreateUserId(): string {
  const existing = window.localStorage.getItem(USER_ID_STORAGE_KEY);
  if (existing) {
    return existing;
  }
  const generated = crypto.randomUUID();
  window.localStorage.setItem(USER_ID_STORAGE_KEY, generated);
  return generated;
}

/**
 * The display name is remembered per-browser, independent of any one Poker Session's User
 * record. Leaving a session deletes that record server-side (by design — see EVENT-CONTRACT.md),
 * but the name is who you are, not a property of that one membership, so it survives here and
 * gets auto-resubmitted on the next join (see SessionView.tsx).
 */
export function getStoredDisplayName(): string | null {
  return window.localStorage.getItem(DISPLAY_NAME_STORAGE_KEY);
}

export function setStoredDisplayName(displayName: string): void {
  window.localStorage.setItem(DISPLAY_NAME_STORAGE_KEY, displayName);
}
