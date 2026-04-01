import {
  Controller,
  Get,
  Post,
  Body,
  UseGuards,
  Req,
  Res,
  Param,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Response } from 'express';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Public } from '../auth/decorators/public.decorator';
import { PaymentService } from './payment.service';
import { CreatePaymentDto } from './dto/create-payment.dto';

@Controller('payment')
@UseGuards(JwtAuthGuard)
export class PaymentController {
  constructor(
    private readonly paymentService: PaymentService,
    private readonly configService: ConfigService,
  ) {}

  /**
   * Initiate VNPay payment. Returns URL to redirect user to VNPay.
   */
  @Post('create')
  async create(
    @Body() dto: CreatePaymentDto,
    @Req() req: { socket?: { remoteAddress?: string }; headers?: { 'x-forwarded-for'?: string } },
  ) {
    const ipAddr =
      (req.headers && (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim()) ||
      req.socket?.remoteAddress ||
      '127.0.0.1';
    return this.paymentService.initiatePayment(dto, ipAddr);
  }

  /**
   * VNPay IPN callback. Must be public; VNPay server calls this.
   * Returns JSON with RspCode.
   */
  @Get('vnpay-ipn')
  @Public()
  async vnpayIpn(@Req() req: { query: Record<string, string> }) {
    return this.paymentService.handleIPN(req.query);
  }

  /**
   * VNPay return URL. Can be called by VNPay (redirect to backend) or by frontend (proxy).
   * If Accept is HTML or no body, redirects to frontend success/failed; otherwise returns JSON.
   */
  @Get('vnpay-return')
  @Public()
  async vnpayReturn(
    @Req() req: { query: Record<string, string>; headers?: { accept?: string } },
    @Res() res: Response,
  ) {
    const result = await this.paymentService.handleReturn(req.query);
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';
    const wantsJson =
      req.headers?.accept?.includes('application/json');

    if (wantsJson) {
      return res.json(result);
    }

    if (result.success) {
      const qs = new URLSearchParams({ txnRef: result.txnRef });
      if (result.orderId) qs.set('orderId', result.orderId);
      res.redirect(302, `${frontendUrl}/payment/success?${qs.toString()}`);
    } else {
      res.redirect(
        302,
        `${frontendUrl}/payment/failed?code=${encodeURIComponent(result.responseCode)}&txnRef=${encodeURIComponent(result.txnRef)}`,
      );
    }
  }

  /**
   * Get payment status for an order.
   */
  @Get('status/:orderId')
  async getStatus(@Param('orderId') orderId: string) {
    return this.paymentService.getPaymentByOrderId(orderId);
  }
}
