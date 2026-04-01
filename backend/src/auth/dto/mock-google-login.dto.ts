import { IsString, IsNotEmpty, IsEmail } from 'class-validator';

export class MockGoogleLoginDto {
  @IsEmail()
  @IsNotEmpty()
  email: string;

  @IsString()
  @IsNotEmpty()
  full_name: string;
}
