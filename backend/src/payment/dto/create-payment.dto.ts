import { IsEnum, IsOptional, IsString } from 'class-validator';
import { PaymentMethod } from '@prisma/client';

/**
 * DTO for initiating a VNPay payment (QR or ATM).
 */
export class CreatePaymentDto {
  /** Order identifier (order_code from Order model) */
  @IsString()
  orderId: string;

  /** Payment method: VNPAY_QR or VNPAY_ATM */
  @IsEnum(PaymentMethod)
  method: PaymentMethod;

  /** Bank code for VNPAY_ATM; optional, empty lets user choose on VNPay page */
  @IsOptional()
  @IsString()
  bankCode?: string;
}
