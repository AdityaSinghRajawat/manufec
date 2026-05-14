import { Module } from '@nestjs/common';
import { PricingService } from './pricingService';

@Module({
  providers: [PricingService],
  exports: [PricingService],
})
export class PricingModule {}
