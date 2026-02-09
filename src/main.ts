import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';
import { AllExceptionsFilter } from './infrastructure/filters/all-exceptions.filter';
// import { MicroserviceOptions, Transport } from '@nestjs/microservices';

async function bootstrap() {
  const logger = new Logger('Products-Ms');
  
  // Crear app HTTP
  const app = await NestFactory.create(AppModule);

  app.useGlobalFilters(new AllExceptionsFilter);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true
    })
  );

  // // Conectar NATS como microservicio
  // const natsUrl = process.env.NATS_URL || 'nats://localhost:4222';
  // app.connectMicroservice<MicroserviceOptions>({
  //   transport: Transport.NATS,
  //   options: {
  //     servers: [natsUrl]
  //   }
  // });

  // // Iniciar ambos: HTTP y NATS
  // await app.startAllMicroservices();

  const port = process.env.PORT ?? 3000
  await app.listen(port);

  logger.log(`Products Service running on port ${port}`);
  logger.log(`DynamoDB Table: ${process.env.DYNAMODB_TABLE_NAME}`);
  logger.log(`Region: ${process.env.AWS_REGION}`);
}

bootstrap();