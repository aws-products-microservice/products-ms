import { 
  Controller, 
  Get, 
  Post, 
  Put, 
  Delete, 
  Body, 
  Param, 
  ParseUUIDPipe,
  Inject
} from '@nestjs/common';
import { CreateProductDto, UpdateProductDto } from '@/core/dto';
import { PRODUCT_SERVICE, type IProductService } from '@/core/interfaces';
import { ProductMapper } from '@/infrastructure/mappers/product.mapper';

@Controller('products')
export class ProductsHttpController {
  constructor(
    @Inject(PRODUCT_SERVICE)
    private readonly productService: IProductService,
    private readonly productMapper: ProductMapper  
  ) {}

  @Get()
  async findAll() {
    const products = await this.productService.findAll();
    return this.productMapper.toResponseDtoArray(products);
  }

  @Get(':id')
  async findById(@Param('id', ParseUUIDPipe) id: string) {
    const product = await this.productService.findById(id);
    return this.productMapper.toResponseDto(product);
  }

  @Post()
  async create(@Body() createProductDto: CreateProductDto) {
    const product = this.productMapper.fromCreateDtoToProduct(createProductDto);
    const created = await this.productService.create(product);
    return this.productMapper.toResponseDto(created);
  }

  @Put(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateProductDto: UpdateProductDto
  ) {
    const existingProduct = await this.productService.findById(id);
    const product = this.productMapper.fromUpdateDtoToProduct(
      { ...updateProductDto, id }, 
      existingProduct
    );
    const updated = await this.productService.update(product);
    return this.productMapper.toResponseDto(updated);
  }

  @Delete(':id')
  async remove(@Param('id', ParseUUIDPipe) id: string) {
    await this.productService.delete(id);
    return { message: 'Product deleted successfully' };
  }
}