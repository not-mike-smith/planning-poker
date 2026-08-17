import { DeleteCommand, GetCommand, PutCommand, UpdateCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, dataTableName } from './dynamo.js';
import { roundSk, sessionPk, tableSk } from './keys.js';
import type {
  RoundRecord,
  RoundResultsRecord,
  RoundSelectionRecord,
  TableRecord,
} from './records.js';
import { InvalidActionError } from './errors.js';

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
    cardPool: (item.cardPool ?? []) as RoundRecord['cardPool'],
    selections: (item.selections ?? {}) as RoundRecord['selections'],
    repointRequestedBy: (item.repointRequestedBy ?? []) as string[],
    results: (item.results ?? null) as RoundResultsRecord | null,
  };
}

/**
 * All four functions below use a `ConditionExpression` on `phase` rather than a get-then-put, so
 * a client retrying a stale action (or two Facilitators clicking Activate at once) fails loudly
 * instead of corrupting state. `postCardSelection`/`removeCardSelection` additionally update only
 * `selections.{userId}` — a targeted attribute path, not the whole item — so two Estimators
 * posting at the same moment can never clobber each other's entry the way a read-modify-write
 * on the full Round item would. See DATA-MODEL.md.
 */
async function conditionalUpdate(
  sessionId: string,
  roundId: string,
  params: {
    UpdateExpression: string;
    ConditionExpression: string;
    ExpressionAttributeNames?: Record<string, string>;
    ExpressionAttributeValues: Record<string, unknown>;
    failureMessage: string;
  },
): Promise<void> {
  try {
    await docClient.send(
      new UpdateCommand({
        TableName: dataTableName(),
        Key: { pk: sessionPk(sessionId), sk: roundSk(roundId) },
        UpdateExpression: params.UpdateExpression,
        ConditionExpression: params.ConditionExpression,
        ExpressionAttributeNames: params.ExpressionAttributeNames,
        ExpressionAttributeValues: params.ExpressionAttributeValues,
      }),
    );
  } catch (err) {
    if (err instanceof Error && err.name === 'ConditionalCheckFailedException') {
      throw new InvalidActionError(params.failureMessage);
    }
    throw err;
  }
}

/**
 * A Round is born Active (see roundLogic.ts#createActiveRound), so this is only ever reachable
 * as a "Reset" of a Closed Round — reopening Card selection and wiping its prior selections,
 * repoint requests, and results.
 */
export async function activateRound(sessionId: string, roundId: string): Promise<void> {
  await conditionalUpdate(sessionId, roundId, {
    UpdateExpression:
      'SET phase = :active, selections = :emptyMap, repointRequestedBy = :emptyList, results = :null',
    ConditionExpression: 'phase = :closed',
    ExpressionAttributeValues: {
      ':active': 'active',
      ':closed': 'closed',
      ':emptyMap': {},
      ':emptyList': [],
      ':null': null,
    },
    failureMessage: 'only a Closed Round can be reset',
  });
}

export async function closeRoundRecord(
  sessionId: string,
  roundId: string,
  results: RoundResultsRecord,
): Promise<void> {
  await conditionalUpdate(sessionId, roundId, {
    UpdateExpression: 'SET phase = :closed, results = :results',
    ConditionExpression: 'phase = :active',
    ExpressionAttributeValues: { ':closed': 'closed', ':active': 'active', ':results': results },
    failureMessage: 'only an Active Round can be closed',
  });
}

export async function postCardSelection(
  sessionId: string,
  roundId: string,
  userId: string,
  selection: RoundSelectionRecord,
): Promise<void> {
  await conditionalUpdate(sessionId, roundId, {
    UpdateExpression: 'SET selections.#uid = :sel',
    ConditionExpression: 'phase = :active',
    ExpressionAttributeNames: { '#uid': userId },
    ExpressionAttributeValues: { ':sel': selection, ':active': 'active' },
    failureMessage: 'can only post a Card while the Round is Active',
  });
}

export async function removeCardSelection(
  sessionId: string,
  roundId: string,
  userId: string,
): Promise<void> {
  await conditionalUpdate(sessionId, roundId, {
    UpdateExpression: 'REMOVE selections.#uid',
    ConditionExpression: 'phase = :active AND attribute_exists(selections.#uid)',
    ExpressionAttributeNames: { '#uid': userId },
    ExpressionAttributeValues: { ':active': 'active' },
    failureMessage: 'no Card selection to withdraw',
  });
}
