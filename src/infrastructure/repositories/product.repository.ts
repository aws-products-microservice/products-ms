import { Product } from "@/core/entities/product.entity";
import { IProductRepository } from "@/core/interfaces/product.interface";
import { 
    dynamoDbClient, 
    PRODUCTS_TABLE_NAME 
} from "../config/dynamodb.config";
import { 
    DeleteCommand, 
    GetCommand, 
    PutCommand, 
    ScanCommand, 
    UpdateCommand 
} from "@aws-sdk/lib-dynamodb";

export class ProductRepository implements IProductRepository {
    async findAll(): Promise<Product[]> {
        const command = new ScanCommand({
            TableName: PRODUCTS_TABLE_NAME
        });
        
        const result = await dynamoDbClient.send(command);
        return result.Items as Product[] || [];
    }
    
    async findById(id: string): Promise<Product | null> {
        const command = new GetCommand({
            TableName: PRODUCTS_TABLE_NAME,
            Key: { id }
        });

        const result = await dynamoDbClient.send(command);
        return result.Item as Product || null;
    }
    
    async create(product: Product): Promise<Product> {
        const command = new PutCommand({
            TableName: PRODUCTS_TABLE_NAME,
            Item: product
        });

        await dynamoDbClient.send(command);
        return product;
    }
    
    async update(product: Product): Promise<Product> {
        const { id, name, description, price } = product;

        const command = new UpdateCommand({
            TableName: PRODUCTS_TABLE_NAME,
            Key: { id },
            UpdateExpression: 'set #name = :name, description = :description, price = :price, updatedAt = :updatedAt',
            ExpressionAttributeNames: {
            '#name': 'name',
            },
            ExpressionAttributeValues: {
            ':name': name,
            ':price': price,
            ':description': description,
            ':updatedAt': new Date().toISOString(),
            },
            ReturnValues: 'ALL_NEW',
        });
    
        const result = await dynamoDbClient.send(command);
        return result.Attributes as Product;    
    }
    
    async delete(id: string): Promise<void> {
        const command = new DeleteCommand({
            TableName: PRODUCTS_TABLE_NAME,
            Key: {id}
        });

        await dynamoDbClient.send(command);
    }
}