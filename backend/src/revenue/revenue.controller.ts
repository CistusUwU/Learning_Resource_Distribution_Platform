import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RevenueService } from './revenue.service';
import { CreatePayoutBatchDto } from './dto/payout-batch.dto';
import { ConfirmPayoutDto } from './dto/confirm-payout.dto';
import { QueryRevenueDto } from './dto/query-revenue.dto';
import { royalty_status } from '@prisma/client';

@Controller('admin/revenue')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class RevenueController {
  constructor(private readonly revenueService: RevenueService) {}

  @Get('stats')
  async getStats(
    @Query() query: QueryRevenueDto,
  ) {
    const month = query.month;
    const year = query.year;
    const status = query.status as royalty_status | undefined;
    return this.revenueService.getLecturerRevenueStats({
      month,
      year,
      status,
    });
  }

  @Get('payouts')
  getPayouts() {
    return this.revenueService.getPayoutBatches();
  }

  @Post('payouts')
  createPayout(@Body() dto: CreatePayoutBatchDto) {
    return this.revenueService.createPayoutBatch(dto);
  }

  @Get('payouts/:id')
  getPayoutDetail(@Param('id') id: string) {
    return this.revenueService.getPayoutBatchDetail(id);
  }

  @Patch('payouts/:id/confirm')
  confirmPayout(@Param('id') id: string, @Body() dto?: ConfirmPayoutDto) {
    return this.revenueService.confirmPayout(id, dto?.note);
  }

  @Get('payouts/:id/export')
  async exportCSV(@Param('id') id: string, @Res() res: Response) {
    const csv = await this.revenueService.exportPayoutCSV(id);
    const filename = `payout_${id.slice(0, 8)}_${Date.now()}.csv`;
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csv);
  }
}

@Controller('lecturer/revenue')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF)
export class LecturerRevenueController {
  constructor(private readonly revenueService: RevenueService) {}

  @Get('me')
  getMyRevenue(@CurrentUser() user: { id: number }) {
    return this.revenueService.getLecturerOwnRevenue(user.id);
  }
}
