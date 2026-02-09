import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { VpcStack } from '../lib/vpc-stack';
import { DatabaseStack } from '../lib/database-stack';
import { ComputeStack } from '../lib/compute-stack';
import { MessagingStack } from '../lib/messaging-stack';

const app = new cdk.App();

// Configuración
const env = {
  account: process.env.CDK_DEFAULT_ACCOUNT || '898388469917',
  region: process.env.CDK_DEFAULT_REGION || 'us-east-1',
};

const serviceName = 'products-ms';

// Stack 1: VPC (base de red)
const vpcStack = new VpcStack(app, `${serviceName}-vpc-stack`, {
  env,
  serviceName,
});

// Stack 2: Database (DynamoDB)
const databaseStack = new DatabaseStack(app, `${serviceName}-database`, {
  env,
  serviceName,
});

// Stack 3: Messaging (EventBridge, SQS)
const messagingStack = new MessagingStack(app, `${serviceName}-messaging`, {
  env,
  serviceName,
});

// Stack 4: Compute (ECS, ALB) - depende de VPC y Database
const computeStack = new ComputeStack(app, `${serviceName}-compute`, {
  env,
  serviceName,
  vpc: vpcStack.vpc,
  dynamoTable: databaseStack.table,
  sqsQueue: messagingStack.queue,
});

// Tags globales
cdk.Tags.of(app).add('Service', serviceName);
cdk.Tags.of(app).add('ManagedBy', 'CDK');