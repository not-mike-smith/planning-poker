import { GetCommand, QueryCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, adminConfigTableName } from './dynamo.js';
import { cardSkPrefix, fieldTypeMetaSk, fieldTypePk } from './keys.js';
import type { FieldTypeRecord, RoundCardRecord } from './records.js';

// Read-only from the app side — the Lambda role has no write grant on this table at all (see
// SECURITY-NOTES.md). A Scan is fine here: the table holds a handful of field types and their
// cards, not enough volume to justify a GSI just to avoid one.

export async function listFieldTypes(): Promise<FieldTypeRecord[]> {
  const result = await docClient.send(
    new ScanCommand({
      TableName: adminConfigTableName(),
      FilterExpression: 'sk = :meta',
      ExpressionAttributeValues: { ':meta': fieldTypeMetaSk() },
    }),
  );
  return (result.Items ?? []).map(toFieldTypeRecord);
}

export async function getFieldType(
  estimatedFieldTypeId: string,
): Promise<FieldTypeRecord | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: adminConfigTableName(),
      Key: { pk: fieldTypePk(estimatedFieldTypeId), sk: fieldTypeMetaSk() },
    }),
  );
  return result.Item ? toFieldTypeRecord(result.Item) : undefined;
}

function toFieldTypeRecord(item: Record<string, unknown>): FieldTypeRecord {
  return { estimatedFieldTypeId: item.estimatedFieldTypeId as string, name: item.name as string };
}

/**
 * Cards, sorted by their Admin-config sortOrder. Used only to snapshot a Round's Card Pool at
 * creation time (`roundLogic.ts#createActiveRound`) — the app never reads Cards live elsewhere.
 */
export async function listCards(estimatedFieldTypeId: string): Promise<RoundCardRecord[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: adminConfigTableName(),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': fieldTypePk(estimatedFieldTypeId),
        ':prefix': cardSkPrefix,
      },
    }),
  );
  return (result.Items ?? [])
    .map((item) => ({
      cardId: item.cardId as string,
      value: item.value as number,
      description: item.description as string,
      sortOrder: item.sortOrder as number,
    }))
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map(({ cardId, value, description }) => ({ cardId, value, description }));
}
