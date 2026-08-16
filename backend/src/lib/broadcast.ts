import {
  ApiGatewayManagementApiClient,
  PostToConnectionCommand,
} from '@aws-sdk/client-apigatewaymanagementapi';
import type { ServerMessage } from '@planning-poker/shared-types';
import { deleteConnection, listConnectionIds } from './connectionRepo.js';

const clientsByEndpoint = new Map<string, ApiGatewayManagementApiClient>();

function clientFor(endpoint: string): ApiGatewayManagementApiClient {
  let client = clientsByEndpoint.get(endpoint);
  if (!client) {
    client = new ApiGatewayManagementApiClient({ endpoint });
    clientsByEndpoint.set(endpoint, client);
  }
  return client;
}

export async function sendToConnection(
  connectionId: string,
  endpoint: string,
  message: ServerMessage,
): Promise<void> {
  await clientFor(endpoint).send(
    new PostToConnectionCommand({
      ConnectionId: connectionId,
      Data: Buffer.from(JSON.stringify(message)),
    }),
  );
}

/** Pushes `message` to every connection currently tracked for `sessionId`, pruning any that have gone away. */
export async function broadcastToSession(
  sessionId: string,
  endpoint: string,
  message: ServerMessage,
): Promise<void> {
  const connectionIds = await listConnectionIds(sessionId);
  await Promise.all(
    connectionIds.map(async (connectionId) => {
      try {
        await sendToConnection(connectionId, endpoint, message);
      } catch (err) {
        if (isGoneException(err)) {
          await deleteConnection(sessionId, connectionId).catch(() => undefined);
        } else {
          throw err;
        }
      }
    }),
  );
}

function isGoneException(err: unknown): boolean {
  return (
    typeof err === 'object' && err !== null && (err as { name?: unknown }).name === 'GoneException'
  );
}
