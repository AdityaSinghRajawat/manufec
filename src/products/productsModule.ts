import { Module } from '@nestjs/common';
import { ProductsController } from './productsController';
import { ProductsService } from './productsService';
import { PrismaService } from '../prisma/prismaService';
import { PricingModule } from '../pricing/pricingModule';

@Module({
  imports: [PricingModule],
  controllers: [ProductsController],
  providers: [ProductsService, PrismaService],
})
export class ProductsModule {}
