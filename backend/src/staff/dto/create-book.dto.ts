import { IsString, IsNotEmpty, IsArray, IsNumber, IsOptional, IsBoolean } from 'class-validator';

export class CreateBookDto {
  @IsString()
  @IsNotEmpty()
  title: string;

  @IsArray()
  @IsNumber({}, { each: true })
  @IsNotEmpty()
  author_ids: number[];

  @IsArray()
  @IsString({ each: true })
  tags: string[];

  @IsString()
  @IsNotEmpty()
  type: string;

  @IsNumber()
  price_vnd: number;

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  file_url?: string;

  @IsString()
  @IsOptional()
  cover_image?: string;
}

export class SubmitBookDto {
  @IsString()
  @IsNotEmpty()
  change_log: string;
}

export class AdoptBookDto {
  @IsNumber()
  @IsNotEmpty()
  book_id: number;

  @IsString()
  @IsNotEmpty()
  section: string;

  @IsString()
  @IsNotEmpty()
  version: string;
}

export class UpdateBookDto {
  @IsString()
  @IsOptional()
  title?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  tags?: string[];

  @IsString()
  @IsOptional()
  description?: string;

  @IsString()
  @IsOptional()
  file_url?: string;

  @IsString()
  @IsOptional()
  cover_image?: string;

  @IsNumber()
  @IsOptional()
  price_vnd?: number;

  @IsString()
  @IsOptional()
  visibility?: 'PRIVATE' | 'COURSE' | 'GLOBAL';

  @IsOptional()
  @IsBoolean()
  is_archived?: boolean;
}

