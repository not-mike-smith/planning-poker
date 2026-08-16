export {
  sessionPk,
  sessionMetaSk,
  ticketSk,
  ticketSkPrefix,
  roundSk,
  tableSk,
  fieldTypePk,
  fieldTypeMetaSk,
  cardSk,
  cardSkPrefix,
} from '@planning-poker/shared-types';

export const userSk = (userId: string): string => `USER#${userId}`;
export const userSkPrefix = 'USER#';
export const connectionSk = (connectionId: string): string => `CONN#${connectionId}`;
export const connectionLookupPk = (connectionId: string): string => `CONNECTION#${connectionId}`;
export const connectionLookupSk = (): string => 'META';
export const eventSk = (createdAtIso: string, disambiguator: string): string =>
  `EVENT#${createdAtIso}#${disambiguator}`;
