import { PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { DATA_TABLE_NAME, sessionMetaSk, sessionPk } from '@planning-poker/shared-types';
import { generateSessionId } from '@planning-poker/shared-types/ids';
import { docClient } from '../lib/dynamo.js';

export async function createSession(): Promise<string> {
  const sessionId = generateSessionId();
  await docClient.send(
    new PutCommand({
      TableName: DATA_TABLE_NAME,
      Item: {
        pk: sessionPk(sessionId),
        sk: sessionMetaSk(),
        status: 'open',
        createdAt: new Date().toISOString(),
      },
    }),
  );
  return sessionId;
}

export class SessionNotFoundError extends Error {}

export async function closeSession(sessionId: string): Promise<void> {
  try {
    await docClient.send(
      new UpdateCommand({
        TableName: DATA_TABLE_NAME,
        Key: { pk: sessionPk(sessionId), sk: sessionMetaSk() },
        UpdateExpression: 'SET #status = :closed',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeNames: { '#status': 'status' },
        ExpressionAttributeValues: { ':closed': 'closed' },
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'ConditionalCheckFailedException') {
      throw new SessionNotFoundError(`no session found with id ${sessionId}`);
    }
    throw err;
  }
}
