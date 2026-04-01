import { IsIn, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  mssv: string; // Mã số sinh viên (student_code) hoặc mã số cán bộ (lecturer_code)

  @IsString()
  @IsNotEmpty()
  password: string;

  // Frontend hint to enforce which role is allowed to login
  // - STUDENT: only STUDENT accounts
  // - STAFF: ADMIN or LECTURER accounts
  @IsOptional()
  @IsString()
  @IsIn(['STUDENT', 'STAFF'])
  role?: 'STUDENT' | 'STAFF';
}
