import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { PaymentMethod, PaymentStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { VnpayService } from './vnpay.service';

@Injectable()
export class PaymentService {
  private readonly logger = new Logger(PaymentService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly vnpayService: VnpayService,
  ) {}

  /**
   * Initiate VNPay payment: find order, build URL, save Payment record.
   * @param dto - orderId (order_code), method (VNPAY_QR / VNPAY_ATM), optional bankCode
   * @param ipAddr - Client IP for VNPay
   * @returns paymentUrl and txnRef
   */
  async initiatePayment(
    dto: CreatePaymentDto,
    ipAddr: string,
  ): Promise<{ paymentUrl: string; txnRef: string }> {
    const order = await this.prisma.order.findUnique({
      where: { order_code: dto.orderId },
    });

    if (!order) {
      throw new NotFoundException('Không tìm thấy đơn hàng.');
    }

    if (order.status !== 'PENDING') {
      throw new BadRequestException('Đơn hàng đã được xử lý hoặc đã hủy.');
    }

    const amount = Math.round(Number(order.total_amount) * 100);
    const orderInfo = `Thanh toan don hang ${dto.orderId}`;

    let paymentUrl: string;
    if (dto.method === PaymentMethod.VNPAY_QR) {
      paymentUrl = this.vnpayService.createQRPaymentUrl({
        orderId: dto.orderId,
        amount,
        orderInfo,
        ipAddr,
      });
    } else {
      paymentUrl = this.vnpayService.createATMPaymentUrl({
        orderId: dto.orderId,
        amount,
        orderInfo,
        ipAddr,
        bankCode: dto.bankCode,
      });
    }

    const txnRef = this.vnpayService.generateTxnRefForOrder(dto.orderId);
    const expiredAt =
      dto.method === PaymentMethod.VNPAY_QR
        ? new Date(Date.now() + 15 * 60 * 1000)
        : null;

    const existingPayment = await this.prisma.payment.findUnique({
      where: { orderId: dto.orderId },
    });

    if (existingPayment) {
      if (existingPayment.status === PaymentStatus.SUCCESS) {
        throw new BadRequestException(
          'Đơn hàng này đã có giao dịch thanh toán. Vui lòng kiểm tra email hoặc trang đơn hàng.',
        );
      }
      // PENDING hoặc FAILED: cấp link thanh toán mới (user thoát giữa chừng hoặc thanh toán thất bại)
      await this.prisma.payment.update({
        where: { orderId: dto.orderId },
        data: {
          txnRef,
          expiredAt,
          method: dto.method,
          amount,
          status: PaymentStatus.PENDING,
        },
      });
      return { paymentUrl, txnRef };
    }

    try {
      await this.prisma.payment.create({
        data: {
          orderId: dto.orderId,
          txnRef,
          amount,
          method: dto.method,
          status: PaymentStatus.PENDING,
          expiredAt,
        },
      });
    } catch (err: unknown) {
      const isUniqueViolation =
        err &&
        typeof err === 'object' &&
        'code' in err &&
        (err as { code?: string }).code === 'P2002';
      if (isUniqueViolation) {
        throw new BadRequestException(
          'Đơn hàng này đã có giao dịch thanh toán. Vui lòng kiểm tra email hoặc trang đơn hàng.',
        );
      }
      throw err;
    }

    return { paymentUrl, txnRef };
  }

  /**
   * Handle VNPay IPN (Instant Payment Notification). Called by VNPay server.
   * @param query - Raw query from IPN GET request
   * @returns Object with RspCode (00 = success, 97 = invalid checksum, 01 = not found, 02 = duplicate, 04 = amount mismatch)
   */
  async handleIPN(
    query: Record<string, string>,
  ): Promise<{ RspCode: string; Message?: string }> {
    this.logger.log('=== IPN RECEIVED ===');
    this.logger.log(JSON.stringify(query));

    const result = this.vnpayService.verifyCallback(query);
    if (!result.isValid) {
      this.logger.warn('IPN invalid signature');
      return { RspCode: '97' };
    }

    const payment = await this.prisma.payment.findUnique({
      where: { txnRef: result.txnRef },
      include: { order: true },
    });

    if (!payment) {
      this.logger.warn(`IPN payment not found: ${result.txnRef}`);
      return { RspCode: '01' };
    }

    if (payment.status !== PaymentStatus.PENDING) {
      return { RspCode: '02' };
    }

    if (payment.amount !== result.amount) {
      this.logger.warn(`IPN amount mismatch txnRef=${result.txnRef}`);
      return { RspCode: '04' };
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: result.isSuccess ? PaymentStatus.SUCCESS : PaymentStatus.FAILED,
          vnpayTxnNo: result.transactionNo,
          vnpayBankCode: result.bankCode,
          vnpayCardType: query['vnp_CardType'] ?? null,
          vnpayPayDate: query['vnp_PayDate'] ?? null,
          vnpayResponseCode: result.responseCode,
        },
      });
      if (result.isSuccess) {
        const orderId = payment.order.order_id;
        const studentId = payment.order.student_id;
        await tx.order.update({
          where: { order_id: orderId },
          data: { status: 'COMPLETED' },
        });
        const items = await tx.order_item.findMany({
          where: { order_id: orderId },
          select: { book_id: true },
        });
        if (items.length > 0) {
          await tx.library.createMany({
            data: items.map((i) => ({
              student_id: studentId,
              book_id: i.book_id,
            })),
            skipDuplicates: true,
          });
        }

        // Phân chia doanh thu (royalty) cho tác giả
        const orderItemsWithBook = await tx.order_item.findMany({
          where: { order_id: orderId },
          include: {
            book: {
              include: {
                book_author: true,
              },
            },
          },
        });

        for (const item of orderItemsWithBook) {
          const authors = item.book?.book_author ?? [];
          if (authors.length === 0) continue;

          const sharePercent = parseFloat((100 / authors.length).toFixed(2));
          const unitPriceVnd = Math.round(Number(item.unit_price));

          for (const author of authors) {
            const earnedAmount = Math.floor((unitPriceVnd * sharePercent) / 100);
            await tx.royalty_record.create({
              data: {
                lecturer_id: author.lecturer_id,
                book_id: item.book_id,
                order_item_id: item.order_item_id,
                order_id: payment.orderId,
                student_id: studentId,
                gross_amount: unitPriceVnd,
                share_percent: sharePercent,
                earned_amount: earnedAmount,
                status: 'PENDING',
              },
            });
          }
        }
      }
      const amountVnd = Math.round(payment.amount / 100);
      await tx.paymentTransaction.create({
        data: {
          transactionCode: `TXN${Date.now()}`,
          orderId: payment.orderId,
          amount: amountVnd,
          transactionType: 'PAYMENT',
          status: result.isSuccess ? 'SUCCESS' : 'FAILED',
          paymentGateway: 'VNPAY',
          gatewayTransactionId: query['vnp_TransactionNo'] ?? null,
          bankCode: query['vnp_BankCode'] ?? null,
          cardType: query['vnp_CardType'] ?? null,
          payDate: query['vnp_PayDate'] ?? null,
          responseCode: result.responseCode,
          note: result.isSuccess
            ? 'Thanh toan thanh cong qua VNPay'
            : `Thanh toan that bai - Ma loi: ${result.responseCode}`,
        },
      });
    });

    this.logger.log(`Payment ${result.txnRef}: ${result.isSuccess ? 'SUCCESS' : 'FAILED'}`);
    return { RspCode: '00', Message: 'Confirm success' };
  }

  /**
   * Handle VNPay return URL (user redirected here after payment).
   * If IPN chưa chạy kịp, tự gọi handleIPN (fallback).
   * @param query - Raw query from return URL
   * @returns success, message, txnRef, responseCode, orderId (for redirect to frontend)
   */
  async handleReturn(
    query: Record<string, string>,
  ): Promise<{
    success: boolean;
    message: string;
    txnRef: string;
    responseCode: string;
    orderId?: string;
  }> {
    this.logger.log('=== RETURN URL HIT ===');

    const result = this.vnpayService.verifyCallback(query);
    const txnRef = result.txnRef;
    const responseCode = result.responseCode;

    if (!result.isValid) {
      return {
        success: false,
        message: 'Chu ky khong hop le',
        txnRef: query['vnp_TxnRef'] ?? txnRef,
        responseCode: '97',
      };
    }

    const payment = await this.prisma.payment.findUnique({
      where: { txnRef },
    });

    if (!payment) {
      return {
        success: false,
        message: 'Khong tim thay giao dich',
        txnRef,
        responseCode: '01',
      };
    }

    if (payment.status !== PaymentStatus.PENDING) {
      return {
        success: payment.status === PaymentStatus.SUCCESS,
        message:
          payment.status === PaymentStatus.SUCCESS
            ? 'Thanh toan thanh cong'
            : 'Thanh toan that bai',
        txnRef,
        responseCode: payment.vnpayResponseCode ?? responseCode,
        orderId: payment.orderId,
      };
    }

    this.logger.warn(
      `IPN chua xu ly, Return URL tu xu ly cho txnRef: ${txnRef}`,
    );
    await this.handleIPN(query);

    return {
      success: result.isSuccess,
      message: result.isSuccess ? 'Thanh toan thanh cong' : 'Thanh toan that bai',
      txnRef,
      responseCode,
      orderId: payment.orderId,
    };
  }

  /**
   * Get payment by order identifier (order_code).
   * @param orderId - order_code
   * @returns Payment record or throws NotFoundException
   */
  async getPaymentByOrderId(orderId: string) {
    const payment = await this.prisma.payment.findUnique({
      where: { orderId },
      include: { order: true },
    });
    if (!payment) {
      throw new NotFoundException('Payment not found for this order');
    }
    return payment;
  }
}
