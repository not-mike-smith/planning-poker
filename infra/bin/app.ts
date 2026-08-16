import { App } from 'aws-cdk-lib';
import { DataStack } from '../lib/data-stack.js';
import { ApiStack } from '../lib/api-stack.js';
import { FrontendStack } from '../lib/frontend-stack.js';

const app = new App();

const dataStack = new DataStack(app, 'PlanningPokerDataStack', {
  description: 'Planning Poker — DynamoDB tables (app data + admin config)',
});

const apiStack = new ApiStack(app, 'PlanningPokerApiStack', {
  description: 'Planning Poker — WebSocket API + Lambda handlers',
  dataTable: dataStack.pokerDataTable,
  adminConfigTable: dataStack.pokerAdminConfigTable,
});

new FrontendStack(app, 'PlanningPokerFrontendStack', {
  description: 'Planning Poker — S3 + CloudFront static frontend hosting',
  webSocketUrl: apiStack.webSocketUrl,
});
