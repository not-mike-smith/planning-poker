import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({});
export const docClient = DynamoDBDocumentClient.from(client, {
  marshallOptions: { removeUndefinedValues: true },
});

export function dataTableName(): string {
  const name = process.env.DATA_TABLE_NAME;
  if (!name) {
    throw new Error('DATA_TABLE_NAME environment variable is not set');
  }
  return name;
}

export function adminConfigTableName(): string {
  const name = process.env.ADMIN_CONFIG_TABLE_NAME;
  if (!name) {
    throw new Error('ADMIN_CONFIG_TABLE_NAME environment variable is not set');
  }
  return name;
}
