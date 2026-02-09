import { Product } from '../entities/product.entity';
import { 
    Inject,
    Injectable, 
    InternalServerErrorException, 
    Logger, 
    NotFoundException
} from '@nestjs/common';
import {
    type IProductRepository,
    IProductService,
    PRODUCT_REPOSITORY, 
} from '../interfaces';

@Injectable()
export class ProductService implements IProductService {
    private readonly logger = new Logger(ProductService.name);
    
    constructor(
        @Inject(PRODUCT_REPOSITORY)
        private readonly productRepository: IProductRepository,
    ) {}

    async findAll(): Promise<Product[]> {
        try {
            return await this.productRepository.findAll();            
        } catch (error) {
            this.logger.error('Error finding all products', error);
            throw new InternalServerErrorException('Failed to retrieve products');            
        }
    }

    async findById(id: string): Promise<Product> {
        try {
            const product = await this.productRepository.findById(id);
            if (!product) {
                throw new NotFoundException(`Product by ID ${id} not found`);          
            }  

            return product;
        } catch (error) {
            if (error instanceof NotFoundException) {
                throw error;
            }

            this.logger.error(`Error finding product ${id}`, error);
            throw new InternalServerErrorException(`Failed to retrieve product ${id}`);            
        }
    }

    async create(product: Product): Promise<Product> {
        try {
            return await this.productRepository.create(product);
        } catch (error) {
            this.logger.error('Error creating product', error);
            throw new InternalServerErrorException('Failed to create product');
        }
    }

    async update(product: Product): Promise<Product> {
        try {
            return await this.productRepository.update(product);
        } catch (error) {
            this.logger.error(`Error updating product ${product.id}`, error);
            throw new InternalServerErrorException(`Failed to update product ${product.id}`);
        }
    }

    async delete(id: string): Promise<void> {
        try {
            const product = await this.productRepository.findById(id);
            if (!product) {
              throw new NotFoundException(`Product with ID ${id} not found`);
            }

            await this.productRepository.delete(product.id);
        } catch (error) {
            if (error instanceof NotFoundException) {
                throw error;
            }
            
            this.logger.error(`Error deleting product ${id}`, error);
            throw new InternalServerErrorException(`Failed to delete product ${id}`);
        }
    }
}