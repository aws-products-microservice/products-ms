import { 
    CreateProductDto, 
    ProductResponseDto, 
    UpdateProductDto 
} from "@/core/dto";
import { Product } from "@/core/entities/product.entity";
import { Injectable } from "@nestjs/common";
import { plainToInstance } from "class-transformer";
import { v4 as uuidv4 } from 'uuid';

@Injectable()
export class ProductMapper {
    fromCreateDtoToProduct(productDto: CreateProductDto): Product {
        return plainToInstance(Product, {
            ...productDto,
            id: uuidv4(),
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        });
    }

    fromUpdateDtoToProduct(productDto: UpdateProductDto, existing: Product): Product {
        return plainToInstance(Product, {
            ...existing,
            ...productDto,
            updatedAt: new Date().toISOString()
        });
    }

    toResponseDto(product: Product): ProductResponseDto {
        return plainToInstance(ProductResponseDto, product);
    }

    toResponseDtoArray(products: Product[]): ProductResponseDto[] {
        return products.map(product => this.toResponseDto(product));
    }
}