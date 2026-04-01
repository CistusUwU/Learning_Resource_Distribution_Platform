import { IsOptional, IsString, MaxLength } from 'class-validator';

export class ConfirmPayoutDto {
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  note?: string;
}
