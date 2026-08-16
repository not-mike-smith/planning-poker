import {
  DeleteCommand,
  PutCommand,
  QueryCommand,
  ScanCommand,
  UpdateCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  ADMIN_CONFIG_TABLE_NAME,
  cardSkPrefix,
  fieldTypeMetaSk,
  fieldTypePk,
} from '@planning-poker/shared-types';
import { generateId } from '@planning-poker/shared-types/ids';
import { docClient } from '../lib/dynamo.js';

export class FieldTypeNotFoundError extends Error {}

export interface FieldTypeSummary {
  estimatedFieldTypeId: string;
  name: string;
}

export async function addFieldType(name: string): Promise<string> {
  const estimatedFieldTypeId = generateId();
  await docClient.send(
    new PutCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      Item: {
        pk: fieldTypePk(estimatedFieldTypeId),
        sk: fieldTypeMetaSk(),
        estimatedFieldTypeId,
        name,
      },
    }),
  );
  return estimatedFieldTypeId;
}

export async function renameFieldType(estimatedFieldTypeId: string, name: string): Promise<void> {
  try {
    await docClient.send(
      new UpdateCommand({
        TableName: ADMIN_CONFIG_TABLE_NAME,
        Key: { pk: fieldTypePk(estimatedFieldTypeId), sk: fieldTypeMetaSk() },
        UpdateExpression: 'SET #name = :name',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeNames: { '#name': 'name' },
        ExpressionAttributeValues: { ':name': name },
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'ConditionalCheckFailedException') {
      throw new FieldTypeNotFoundError(`no field type with id ${estimatedFieldTypeId}`);
    }
    throw err;
  }
}

/** Cascades: also deletes every Card in this field type's Card Pool. */
export async function removeFieldType(estimatedFieldTypeId: string): Promise<void> {
  const cards = await docClient.send(
    new QueryCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: {
        ':pk': fieldTypePk(estimatedFieldTypeId),
        ':prefix': cardSkPrefix,
      },
    }),
  );
  await Promise.all(
    (cards.Items ?? []).map((item) =>
      docClient.send(
        new DeleteCommand({
          TableName: ADMIN_CONFIG_TABLE_NAME,
          Key: { pk: item.pk, sk: item.sk },
        }),
      ),
    ),
  );
  await docClient.send(
    new DeleteCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      Key: { pk: fieldTypePk(estimatedFieldTypeId), sk: fieldTypeMetaSk() },
    }),
  );
}

export async function listFieldTypes(): Promise<FieldTypeSummary[]> {
  const result = await docClient.send(
    new ScanCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      FilterExpression: 'sk = :meta',
      ExpressionAttributeValues: { ':meta': fieldTypeMetaSk() },
    }),
  );
  return (result.Items ?? []).map((item) => ({
    estimatedFieldTypeId: item.estimatedFieldTypeId as string,
    name: item.name as string,
  }));
}
