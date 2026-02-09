import * as cdk from 'aws-cdk-lib';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import * as events from 'aws-cdk-lib/aws-events';
import * as targets from 'aws-cdk-lib/aws-events-targets';
import { Construct } from 'constructs';

interface MessagingStackProps extends cdk.StackProps {
  serviceName: string;
}

export class MessagingStack extends cdk.Stack {
  public readonly queue: sqs.Queue;
  public readonly eventBus: events.IEventBus;

  constructor(scope: Construct, id: string, props: MessagingStackProps) {
    super(scope, id, props);

    // Dead Letter Queue (para mensajes que fallan)
    const dlq = new sqs.Queue(this, 'ProductsDLQ', {
      queueName: `${props.serviceName}-dlq`,
      retentionPeriod: cdk.Duration.days(14),
    });

    // SQS Queue principal
    this.queue = new sqs.Queue(this, 'ProductsQueue', {
      queueName: `${props.serviceName}-queue`,
      
      // Visibility timeout (tiempo que un mensaje está "invisible" mientras se procesa)
      visibilityTimeout: cdk.Duration.seconds(300), // 5 minutos
      
      // Retention period
      retentionPeriod: cdk.Duration.days(4),
      
      // Dead letter queue
      deadLetterQueue: {
        queue: dlq,
        maxReceiveCount: 3, // Después de 3 intentos fallidos, va a DLQ
      },
    });

    // EventBridge - usar el bus por defecto o crear uno custom
    // Para empezar, usamos el default event bus
    this.eventBus = events.EventBus.fromEventBusName(
      this,
      'DefaultEventBus',
      'default'
    );

    // Regla de EventBridge: escuchar eventos de otros servicios
    // Ejemplo: escuchar eventos de "order.created" (cuando Orders lo implemente)
    const orderCreatedRule = new events.Rule(this, 'OrderCreatedRule', {
      eventBus: this.eventBus,
      ruleName: `${props.serviceName}-order-created-rule`,
      description: 'Route order.created events to Products SQS',
      
      eventPattern: {
        source: ['orders-service'], // Del servicio Orders
        detailType: ['OrderCreated'],
      },
    });

    // Target: enviar eventos a nuestra SQS queue
    orderCreatedRule.addTarget(new targets.SqsQueue(this.queue));

    // Outputs
    new cdk.CfnOutput(this, 'QueueUrl', {
      value: this.queue.queueUrl,
      description: 'SQS Queue URL',
      exportName: `${props.serviceName}-queue-url`,
    });

    new cdk.CfnOutput(this, 'QueueArn', {
      value: this.queue.queueArn,
      description: 'SQS Queue ARN',
    });

    new cdk.CfnOutput(this, 'DLQUrl', {
      value: dlq.queueUrl,
      description: 'Dead Letter Queue URL',
    });
  }
}