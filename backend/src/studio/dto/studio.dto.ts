import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Max, Min, ValidateNested } from 'class-validator';

export class MindmapQueryDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookId: number;
}

export class FlashcardsDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookId: number;
}

export class QuizDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookId: number;

  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  count: number;

  @IsIn(['multiple_choice', 'essay'])
  type: 'multiple_choice' | 'essay';
}

export class ChatHistoryItemDto {
  @IsIn(['user', 'assistant'])
  role: 'user' | 'assistant';

  @IsString()
  @IsNotEmpty()
  content: string;
}

export class ChatDto {
  @Type(() => Number)
  @IsInt()
  @Min(1)
  bookId: number;

  @IsString()
  @IsNotEmpty()
  message: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ChatHistoryItemDto)
  @IsOptional()
  history?: ChatHistoryItemDto[];
}
