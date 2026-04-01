import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { QueryTransactionDto } from './dto/query-transaction.dto';

@Injectable()
export class TransactionService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Lấy danh sách giao dịch có filter + phân trang (Admin sao kê).
   */
  async findAll(query: QueryTransactionDto): Promise<{
    data: Prisma.PaymentTransactionGetPayload<{
      include: { order: true };
    }>[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const {
      status,
      type,
      bankCode,
      fromDate,
      toDate,
      keyword,
      page = 1,
      limit = 20,
    } = query;

    const where: Prisma.PaymentTransactionWhereInput = {
      ...(status && { status }),
      ...(type && { transactionType: type }),
      ...(bankCode && { bankCode }),
      ...(fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate && { gte: new Date(fromDate) }),
              ...(toDate && {
                lte: new Date(new Date(toDate).setHours(23, 59, 59, 999)),
              }),
            },
          }
        : {}),
      ...(keyword && {
        OR: [
          { transactionCode: { contains: keyword } },
          { orderId: { contains: keyword } },
          { gatewayTransactionId: { contains: keyword } },
        ],
      }),
    };

    const [data, total] = await Promise.all([
      this.prisma.paymentTransaction.findMany({
        where,
        include: { order: true },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.paymentTransaction.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  /**
   * Lấy chi tiết 1 giao dịch theo ID.
   */
  async findOne(id: string) {
    const transaction = await this.prisma.paymentTransaction.findUnique({
      where: { id },
      include: { order: true },
    });
    if (!transaction) {
      throw new NotFoundException(`Transaction ${id} not found`);
    }
    return transaction;
  }

  /**
   * Thống kê tổng hợp cho Dashboard Admin.
   */
  async getStatistics(
    fromDate?: string,
    toDate?: string,
  ): Promise<{
    totalRevenue: number;
    totalTransactions: number;
    successCount: number;
    failedCount: number;
    pendingCount: number;
    successRate: number;
    revenueByDay: { date: string; revenue: number; count: number }[];
    revenueByBank: { bankCode: string; revenue: number; count: number }[];
  }> {
    const dateFilter: Prisma.PaymentTransactionWhereInput =
      fromDate || toDate
        ? {
            createdAt: {
              ...(fromDate && { gte: new Date(fromDate) }),
              ...(toDate && {
                lte: new Date(new Date(toDate).setHours(23, 59, 59, 999)),
              }),
            },
          }
        : {};

    const [successTxns, failedCount, pendingCount] = await Promise.all([
      this.prisma.paymentTransaction.findMany({
        where: {
          status: 'SUCCESS',
          transactionType: 'PAYMENT',
          ...dateFilter,
        },
        select: { amount: true, createdAt: true, bankCode: true },
      }),
      this.prisma.paymentTransaction.count({
        where: { status: 'FAILED', ...dateFilter },
      }),
      this.prisma.paymentTransaction.count({
        where: { status: 'PENDING', ...dateFilter },
      }),
    ]);

    const totalRevenue = successTxns.reduce((sum, t) => sum + t.amount, 0);
    const successCount = successTxns.length;
    const totalTransactions = successCount + failedCount + pendingCount;

    const revenueByDayMap = new Map<string, { revenue: number; count: number }>();
    for (const txn of successTxns) {
      const date = txn.createdAt.toISOString().split('T')[0];
      const existing = revenueByDayMap.get(date) ?? { revenue: 0, count: 0 };
      revenueByDayMap.set(date, {
        revenue: existing.revenue + txn.amount,
        count: existing.count + 1,
      });
    }

    const revenueByBankMap = new Map<string, { revenue: number; count: number }>();
    for (const txn of successTxns) {
      const bank = txn.bankCode ?? 'UNKNOWN';
      const existing = revenueByBankMap.get(bank) ?? { revenue: 0, count: 0 };
      revenueByBankMap.set(bank, {
        revenue: existing.revenue + txn.amount,
        count: existing.count + 1,
      });
    }

    return {
      totalRevenue,
      totalTransactions,
      successCount,
      failedCount,
      pendingCount,
      successRate:
        totalTransactions > 0
          ? Math.round((successCount / totalTransactions) * 100)
          : 0,
      revenueByDay: Array.from(revenueByDayMap.entries())
        .map(([date, v]) => ({ date, ...v }))
        .sort((a, b) => a.date.localeCompare(b.date)),
      revenueByBank: Array.from(revenueByBankMap.entries()).map(
        ([bankCode, v]) => ({ bankCode, ...v }),
      ),
    };
  }

  /**
   * Xuất dữ liệu CSV cho admin (UTF-8 BOM để Excel đọc tiếng Việt).
   */
  async exportCSV(query: QueryTransactionDto): Promise<string> {
    const { data } = await this.findAll({ ...query, limit: 10000 });

    const headers = [
      'Mã GD',
      'Mã Đơn Hàng',
      'Số Tiền (VND)',
      'Loại',
      'Trạng Thái',
      'Ngân Hàng',
      'Loại Thẻ',
      'Mã GD VNPay',
      'Ngày Thanh Toán',
      'Ngày Tạo',
      'Ghi Chú',
    ];

    const rows = data.map((t) => [
      t.transactionCode,
      t.orderId,
      t.amount,
      t.transactionType,
      t.status,
      t.bankCode ?? '',
      t.cardType ?? '',
      t.gatewayTransactionId ?? '',
      t.payDate ?? '',
      t.createdAt.toISOString(),
      t.note ?? '',
    ]);

    const csvContent = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n');

    return '\uFEFF' + csvContent;
  }
}
