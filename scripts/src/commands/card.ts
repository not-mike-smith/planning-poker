import { DeleteCommand, PutCommand, QueryCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import {
  ADMIN_CONFIG_TABLE_NAME,
  cardSk,
  cardSkPrefix,
  computeReorderSwap,
  fieldTypePk,
  nextSortOrder,
} from '@planning-poker/shared-types';
import { generateId } from '@planning-poker/shared-types/ids';
import { docClient } from '../lib/dynamo.js';

export class CardNotFoundError extends Error {}

export interface CardSummary {
  cardId: string;
  value: number;
  description: string;
  sortOrder: number;
}

export async function listCards(estimatedFieldTypeId: string): Promise<CardSummary[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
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
    .sort((a, b) => a.sortOrder - b.sortOrder);
}

export async function addCard(
  estimatedFieldTypeId: string,
  value: number,
  description: string,
): Promise<string> {
  const existing = await listCards(estimatedFieldTypeId);
  const cardId = generateId();
  const sortOrder = nextSortOrder(existing.map((c) => ({ id: c.cardId, sortOrder: c.sortOrder })));
  await docClient.send(
    new PutCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      Item: {
        pk: fieldTypePk(estimatedFieldTypeId),
        sk: cardSk(cardId),
        cardId,
        value,
        description,
        sortOrder,
      },
    }),
  );
  return cardId;
}

export async function removeCard(estimatedFieldTypeId: string, cardId: string): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      Key: { pk: fieldTypePk(estimatedFieldTypeId), sk: cardSk(cardId) },
    }),
  );
}

export async function editCardValue(
  estimatedFieldTypeId: string,
  cardId: string,
  value: number,
): Promise<void> {
  await updateCardField(estimatedFieldTypeId, cardId, 'value', value);
}

export async function editCardDescription(
  estimatedFieldTypeId: string,
  cardId: string,
  description: string,
): Promise<void> {
  await updateCardField(estimatedFieldTypeId, cardId, 'description', description);
}

async function updateCardField(
  estimatedFieldTypeId: string,
  cardId: string,
  field: 'value' | 'description',
  newValue: number | string,
): Promise<void> {
  try {
    await docClient.send(
      new UpdateCommand({
        TableName: ADMIN_CONFIG_TABLE_NAME,
        Key: { pk: fieldTypePk(estimatedFieldTypeId), sk: cardSk(cardId) },
        UpdateExpression: 'SET #f = :v',
        ConditionExpression: 'attribute_exists(pk)',
        ExpressionAttributeNames: { '#f': field },
        ExpressionAttributeValues: { ':v': newValue },
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'ConditionalCheckFailedException') {
      throw new CardNotFoundError(`no card ${cardId} for field type ${estimatedFieldTypeId}`);
    }
    throw err;
  }
}

/** Returns false if the card is already at the boundary in that direction (no-op). */
export async function reorderCard(
  estimatedFieldTypeId: string,
  cardId: string,
  direction: 'up' | 'down',
): Promise<boolean> {
  const cards = await listCards(estimatedFieldTypeId);
  const swap = computeReorderSwap(
    cards.map((c) => ({ id: c.cardId, sortOrder: c.sortOrder })),
    cardId,
    direction,
  );
  if (!swap) {
    return false;
  }
  await Promise.all([
    updateSortOrder(estimatedFieldTypeId, swap.targetId, swap.targetNewSortOrder),
    updateSortOrder(estimatedFieldTypeId, swap.neighborId, swap.neighborNewSortOrder),
  ]);
  return true;
}

async function updateSortOrder(
  estimatedFieldTypeId: string,
  cardId: string,
  sortOrder: number,
): Promise<void> {
  await docClient.send(
    new UpdateCommand({
      TableName: ADMIN_CONFIG_TABLE_NAME,
      Key: { pk: fieldTypePk(estimatedFieldTypeId), sk: cardSk(cardId) },
      UpdateExpression: 'SET sortOrder = :s',
      ExpressionAttributeValues: { ':s': sortOrder },
    }),
  );
}
