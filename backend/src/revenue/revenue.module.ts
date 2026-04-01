import { Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RevenueService } from './revenue.service';
import { RevenueController, LecturerRevenueController } from './revenue.controller';

@Module({
  controllers: [RevenueController, LecturerRevenueController],
  providers: [RevenueService, PrismaService],
  exports: [RevenueService],
})
export class RevenueModule {}
