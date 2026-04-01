import { IsArray, IsNumber } from 'class-validator';

/**
 * DTO for creating a PENDING order (before VNPay payment).
 */
export class CreatePendingOrderDto {
  @IsArray()
  @IsNumber({}, { each: true })
  bookIds: number[];
}
