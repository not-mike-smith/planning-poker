import type { APIGatewayProxyResultV2, APIGatewayProxyWebsocketEventV2 } from 'aws-lambda';
import { deleteConnection, getConnectionLookup } from '../lib/connectionRepo.js';

// Deliberately does not touch the User item or broadcast anything: a dropped connection (tab
// close, network blip, laptop sleep) is not the same as leaving the session. Roster visibility
// is governed by User staleness (see lib/staleness.ts), not by live connection count.
export async function handler(
  event: APIGatewayProxyWebsocketEventV2,
): Promise<APIGatewayProxyResultV2> {
  const connectionId = event.requestContext.connectionId;
  const lookup = await getConnectionLookup(connectionId);
  if (lookup) {
    await deleteConnection(lookup.sessionId, connectionId);
  }
  return { statusCode: 200, body: 'disconnected' };
}
