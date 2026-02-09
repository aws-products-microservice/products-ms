import { Module } from '@nestjs/common';
import { ProductsController } from './products.controller';
import { ProductMapper } from '@/infrastructure/mappers/product.mapper';
import { PRODUCT_SERVICE } from '@/core/interfaces';
import { ProductService } from '@/core/services/product.service';
import { PRODUCT_REPOSITORY } from '../core/interfaces/product.interface';
import { ProductRepository } from '@/infrastructure/repositories/product.repository';
import { ProductsHttpController } from './products-http.controller';

@Module({
  controllers: [
    ProductsController, 
    ProductsHttpController
  ],
  providers: [
    ProductService,
    ProductMapper,
    {
      provide: PRODUCT_SERVICE,
      useClass: ProductService
    },
    {
      provide: PRODUCT_REPOSITORY,
      useClass: ProductRepository
    }
  ],
})

export class ProductsModule {}