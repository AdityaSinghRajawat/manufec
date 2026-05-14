import { Module } from '@nestjs/common';
import { ProductsModule } from './products/productsModule';
import { PricingModule } from './pricing/pricingModule';

@Module({
  imports: [ProductsModule, PricingModule],
})
export class AppModule {}
