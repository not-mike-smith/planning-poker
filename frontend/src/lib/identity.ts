const STORAGE_KEY = 'planning-poker:userId';

/** Anonymous per-browser identity — see project-plan.md's Authentication section. */
export function getOrCreateUserId(): string {
  const existing = window.localStorage.getItem(STORAGE_KEY);
  if (existing) {
    return existing;
  }
  const generated = crypto.randomUUID();
  window.localStorage.setItem(STORAGE_KEY, generated);
  return generated;
}
