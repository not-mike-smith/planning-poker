/** Canonical DynamoDB key formats, shared by the backend and the admin CLI so they never drift. */

// PlanningPoker-Data — pk = SESSION#{sessionId} for every item type in a session.
export const sessionPk = (sessionId: string): string => `SESSION#${sessionId}`;
export const sessionMetaSk = (): string => 'META';
export const ticketSk = (ticketId: string): string => `TICKET#${ticketId}`;
export const ticketSkPrefix = 'TICKET#';
export const roundSk = (roundId: string): string => `ROUND#${roundId}`;
export const tableSk = (): string => 'TABLE';

// PlanningPoker-AdminConfig — pk = FIELDTYPE#{estimatedFieldTypeId}.
export const fieldTypePk = (estimatedFieldTypeId: string): string =>
  `FIELDTYPE#${estimatedFieldTypeId}`;
export const fieldTypeMetaSk = (): string => 'META';
export const cardSk = (cardId: string): string => `CARD#${cardId}`;
export const cardSkPrefix = 'CARD#';
