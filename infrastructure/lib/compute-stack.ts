import * as cdk from 'aws-cdk-lib';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as dynamodb from 'aws-cdk-lib/aws-dynamodb';
import * as sqs from 'aws-cdk-lib/aws-sqs';
import { Construct } from 'constructs';

interface ComputeStackProps extends cdk.StackProps {
  serviceName: string;
  vpc: ec2.Vpc;
  dynamoTable: dynamodb.Table;
  sqsQueue: sqs.Queue;
}

export class ComputeStack extends cdk.Stack {
  public readonly cluster: ecs.Cluster;
  public readonly service: ecs.FargateService;
  public readonly loadBalancer: elbv2.ApplicationLoadBalancer;

  constructor(scope: Construct, id: string, props: ComputeStackProps) {
    super(scope, id, props);

    // ECR Repository para la imagen Docker
    const repository = new ecr.Repository(this, 'ProductsRepository', {
      repositoryName: `${props.serviceName}`,
      removalPolicy: cdk.RemovalPolicy.DESTROY, // Para desarrollo
      emptyOnDelete: true, // Para desarrollo
    });

    // ECS Cluster
    this.cluster = new ecs.Cluster(this, 'ProductsCluster', {
      clusterName: `${props.serviceName}-cluster`,
      vpc: props.vpc,
      enableFargateCapacityProviders: true, // Métricas avanzadas
    });

    // Application Load Balancer
    this.loadBalancer = new elbv2.ApplicationLoadBalancer(this, 'ProductsALB', {
      loadBalancerName: `${props.serviceName}-alb`,
      vpc: props.vpc,
      internetFacing: true, // Accesible desde internet
    });

    const albSecurityGroup = new ec2.SecurityGroup(this, 'ALBSecurityGroup', {
      vpc: props.vpc,
      description: 'Security group for ALB',
      allowAllOutbound: true,
    });

    // Permitir tráfico HTTP desde internet
    albSecurityGroup.addIngressRule(
      ec2.Peer.anyIpv4(),
      ec2.Port.tcp(80),
      'Allow HTTP from anywhere'
    );

    // Asignar security group al ALB
    this.loadBalancer.addSecurityGroup(albSecurityGroup);

    // Target Group
    const targetGroup = new elbv2.ApplicationTargetGroup(this, 'ProductsTargetGroup', {
      targetGroupName: `${props.serviceName}-tg`,
      port: 3000, // Puerto donde corre NestJS
      protocol: elbv2.ApplicationProtocol.HTTP,
      vpc: props.vpc,
      targetType: elbv2.TargetType.IP, // Para Fargate
      
      healthCheck: {
        path: '/health', // Endpoint de health check en NestJS
        interval: cdk.Duration.seconds(30),
        timeout: cdk.Duration.seconds(5),
        healthyThresholdCount: 2,
        unhealthyThresholdCount: 3,
      },
    });

    // Listener del ALB
    const listener = this.loadBalancer.addListener('ProductsListener', {
      port: 80,
      protocol: elbv2.ApplicationProtocol.HTTP,
      defaultTargetGroups: [targetGroup],
    });

    // CloudWatch Log Group
    const logGroup = new logs.LogGroup(this, 'ProductsLogGroup', {
      logGroupName: `/ecs/${props.serviceName}`,
      retention: logs.RetentionDays.ONE_WEEK, // Para desarrollo
      removalPolicy: cdk.RemovalPolicy.DESTROY,
    });

    // Task Execution Role (para pull de imagen y logs)
    const executionRole = new iam.Role(this, 'ProductsExecutionRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
      managedPolicies: [
        iam.ManagedPolicy.fromAwsManagedPolicyName('service-role/AmazonECSTaskExecutionRolePolicy'),
      ],
    });

    // Task Role (permisos para la aplicación)
    const taskRole = new iam.Role(this, 'ProductsTaskRole', {
      assumedBy: new iam.ServicePrincipal('ecs-tasks.amazonaws.com'),
    });

    // Dar permisos a DynamoDB
    props.dynamoTable.grantReadWriteData(taskRole);

    // Dar permisos a SQS
    props.sqsQueue.grantConsumeMessages(taskRole);

    // Dar permisos a EventBridge (publicar eventos)
    taskRole.addToPolicy(new iam.PolicyStatement({
      effect: iam.Effect.ALLOW,
      actions: ['events:PutEvents'],
      resources: [`arn:aws:events:${this.region}:${this.account}:event-bus/default`],
    }));

    // Task Definition
    const taskDefinition = new ecs.FargateTaskDefinition(this, 'ProductsTaskDef', {
      family: `${props.serviceName}`,
      cpu: 256, // 0.25 vCPU
      memoryLimitMiB: 512, // 0.5 GB
      executionRole,
      taskRole,
    });

    // Container
    const container = taskDefinition.addContainer('ProductsContainer', {
      containerName: props.serviceName,
      image: ecs.ContainerImage.fromEcrRepository(repository, 'latest'),
      
      logging: ecs.LogDriver.awsLogs({
        streamPrefix: props.serviceName,
        logGroup,
      }),

      environment: {
        NODE_ENV: 'production',
        PORT: '3000',
        AWS_REGION: this.region,
        DYNAMODB_TABLE_NAME: props.dynamoTable.tableName,
        SQS_QUEUE_URL: props.sqsQueue.queueUrl,
      },
    });

    // Port mapping
    container.addPortMappings({
      containerPort: 3000,
      protocol: ecs.Protocol.TCP,
    });

    // Security Group para ECS Tasks
    const ecsSecurityGroup = new ec2.SecurityGroup(this, 'ProductsEcsSecurityGroup', {
      vpc: props.vpc,
      description: 'Security group for Products ECS tasks',
      allowAllOutbound: true,
    });

    // Permitir tráfico desde el ALB
    ecsSecurityGroup.addIngressRule(
      albSecurityGroup,
      ec2.Port.tcp(3000),
      'Allow traffic from ALB'
    );

    //TODO: Mejorar esta parte, primero se tiene que desplegar y luego cambiar desiredCount: 1 y redesplegar

    // ECS Service
    this.service = new ecs.FargateService(this, 'ProductsService', {
      serviceName: `${props.serviceName}`,
      cluster: this.cluster,
      taskDefinition,
      desiredCount: 1, // Para desarrollo, en prod usar 2+
      
      assignPublicIp: false, // En subnets privadas
      
      securityGroups: [ecsSecurityGroup],
      
      vpcSubnets: {
        subnetType: ec2.SubnetType.PRIVATE_WITH_EGRESS,
      },
    });

    // Registrar service en target group
    this.service.attachToApplicationTargetGroup(targetGroup);

    // Auto Scaling (opcional, descomenta si necesitas)
    // const scaling = this.service.autoScaleTaskCount({
    //   minCapacity: 1,
    //   maxCapacity: 4,
    // });

    // scaling.scaleOnCpuUtilization('CpuScaling', {
    //   targetUtilizationPercent: 70,
    // });

    // Outputs
    new cdk.CfnOutput(this, 'LoadBalancerDNS', {
      value: this.loadBalancer.loadBalancerDnsName,
      description: 'ALB DNS Name',
      exportName: `${props.serviceName}-alb-dns`,
    });

    new cdk.CfnOutput(this, 'RepositoryUri', {
      value: repository.repositoryUri,
      description: 'ECR Repository URI',
      exportName: `${props.serviceName}-ecr-uri`,
    });

    new cdk.CfnOutput(this, 'ClusterName', {
      value: this.cluster.clusterName,
      description: 'ECS Cluster Name',
    });

    new cdk.CfnOutput(this, 'ServiceName', {
      value: this.service.serviceName,
      description: 'ECS Service Name',
    });
  }
}