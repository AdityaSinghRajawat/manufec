import {
  Controller,
  Post,
  Get,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  HttpCode,
  HttpStatus,
  ParseUUIDPipe,
} from '@nestjs/common';
import { ProductsService } from './productsService';
import {
  createProductSchema,
  CreateProductDto,
  listProductsQuerySchema,
  ListProductsQueryDto,
} from './schemas/createProductSchema';
import { updateProductSchema, UpdateProductDto } from './schemas/updateProductSchema';
import { ZodValidationPipe } from './pipes/zodValidationPipe';

@Controller('products')
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  async createProduct(
    @Body(new ZodValidationPipe(createProductSchema)) createProductDto: CreateProductDto
  ) {
    return this.productsService.createProduct(createProductDto);
  }

  @Get()
  async listProducts(
    @Query(new ZodValidationPipe(listProductsQuerySchema)) queryDto: ListProductsQueryDto
  ) {
    return this.productsService.listProducts(queryDto);
  }

  @Get(':id')
  async getProductById(@Param('id', ParseUUIDPipe) id: string) {
    return this.productsService.getProductById(id);
  }

  @Patch(':id')
  async updateProduct(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProductSchema)) updateProductDto: UpdateProductDto
  ) {
    return this.productsService.updateProduct(id, updateProductDto);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  async deleteProduct(@Param('id', ParseUUIDPipe) id: string) {
    await this.productsService.deleteProduct(id);
  }
}
