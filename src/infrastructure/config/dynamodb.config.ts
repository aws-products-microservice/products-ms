import { DynamoDBClient } from '@aws-sdk/client-dynamodb'; 
import { DynamoDBDocumentClient } from '@aws-sdk/lib-dynamodb';

const client = new DynamoDBClient({
    region: process.env.AWS_REGION || 'us-east-1'
});

export const dynamoDbClient = DynamoDBDocumentClient.from(client);

export const PRODUCTS_TABLE_NAME = process.env.DYNAMODB_TABLE_NAME || 'products-service-products';