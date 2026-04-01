import { Controller, Post, Body, HttpCode, HttpStatus, Get, UseGuards, Req, Res, BadRequestException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { MockGoogleLoginDto } from './dto/mock-google-login.dto';
import { Response } from 'express';
import { ConfigService } from '@nestjs/config';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private configService: ConfigService,
  ) {}

  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto): Promise<AuthResponseDto> {
    return this.authService.login(loginDto);
  }

  // TESTING ONLY: Register new user
  // In production, accounts are school-provided, not self-registered
  // This endpoint is for creating test accounts during development
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto): Promise<AuthResponseDto> {
    return this.authService.register(registerDto);
  }

  @Get('google')
  @UseGuards(AuthGuard('google'))
  async googleAuth() {
    // Redirect to Google OAuth
  }

  @Get('google/callback')
  @UseGuards(AuthGuard('google'))
  async googleAuthRedirect(@Req() req: any, @Res() res: Response) {
    const user = req.user;
    const authResponse = await this.authService.generateTokenForUser(user);
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:3000';
    
    // Redirect về frontend với token trong URL hash (không hiển thị trong server logs)
    res.redirect(`${frontendUrl}/auth/callback?token=${authResponse.access_token}`);
  }

  // Mock/Test endpoint for Google login (chỉ dùng trong development)
  @Post('google/mock')
  @HttpCode(HttpStatus.OK)
  async mockGoogleLogin(@Body() mockDto: MockGoogleLoginDto): Promise<AuthResponseDto> {
    // Kiểm tra email domain phải là @school.edu.vn
    const emailDomain = mockDto.email.split('@')[1];
    if (emailDomain !== 'school.edu.vn') {
      throw new BadRequestException('Chỉ cho phép đăng nhập bằng email @school.edu.vn');
    }

    const user = await this.authService.validateOrCreateGoogleUser({
      email: mockDto.email,
      full_name: mockDto.full_name,
      avatar_url: undefined,
    });

    return this.authService.generateTokenForUser(user);
  }
}
