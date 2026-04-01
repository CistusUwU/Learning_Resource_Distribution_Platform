import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { royalty_status } from '@prisma/client';
import { CreatePayoutBatchDto } from './dto/payout-batch.dto';

@Injectable()
export class RevenueService {
  constructor(private prisma: PrismaService) {}

  /**
   * Thống kê doanh thu theo từng giảng viên
   */
  async getLecturerRevenueStats(params: {
    month?: number;
    year?: number;
    status?: royalty_status;
  }) {
    const { month, year, status } = params;

    const where: Prisma.royalty_recordWhereInput = {
      ...(status && { status }),
      ...(month != null && year != null && {
        created_at: {
          gte: new Date(year, month - 1, 1),
          lt: new Date(year, month, 1),
        },
      }),
    };

    const records = await this.prisma.royalty_record.findMany({
      where,
      include: {
        lecturer: {
          select: {
            user_id: true,
            full_name: true,
            lecturer_code: true,
          },
        },
        book: {
          select: {
            book_id: true,
            title: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    type RecordType = (typeof records)[0];
    const grouped = new Map<
      number,
      {
        lecturer: { user_id: number; full_name: string; lecturer_code: string };
        totalEarned: number;
        totalPending: number;
        totalPaid: number;
        bookCount: number;
        records: RecordType[];
      }
    >();

    for (const record of records) {
      const existing = grouped.get(record.lecturer_id) ?? {
        lecturer: record.lecturer,
        totalEarned: 0,
        totalPending: 0,
        totalPaid: 0,
        bookCount: 0,
        records: [],
      };
      existing.totalEarned += record.earned_amount;
      if (record.status === 'PENDING') existing.totalPending += record.earned_amount;
      if (record.status === 'PAID') existing.totalPaid += record.earned_amount;
      existing.records.push(record);
      grouped.set(record.lecturer_id, existing);
    }

    for (const [lecturerId, data] of grouped) {
      const uniqueBooks = new Set(data.records.map((r) => r.book_id));
      data.bookCount = uniqueBooks.size;
      grouped.set(lecturerId, data);
    }

    return Array.from(grouped.values()).sort(
      (a, b) => b.totalPending - a.totalPending,
    );
  }

  /**
   * Tạo đợt thanh toán cuối tháng
   */
  async createPayoutBatch(dto: CreatePayoutBatchDto) {
    const { month, year, note } = dto;

    const existing = await this.prisma.payout_batch.findUnique({
      where: { month_year: { month, year } },
    });
    if (existing) {
      throw new BadRequestException(
        `Đợt thanh toán tháng ${month}/${year} đã tồn tại`,
      );
    }

    const pendingRecords = await this.prisma.royalty_record.findMany({
      where: {
        status: 'PENDING',
        created_at: {
          gte: new Date(year, month - 1, 1),
          lt: new Date(year, month, 1),
        },
      },
    });

    if (pendingRecords.length === 0) {
      throw new BadRequestException(
        `Không có giao dịch nào cần thanh toán trong tháng ${month}/${year}`,
      );
    }

    const totalAmount = pendingRecords.reduce((sum, r) => sum + r.earned_amount, 0);

    const batch = await this.prisma.$transaction(async (tx) => {
      const newBatch = await tx.payout_batch.create({
        data: {
          month,
          year,
          total_amount: totalAmount,
          status: 'PENDING',
          ...(note != null && note.trim() !== '' && { note: note.trim() }),
        },
      });

      await tx.royalty_record.updateMany({
        where: { id: { in: pendingRecords.map((r) => r.id) } },
        data: { payout_id: newBatch.id },
      });

      return newBatch;
    });

    return batch;
  }

  /**
   * Admin xác nhận đã trả tiền cho đợt thanh toán (optional note to lecturers)
   */
  async confirmPayout(payoutId: string, note?: string) {
    const batch = await this.prisma.payout_batch.findUnique({
      where: { id: payoutId },
    });
    if (!batch) throw new NotFoundException('Không tìm thấy đợt thanh toán');
    if (batch.status === 'COMPLETED') {
      throw new BadRequestException('Đợt thanh toán này đã hoàn thành');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.royalty_record.updateMany({
        where: { payout_id: payoutId },
        data: { status: 'PAID', paid_at: new Date() },
      });

      return tx.payout_batch.update({
        where: { id: payoutId },
        data: {
          status: 'COMPLETED',
          processed_at: new Date(),
          ...(note != null && note.trim() !== '' && { note: note.trim() }),
        },
      });
    });
  }

  /**
   * Danh sách tất cả đợt thanh toán
   */
  async getPayoutBatches() {
    return this.prisma.payout_batch.findMany({
      orderBy: [{ year: 'desc' }, { month: 'desc' }],
      include: {
        _count: { select: { royalty_record: true } },
      },
    });
  }

  /**
   * Chi tiết 1 đợt thanh toán — breakdown theo giảng viên
   */
  async getPayoutBatchDetail(payoutId: string) {
    const batch = await this.prisma.payout_batch.findUnique({
      where: { id: payoutId },
      include: {
        royalty_record: {
          include: {
            lecturer: {
              select: { user_id: true, full_name: true, lecturer_code: true },
            },
            book: {
              select: { book_id: true, title: true },
            },
          },
        },
      },
    });
    if (!batch) throw new NotFoundException('Không tìm thấy đợt thanh toán');

    type RecordWithRelations = (typeof batch.royalty_record)[0];
    const byLecturer = new Map<
      number,
      {
        lecturer: { user_id: number; full_name: string; lecturer_code: string };
        amount: number;
        bookTitles: string[];
      }
    >();

    for (const record of batch.royalty_record as RecordWithRelations[]) {
      const existing = byLecturer.get(record.lecturer_id) ?? {
        lecturer: record.lecturer,
        amount: 0,
        bookTitles: [],
      };
      existing.amount += record.earned_amount;
      if (!existing.bookTitles.includes(record.book.title)) {
        existing.bookTitles.push(record.book.title);
      }
      byLecturer.set(record.lecturer_id, existing);
    }

    return {
      ...batch,
      breakdown: Array.from(byLecturer.values()).sort(
        (a, b) => b.amount - a.amount,
      ),
    };
  }

  /**
   * Xuất CSV cho 1 đợt thanh toán (UTF-8 BOM)
   */
  async exportPayoutCSV(payoutId: string): Promise<string> {
    const detail = await this.getPayoutBatchDetail(payoutId);

    const headers = [
      'Mã GV',
      'Họ Tên',
      'Số Sách',
      'Tên Sách',
      'Số Tiền (VND)',
      'Trạng Thái',
      'Tháng',
      'Năm',
    ];

    const rows = detail.breakdown.map((b) => [
      b.lecturer.lecturer_code,
      b.lecturer.full_name,
      b.bookTitles.length,
      b.bookTitles.join(' | '),
      b.amount,
      detail.status,
      detail.month,
      detail.year,
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','),
      )
      .join('\n');

    return '\uFEFF' + csv;
  }

  /**
   * Giảng viên xem doanh thu của chính mình (kèm thông tin đợt thanh toán + ghi chú admin)
   */
  async getLecturerOwnRevenue(lecturerId: number) {
    const records = await this.prisma.royalty_record.findMany({
      where: { lecturer_id: lecturerId },
      include: {
        book: {
          select: {
            book_id: true,
            title: true,
            cover_image: true,
          },
        },
        student: {
          select: {
            user_id: true,
            student_code: true,
            full_name: true,
          },
        },
        payout_batch: {
          select: {
            id: true,
            month: true,
            year: true,
            status: true,
            note: true,
            processed_at: true,
          },
        },
      },
      orderBy: { created_at: 'desc' },
    });

    const totalEarned = records.reduce((s, r) => s + r.earned_amount, 0);
    const totalPending = records
      .filter((r) => r.status === 'PENDING')
      .reduce((s, r) => s + r.earned_amount, 0);
    const totalPaid = records
      .filter((r) => r.status === 'PAID')
      .reduce((s, r) => s + r.earned_amount, 0);

    return { totalEarned, totalPending, totalPaid, records };
  }
}
