import { randomBytes } from 'node:crypto';

/** 144 bits of entropy, URL-safe. This is the security boundary for a session — see SECURITY-NOTES.md. */
export function generateSessionId(): string {
  return randomBytes(18).toString('base64url');
}

export function generateUserId(): string {
  return randomBytes(16).toString('base64url');
}

export function generateEventDisambiguator(): string {
  return randomBytes(4).toString('hex');
}
