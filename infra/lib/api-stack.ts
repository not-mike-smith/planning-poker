import { CfnOutput, Duration, Stack, type StackProps } from 'aws-cdk-lib';
import * as apigwv2 from 'aws-cdk-lib/aws-apigatewayv2';
import type { Table } from 'aws-cdk-lib/aws-dynamodb';
import { PolicyStatement, ServicePrincipal } from 'aws-cdk-lib/aws-iam';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import type { Construct } from 'constructs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const HANDLERS_DIR = path.join(__dirname, '../../backend/src/handlers');
const WEBSOCKET_STAGE_NAME = 'prod';

export interface ApiStackProps extends StackProps {
  dataTable: Table;
  adminConfigTable: Table;
}

export class ApiStack extends Stack {
  public readonly webSocketUrl: string;

  constructor(scope: Construct, id: string, props: ApiStackProps) {
    super(scope, id, props);

    const makeHandlerFunction = (name: string): NodejsFunction =>
      new NodejsFunction(this, `${name[0]?.toUpperCase()}${name.slice(1)}Function`, {
        entry: path.join(HANDLERS_DIR, `${name}.ts`),
        handler: 'handler',
        runtime: Runtime.NODEJS_22_X,
        memorySize: 256,
        timeout: Duration.seconds(10),
        environment: {
          DATA_TABLE_NAME: props.dataTable.tableName,
          ADMIN_CONFIG_TABLE_NAME: props.adminConfigTable.tableName,
        },
        // Bundle our exact pinned @aws-sdk versions rather than relying on whatever version the
        // Lambda runtime happens to ship, consistent with DEPENDENCY-POLICY.md.
        bundling: { minify: true, sourceMap: true, externalModules: [] },
      });

    const connectFn = makeHandlerFunction('connect');
    const disconnectFn = makeHandlerFunction('disconnect');
    const defaultFn = makeHandlerFunction('default');
    const handlerFunctions = [connectFn, disconnectFn, defaultFn];

    for (const fn of handlerFunctions) {
      props.dataTable.grantReadWriteData(fn);
      // Read-only, per SECURITY-NOTES.md: the app can look up Estimated Field types/Cards but
      // can never create or edit them — only the offline admin CLI can, with the admin's own
      // AWS credentials.
      props.adminConfigTable.grantReadData(fn);
    }

    const api = new apigwv2.CfnApi(this, 'WebSocketApi', {
      name: 'PlanningPokerWebSocketApi',
      protocolType: 'WEBSOCKET',
      routeSelectionExpression: '$request.body.action',
    });

    const apiExecutionArnPrefix = `arn:aws:execute-api:${this.region}:${this.account}:${api.ref}`;
    for (const fn of handlerFunctions) {
      fn.addToRolePolicy(
        new PolicyStatement({
          actions: ['execute-api:ManageConnections'],
          resources: [`${apiExecutionArnPrefix}/*/*/@connections/*`],
        }),
      );
    }

    const routes: apigwv2.CfnRoute[] = [];
    const addRoute = (routeKey: string, idPrefix: string, fn: NodejsFunction): void => {
      const integration = new apigwv2.CfnIntegration(this, `${idPrefix}Integration`, {
        apiId: api.ref,
        integrationType: 'AWS_PROXY',
        integrationUri: `arn:aws:apigateway:${this.region}:lambda:path/2015-03-31/functions/${fn.functionArn}/invocations`,
      });
      const route = new apigwv2.CfnRoute(this, `${idPrefix}Route`, {
        apiId: api.ref,
        routeKey,
        target: `integrations/${integration.ref}`,
      });
      routes.push(route);
      fn.addPermission(`${idPrefix}InvokePermission`, {
        principal: new ServicePrincipal('apigateway.amazonaws.com'),
        sourceArn: `${apiExecutionArnPrefix}/*/*`,
      });
    };

    addRoute('$connect', 'Connect', connectFn);
    addRoute('$disconnect', 'Disconnect', disconnectFn);
    addRoute('$default', 'Default', defaultFn);

    const deployment = new apigwv2.CfnDeployment(this, 'Deployment', { apiId: api.ref });
    deployment.node.addDependency(...routes);

    new apigwv2.CfnStage(this, 'Stage', {
      apiId: api.ref,
      deploymentId: deployment.ref,
      stageName: WEBSOCKET_STAGE_NAME,
      defaultRouteSettings: { throttlingBurstLimit: 50, throttlingRateLimit: 25 },
    });

    this.webSocketUrl = `wss://${api.ref}.execute-api.${this.region}.amazonaws.com/${WEBSOCKET_STAGE_NAME}`;
    new CfnOutput(this, 'WebSocketUrl', { value: this.webSocketUrl });
  }
}
