import { Controller, Get, Post, Body, UseGuards } from '@nestjs/common';
import { OrdersService } from './orders.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreatePendingOrderDto } from './dto/create-pending-order.dto';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('orders')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  @Post()
  createOrder(
    @CurrentUser() user: { id: number },
    @Body() body: { bookIds: number[] },
  ) {
    return this.ordersService.createOrder(user.id, body.bookIds);
  }

  /** Create PENDING order for VNPay; redirect to payment then complete on success */
  @Post('pending')
  createPendingOrder(
    @CurrentUser() user: { id: number },
    @Body() dto: CreatePendingOrderDto,
  ) {
    return this.ordersService.createPendingOrder(user.id, dto.bookIds);
  }

  @Get()
  getUserOrders(@CurrentUser() user: any) {
    return this.ordersService.getUserOrders(user.id);
  }
}
