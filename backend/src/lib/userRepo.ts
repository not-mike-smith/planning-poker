import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { USER_TTL_SECONDS } from '@planning-poker/shared-types';
import { docClient, dataTableName } from './dynamo.js';
import { sessionPk, userSk, userSkPrefix } from './keys.js';
import type { UserRecord } from './records.js';

export async function getUser(sessionId: string, userId: string): Promise<UserRecord | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: userSk(userId) },
    }),
  );
  if (!result.Item) {
    return undefined;
  }
  return toUserRecord(result.Item);
}

export async function listUsers(sessionId: string): Promise<UserRecord[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: dataTableName(),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': sessionPk(sessionId), ':prefix': userSkPrefix },
    }),
  );
  return (result.Items ?? []).map(toUserRecord);
}

export async function putUser(sessionId: string, user: UserRecord): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: dataTableName(),
      Item: {
        pk: sessionPk(sessionId),
        sk: userSk(user.userId),
        userId: user.userId,
        displayName: user.displayName,
        isEstimating: user.isEstimating,
        isFacilitator: user.isFacilitator,
        lastSeenAtMs: user.lastSeenAtMs,
        ttl: Math.floor(user.lastSeenAtMs / 1000) + USER_TTL_SECONDS,
      },
    }),
  );
}

export async function deleteUser(sessionId: string, userId: string): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: userSk(userId) },
    }),
  );
}

function toUserRecord(item: Record<string, unknown>): UserRecord {
  return {
    userId: item.userId as string,
    displayName: item.displayName as string,
    isEstimating: item.isEstimating as boolean,
    isFacilitator: item.isFacilitator as boolean,
    lastSeenAtMs: item.lastSeenAtMs as number,
  };
}
