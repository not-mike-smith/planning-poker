import { GetCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, dataTableName } from './dynamo.js';
import { sessionPk, sessionMetaSk } from './keys.js';
import type { SessionRecord } from './records.js';

export async function getSession(sessionId: string): Promise<SessionRecord | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: sessionMetaSk() },
    }),
  );
  if (!result.Item) {
    return undefined;
  }
  return {
    sessionId,
    status: result.Item.status,
    createdAt: result.Item.createdAt,
  };
}
