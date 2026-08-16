import { RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { AttributeType, BillingMode, Table } from 'aws-cdk-lib/aws-dynamodb';
import { ADMIN_CONFIG_TABLE_NAME, DATA_TABLE_NAME } from '@planning-poker/shared-types';
import type { Construct } from 'constructs';

export class DataStack extends Stack {
  public readonly pokerDataTable: Table;
  public readonly pokerAdminConfigTable: Table;

  constructor(scope: Construct, id: string, props?: StackProps) {
    super(scope, id, props);

    // Single-table design, partitioned by pk = SESSION#{sessionId}. Every access pattern is
    // already scoped by sessionId (it's in the URL), so no GSIs are needed. Written to by the
    // deployed application only.
    this.pokerDataTable = new Table(this, 'PokerDataTable', {
      tableName: DATA_TABLE_NAME,
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      timeToLiveAttribute: 'ttl',
      removalPolicy: RemovalPolicy.RETAIN,
    });

    // Estimated Field types and their Card Pools. Written only by the offline admin CLI (using
    // the admin's own AWS credentials, out of band); the deployed application's Lambda role is
    // granted read-only access to this table and no write permission at all.
    this.pokerAdminConfigTable = new Table(this, 'PokerAdminConfigTable', {
      tableName: ADMIN_CONFIG_TABLE_NAME,
      partitionKey: { name: 'pk', type: AttributeType.STRING },
      sortKey: { name: 'sk', type: AttributeType.STRING },
      billingMode: BillingMode.PAY_PER_REQUEST,
      pointInTimeRecoverySpecification: { pointInTimeRecoveryEnabled: true },
      removalPolicy: RemovalPolicy.RETAIN,
    });
  }
}
