import { DeleteCommand, GetCommand, PutCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, dataTableName } from './dynamo.js';
import { roundSk, sessionPk, tableSk } from './keys.js';
import type { RoundRecord, TableRecord } from './records.js';

export async function getRound(
  sessionId: string,
  roundId: string,
): Promise<RoundRecord | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: roundSk(roundId) },
    }),
  );
  return result.Item ? toRoundRecord(result.Item) : undefined;
}

export async function putRound(sessionId: string, round: RoundRecord): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: dataTableName(),
      Item: { pk: sessionPk(sessionId), sk: roundSk(round.roundId), ...round },
    }),
  );
}

export async function deleteRound(sessionId: string, roundId: string): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: roundSk(roundId) },
    }),
  );
}

/** Returns the default empty Table (no round on it) if nothing's been written yet — see DATA-MODEL.md. */
export async function getTable(sessionId: string): Promise<TableRecord> {
  const result = await docClient.send(
    new GetCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: tableSk() },
    }),
  );
  return { currentRoundId: (result.Item?.currentRoundId as string | undefined) ?? null };
}

export async function putTable(sessionId: string, table: TableRecord): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: dataTableName(),
      Item: { pk: sessionPk(sessionId), sk: tableSk(), currentRoundId: table.currentRoundId },
    }),
  );
}

function toRoundRecord(item: Record<string, unknown>): RoundRecord {
  return {
    roundId: item.roundId as string,
    ticketId: item.ticketId as string,
    ticketTitle: item.ticketTitle as string,
    estimatedFieldTypeId: item.estimatedFieldTypeId as string,
    estimatedFieldName: item.estimatedFieldName as string,
    phase: item.phase as RoundRecord['phase'],
    createdAt: item.createdAt as string,
  };
}
