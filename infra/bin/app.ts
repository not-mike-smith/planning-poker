import { App } from 'aws-cdk-lib';
import { DataStack } from '../lib/data-stack.js';

const app = new App();

new DataStack(app, 'PlanningPokerDataStack', {
  description: 'Planning Poker — DynamoDB tables (app data + admin config)',
});
