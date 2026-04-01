import { IsEmail, IsIn, IsNotEmpty, IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  @MinLength(6, { message: 'Password must be at least 6 characters long' })
  password: string;

  @IsString()
  @IsNotEmpty()
  full_name: string;

  @IsString()
  @IsNotEmpty()
  @IsIn(['STUDENT', 'STAFF'])
  role: 'STUDENT' | 'STAFF';

  // For STUDENT
  @IsOptional()
  @IsString()
  student_code?: string;

  @IsOptional()
  major_id?: number;

  @IsOptional()
  enrollment_year?: number;

  // For STAFF/LECTURER
  @IsOptional()
  @IsString()
  lecturer_code?: string;

  @IsOptional()
  is_admin?: boolean;
}

