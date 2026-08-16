import { DeleteCommand, GetCommand, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { docClient, dataTableName } from './dynamo.js';
import { sessionPk, ticketSk, ticketSkPrefix } from './keys.js';
import type { TicketRecord } from './records.js';

export async function listTickets(sessionId: string): Promise<TicketRecord[]> {
  const result = await docClient.send(
    new QueryCommand({
      TableName: dataTableName(),
      KeyConditionExpression: 'pk = :pk AND begins_with(sk, :prefix)',
      ExpressionAttributeValues: { ':pk': sessionPk(sessionId), ':prefix': ticketSkPrefix },
    }),
  );
  return (result.Items ?? []).map(toTicketRecord);
}

export async function getTicket(
  sessionId: string,
  ticketId: string,
): Promise<TicketRecord | undefined> {
  const result = await docClient.send(
    new GetCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: ticketSk(ticketId) },
    }),
  );
  return result.Item ? toTicketRecord(result.Item) : undefined;
}

export async function putTicket(sessionId: string, ticket: TicketRecord): Promise<void> {
  await docClient.send(
    new PutCommand({
      TableName: dataTableName(),
      Item: { pk: sessionPk(sessionId), sk: ticketSk(ticket.ticketId), ...ticket },
    }),
  );
}

export async function deleteTicket(sessionId: string, ticketId: string): Promise<void> {
  await docClient.send(
    new DeleteCommand({
      TableName: dataTableName(),
      Key: { pk: sessionPk(sessionId), sk: ticketSk(ticketId) },
    }),
  );
}

function toTicketRecord(item: Record<string, unknown>): TicketRecord {
  return {
    ticketId: item.ticketId as string,
    title: item.title as string,
    sortOrder: item.sortOrder as number,
    assignments: (item.assignments ?? []) as TicketRecord['assignments'],
  };
}
