import type { APIGatewayEventWebsocketRequestContextV2 } from 'aws-lambda';

export function managementApiEndpoint(
  requestContext: APIGatewayEventWebsocketRequestContextV2,
): string {
  return `https://${requestContext.domainName}/${requestContext.stage}`;
}
