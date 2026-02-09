import { 
  Controller, 
  Inject, 
  ParseUUIDPipe 
} from '@nestjs/common';
import { MessagePattern, Payload } from '@nestjs/microservices';
import { 
  PRODUCT_SERVICE, 
  type IProductService 
} from '@/core/interfaces';
import { ProductMapper } from '@/infrastructure/mappers/product.mapper';
import { CreateProductDto, UpdateProductDto } from '@/core/dto';

@Controller()
export class ProductsController {
  constructor(
    @Inject(PRODUCT_SERVICE)
    private readonly productService: IProductService,
    private readonly productMapper: ProductMapper  
  ) {}
  
  @MessagePattern({cmd: 'findAllProducts'})
  async findAll() {
    const products = await this.productService.findAll();
    const response = this.productMapper.toResponseDtoArray(products);
    return response;
  }

  @MessagePattern({cmd: 'findOneProduct'})
  async findById(@Payload('id', ParseUUIDPipe) id: string) {
    const product = await this.productService.findById(id);
    const response = this.productMapper.toResponseDto(product);    
    return response;
  }

  @MessagePattern({cmd: 'createProduct'})
  async create(@Payload() createProductDto: CreateProductDto) {
    const product = this.productMapper.fromCreateDtoToProduct(createProductDto);
    const created = await this.productService.create(product);
    const response = this.productMapper.toResponseDto(created)
    return response;
  }


  @MessagePattern({cmd: 'updateProduct'})
  async update(@Payload() updateProductDto: UpdateProductDto) {
    const existingProduct = await this.productService.findById(updateProductDto.id);
    const product = this.productMapper.fromUpdateDtoToProduct(updateProductDto, existingProduct);
    return this.productService.update(product);
  }

  @MessagePattern({cmd: 'removeProduct'})
  remove(@Payload('id', ParseUUIDPipe) id: string) {
    return this.productService.delete(id);
  }
}