import { GetCommand, ScanCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, adminConfigTableName } from './dynamo.js';
import { fieldTypeMetaSk, fieldTypePk } from './keys.js';
import type { FieldTypeRecord } from './records.js';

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
