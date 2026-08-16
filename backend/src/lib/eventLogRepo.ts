import { PutCommand } from '@aws-sdk/lib-dynamodb';
import type { DomainEvent } from '@planning-poker/shared-types';
import { generateEventDisambiguator } from '@planning-poker/shared-types/ids';
import { docClient, dataTableName } from './dynamo.js';
import { eventSk, sessionPk } from './keys.js';

export async function writeEvent(
  sessionId: string,
  event: DomainEvent,
  actorUserId: string,
  nowMs: number,
): Promise<void> {
  const createdAt = new Date(nowMs).toISOString();
  await docClient.send(
    new PutCommand({
      TableName: dataTableName(),
      Item: {
        pk: sessionPk(sessionId),
        sk: eventSk(createdAt, generateEventDisambiguator()),
        ...event,
        actorUserId,
        createdAt,
      },
    }),
  );
}
