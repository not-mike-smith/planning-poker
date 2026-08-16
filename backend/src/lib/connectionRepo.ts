import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { CONNECTION_TTL_SECONDS } from '@planning-poker/shared-types';
import { docClient, dataTableName } from './dynamo.js';
import { connectionLookupPk, connectionLookupSk, connectionSk, sessionPk } from './keys.js';

export interface ConnectionLookup {
  sessionId: string;
  userId: string;
}

export async function putConnection(
  sessionId: string,
  connectionId: string,
  userId: string,
  nowMs: number,
): Promise<void> {
  const ttl = Math.floor(nowMs / 1000) + CONNECTION_TTL_SECONDS;
  await Promise.all([
    docClient.send(
      new PutCommand({
        TableName: dataTableName(),
        Item: {
          pk: sessionPk(sessionId),
          sk: connectionSk(connectionId),
          connectionId,
          userId,
          ttl,
        },
      }),
    ),
    docClient.send(
      new PutCommand({
        TableName: dataTableName(),
        Item: {
          pk: connectionLookupPk(connectionId),
          sk: connectionLookupSk(),
          sessionId,
          userId,
          ttl,
        },
      }),
    ),
  ]);
}

export async function getConnectionLookup(
  connectionId: string,
): Promise<ConnectionLookup | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: dataTableName(),
      Key: { pk: connectionLookupPk(connectionId), sk: connectionLookupSk() },
    }),
  );
  if (!result.Item) {
    return undefined;
  }
  return { sessionId: result.Item.sessionId, userId: result.Item.userId };
}

export async function deleteConnection(sessionId: string, connectionId: string): Promise<void> {
  await Promise.all([
    docClient.send(
      new DeleteCommand({
        TableName: dataTableName(),
        Key: { pk: sessionPk(sessionId), sk: connectionSk(connectionId) },
      }),
    ),
    docClient.send(
      new DeleteCommand({
        TableName: dataTableName(),
        Key: { pk: connectionLookupPk(connectionId), sk: connectionLookupSk() },
      }),
    ),
  ]);
}

export async function listConnectionIds(sessionId: string): Promise<string[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: dataTableName(),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': sessionPk(sessionId), ':prefix': 'CONN#' },
    }),
  );
  return (result.Items ?? []).map((item) => item.connectionId as string);
}
