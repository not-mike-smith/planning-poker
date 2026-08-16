/** Canonical DynamoDB key format for a Session item, shared by the backend and the admin CLI. */
export const sessionPk = (sessionId: string): string => `SESSION#${sessionId}`;
export const sessionMetaSk = (): string => 'META';
