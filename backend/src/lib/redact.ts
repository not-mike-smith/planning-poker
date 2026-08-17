import type { RoundPhase } from '@planning-poker/shared-types';
import type { RoundSelectionRecord } from './records.js';

export interface RedactedSelection {
  hasPosted: boolean;
  cardId: string | null;
  value: number | null;
  description: string | null;
}

/**
 * The single safety-critical function in this app: while a Round is not yet `closed`, nobody's
 * card value — including the poster's own — ever leaves this function. Only `hasPosted` does.
 * Kept pure and isolated on purpose so it's exhaustively unit-testable; see EVENT-CONTRACT.md.
 */
export function redactSelection(
  selection: RoundSelectionRecord | undefined,
  phase: RoundPhase,
): RedactedSelection {
  if (!selection) {
    return { hasPosted: false, cardId: null, value: null, description: null };
  }
  if (phase !== 'closed') {
    return { hasPosted: true, cardId: null, value: null, description: null };
  }
  return {
    hasPosted: true,
    cardId: selection.cardId,
    value: selection.value,
    description: selection.description,
  };
}
