import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Res,
} from '@nestjs/common';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { TransactionService } from './transaction.service';
import { QueryTransactionDto } from './dto/query-transaction.dto';

@Controller('admin/transactions')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class TransactionController {
  constructor(private readonly transactionService: TransactionService) {}

  /**
   * GET /admin/transactions — danh sách giao dịch có filter và phân trang.
   */
  @Get()
  findAll(@Query() query: QueryTransactionDto) {
    return this.transactionService.findAll(query);
  }

  /**
   * GET /admin/transactions/statistics — thống kê tổng hợp cho dashboard.
   */
  @Get('statistics')
  getStatistics(
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.transactionService.getStatistics(fromDate, toDate);
  }

  /**
   * GET /admin/transactions/export — xuất file CSV.
   */
  @Get('export')
  async exportCSV(
    @Query() query: QueryTransactionDto,
    @Res() res: Response,
  ) {
    const csvContent = await this.transactionService.exportCSV(query);
    const filename = `transactions_${new Date().toISOString().split('T')[0]}.csv`;

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.send(csvContent);
  }

  /**
   * GET /admin/transactions/:id — chi tiết 1 giao dịch.
   */
  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.transactionService.findOne(id);
  }
}
