import { IsString, IsNotEmpty, IsArray, IsNumber, IsOptional } from 'class-validator';

export class RejectBookDto {
  @IsString()
  @IsNotEmpty()
  reason: string;
}

export class RequestChangesDto {
  @IsString()
  @IsNotEmpty()
  message: string;
}

export class ApproveWithConditionsDto {
  @IsString()
  @IsNotEmpty()
  conditions: string;
}

export class BatchApproveDto {
  @IsArray()
  @IsNumber({}, { each: true })
  ids: number[];

  @IsString()
  @IsOptional()
  note?: string;
}

export class CreateTagDto {
  @IsString()
  @IsNotEmpty()
  name: string;

  @IsString()
  @IsOptional()
  type?: 'SUBJECT' | 'SKILL' | 'LEVEL';

  @IsString()
  @IsOptional()
  description?: string;
}

export class UpdateTagDto {
  @IsString()
  @IsOptional()
  name?: string;

  @IsString()
  @IsOptional()
  description?: string;
}

export class MergeTagsDto {
  @IsString()
  @IsNotEmpty()
  from: string;

  @IsString()
  @IsNotEmpty()
  to: string;
}

export class TransferOwnershipDto {
  @IsNumber()
  @IsNotEmpty()
  from_staff_id: number;

  @IsNumber()
  @IsNotEmpty()
  to_staff_id: number;

  @IsArray()
  @IsNumber({}, { each: true })
  book_ids: number[];
}

