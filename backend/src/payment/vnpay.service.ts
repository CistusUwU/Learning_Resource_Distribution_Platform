import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  CreatePaymentUrlParams,
  VnpayVerifyResult,
} from './interfaces/vnpay.interface';
import { buildVnpayQueryString, verifyVnpaySignature } from './helpers/vnpay.helper';

/*
 * VNPay Sandbox test credentials (for demo reference):
 *
 * Thẻ test NCB:
 * - Số thẻ: 9704198526191432198
 * - Tên: NGUYEN VAN A
 * - Ngày phát hành: 07/15
 * - OTP: 123456
 *
 * Test flow:
 * 1. npx prisma studio (to inspect DB)
 * 2. ngrok http 3000 → copy URL → update VNPAY_IPN_URL in .env (use backend port for API, e.g. ngrok http 3001)
 * 3. Restart NestJS server after updating .env
 */

@Injectable()
export class VnpayService {
  constructor(private readonly configService: ConfigService) {}

  /**
   * Format Date object thành string YYYYMMDDHHmmss theo chuẩn VNPay
   * Dùng local time (không phải UTC)
   */
  private formatDate(date: Date): string {
    const pad = (n: number): string => String(n).padStart(2, '0');
    return (
      date.getFullYear().toString() +
      pad(date.getMonth() + 1) +
      pad(date.getDate()) +
      pad(date.getHours()) +
      pad(date.getMinutes()) +
      pad(date.getSeconds())
    );
  }

  /**
   * Tạo mã txnRef duy nhất cho mỗi giao dịch
   * Format: YYYYMMDDHHmmss-<8 ký tự đầu của orderId>
   */
  private generateTxnRef(orderId: string): string {
    return `${this.formatDate(new Date())}-${orderId.slice(0, 8)}`;
  }

  /**
   * Chuẩn hóa địa chỉ IP về dạng IPv4 (VNPay yêu cầu).
   * Loại bỏ prefix ::ffff: nếu có (Node trả về IPv4-mapped).
   */
  private normalizeIpV4(ipAddr: string): string {
    if (!ipAddr || typeof ipAddr !== 'string') return '127.0.0.1';
    const trimmed = ipAddr.trim();
    if (trimmed.includes('::ffff:')) {
      return trimmed.replace('::ffff:', '');
    }
    return trimmed || '127.0.0.1';
  }

  /**
   * Create payment URL for VNPay QR Code.
   * Sets vnp_BankCode = 'VNPAYQR' and expiry 15 minutes.
   * @param params - Order and amount info
   * @returns Full VNPay payment URL (string). Caller can get txnRef from URL query vnp_TxnRef.
   */
  createQRPaymentUrl(params: CreatePaymentUrlParams): string {
    const tmnCode = this.configService.get<string>('VNPAY_TMN_CODE');
    const hashSecret = this.configService.get<string>('VNPAY_HASH_SECRET');
    const returnUrl = this.configService.get<string>('VNPAY_RETURN_URL');
    const baseUrl = this.configService.get<string>('VNPAY_URL');

    if (!tmnCode || !hashSecret || !returnUrl || !baseUrl) {
      throw new BadRequestException(
        'VNPay chưa được cấu hình. Vui lòng cấu hình VNPAY_TMN_CODE và VNPAY_HASH_SECRET trong file .env (xem backend/PAYMENT_SETUP.md).',
      );
    }

    const now = new Date();
    const txnRef = this.generateTxnRef(params.orderId);
    const ipAddr = this.normalizeIpV4(params.ipAddr);

    const vnpParams: Record<string, string | number> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Amount: params.amount,
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: `Thanh toan don hang ${params.orderId.slice(0, 8)}`,
      vnp_OrderType: 'other',
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: ipAddr,
      vnp_CreateDate: this.formatDate(now),
      vnp_ExpireDate: this.formatDate(new Date(now.getTime() + 15 * 60 * 1000)),
      vnp_Locale: 'vn',
    };

    const queryString = buildVnpayQueryString(vnpParams, hashSecret);
    return `${baseUrl}?${queryString}`;
  }

  /**
   * Create payment URL for VNPay ATM / Internet Banking.
   * @param params - Order, amount, and optional bankCode (empty = user chooses on VNPay)
   * @returns Full VNPay payment URL
   */
  createATMPaymentUrl(params: CreatePaymentUrlParams): string {
    const tmnCode = this.configService.get<string>('VNPAY_TMN_CODE');
    const hashSecret = this.configService.get<string>('VNPAY_HASH_SECRET');
    const returnUrl = this.configService.get<string>('VNPAY_RETURN_URL');
    const baseUrl = this.configService.get<string>('VNPAY_URL');

    if (!tmnCode || !hashSecret || !returnUrl || !baseUrl) {
      throw new BadRequestException(
        'VNPay chưa được cấu hình. Vui lòng cấu hình VNPAY_TMN_CODE và VNPAY_HASH_SECRET trong file .env.',
      );
    }

    const now = new Date();
    const txnRef = this.generateTxnRef(params.orderId);
    const ipAddr = this.normalizeIpV4(params.ipAddr);

    const vnpParams: Record<string, string | number> = {
      vnp_Version: '2.1.0',
      vnp_Command: 'pay',
      vnp_TmnCode: tmnCode,
      vnp_Amount: params.amount,
      vnp_CurrCode: 'VND',
      vnp_TxnRef: txnRef,
      vnp_OrderInfo: `Thanh toan don hang ${params.orderId.slice(0, 8)}`,
      vnp_OrderType: 'other',
      vnp_ReturnUrl: returnUrl,
      vnp_IpAddr: ipAddr,
      vnp_CreateDate: this.formatDate(now),
      vnp_Locale: 'vn',
      vnp_BankCode: params.bankCode ?? '',
    };

    const queryString = buildVnpayQueryString(vnpParams, hashSecret);
    return `${baseUrl}?${queryString}`;
  }

  /**
   * Generate txnRef using same rule as URL builders (for saving payment record).
   */
  generateTxnRefForOrder(orderId: string): string {
    return this.generateTxnRef(orderId);
  }

  /**
   * Verify VNPay callback query and return structured result.
   * @param query - Raw query from return URL or IPN
   * @returns VnpayVerifyResult with isValid, isSuccess, and parsed fields
   */
  verifyCallback(query: Record<string, string>): VnpayVerifyResult {
    const secret = this.configService.get<string>('VNPAY_HASH_SECRET');
    if (!secret) {
      return {
        isValid: false,
        isSuccess: false,
        txnRef: '',
        responseCode: '',
        amount: 0,
        bankCode: '',
        transactionNo: '',
      };
    }

    const isValid = verifyVnpaySignature(query, secret);
    const responseCode = query['vnp_ResponseCode'] ?? '';
    const isSuccess = isValid && responseCode === '00';

    return {
      isValid,
      isSuccess,
      txnRef: query['vnp_TxnRef'] ?? '',
      responseCode,
      amount: parseInt(query['vnp_Amount'] ?? '0', 10),
      bankCode: query['vnp_BankCode'] ?? '',
      transactionNo: query['vnp_TransactionNo'] ?? '',
    };
  }
}
