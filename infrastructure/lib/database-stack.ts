import * as cdk from 'aws-cdk-lib';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import { Construct } from 'constructs';

interface DatabaseStackProps extends cdk.StackProps {
  serviceName: string;
}

export class DatabaseStack extends cdk.Stack {
  public readonly table: dynamodb.Table;

  constructor(scope: Construct, id: string, props: DatabaseStackProps) {
    super(scope, id, props);

    // Tabla DynamoDB para productos
    this.table = new dynamodb.Table(this, 'ProductsTable', {
      tableName: `${props.serviceName}-products`,
      
      // Partition key
      partitionKey: {
        name: 'id',
        type: dynamodb.AttributeType.STRING,
      },

      // Billing mode
      billingMode: dynamodb.BillingMode.PAY_PER_REQUEST, // On-demand (sin gestión de capacidad)

      // Encryption
      encryption: dynamodb.TableEncryption.AWS_MANAGED,

      // Point-in-time recovery
      //pointInTimeRecoverySpecification: true,

      // Removal policy (CUIDADO: en producción usar RETAIN)
      removalPolicy: cdk.RemovalPolicy.DESTROY, // Para desarrollo
    });

    // Outputs
    new cdk.CfnOutput(this, 'TableName', {
      value: this.table.tableName,
      description: 'DynamoDB Table Name',
      exportName: `${props.serviceName}-table-name`,
    });

    new cdk.CfnOutput(this, 'TableArn', {
      value: this.table.tableArn,
      description: 'DynamoDB Table ARN',
    });
  }
}