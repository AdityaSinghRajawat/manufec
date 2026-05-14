import { Injectable, HttpException, HttpStatus } from '@nestjs/common';
import { PrismaService } from '../prisma/prismaService';
import { PricingService } from '../pricing/pricingService';
import { CreateProductDto, ListProductsQueryDto } from './schemas/createProductSchema';
import { UpdateProductDto } from './schemas/updateProductSchema';

@Injectable()
export class ProductsService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly pricingService: PricingService
  ) {}

  private handlePrismaError(error: any): never {
    if (error?.code === 'P2002') {
      throw new HttpException({ error: 'sku_already_exists' }, HttpStatus.CONFLICT);
    }
    if (error?.code === 'P2025') {
      throw new HttpException({ error: 'product_not_found' }, HttpStatus.NOT_FOUND);
    }
    throw error;
  }

  private formatProductResponse(product: any, finalPrice?: number) {
    const response: any = {
      ...product,
      baseCost: Number(product.baseCost),
    };
    if (finalPrice !== undefined) {
      response.finalPrice = finalPrice;
    }
    return response;
  }

  async createProduct(createProductDto: CreateProductDto) {
    try {
      const product = await this.prismaService.product.create({
        data: {
          sku: createProductDto.sku,
          name: createProductDto.name,
          baseCost: createProductDto.baseCost,
          currency: createProductDto.currency,
          tags: createProductDto.tags,
        },
      });

      const finalPrice = await this.pricingService.computeFinalPrice(Number(product.baseCost));
      return this.formatProductResponse(product, finalPrice);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async getProductById(id: string) {
    const product = await this.prismaService.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new HttpException({ error: 'product_not_found' }, HttpStatus.NOT_FOUND);
    }

    const finalPrice = await this.pricingService.computeFinalPrice(Number(product.baseCost));
    return this.formatProductResponse(product, finalPrice);
  }

  async listProducts(queryDto: ListProductsQueryDto) {
    const { limit, offset, q } = queryDto;

    const whereClause: any = {};
    if (q) {
      whereClause.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { sku: { contains: q, mode: 'insensitive' } },
      ];
    }

    const [products, total] = await Promise.all([
      this.prismaService.product.findMany({
        where: whereClause,
        take: limit,
        skip: offset,
        orderBy: { createdAt: 'desc' },
      }),
      this.prismaService.product.count({ where: whereClause }),
    ]);

    return {
      data: products.map((product: any) => this.formatProductResponse(product)),
      total,
      limit,
      offset,
    };
  }

  async updateProduct(id: string, updateProductDto: UpdateProductDto) {
    try {
      const product = await this.prismaService.product.update({
        where: { id },
        data: updateProductDto,
      });

      const finalPrice = await this.pricingService.computeFinalPrice(Number(product.baseCost));
      return this.formatProductResponse(product, finalPrice);
    } catch (error) {
      this.handlePrismaError(error);
    }
  }

  async deleteProduct(id: string) {
    try {
      await this.prismaService.product.delete({
        where: { id },
      });
    } catch (error) {
      this.handlePrismaError(error);
    }
  }
}
