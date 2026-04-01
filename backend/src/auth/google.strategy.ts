import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, VerifyCallback } from 'passport-google-oauth20';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    private configService: ConfigService,
    private authService: AuthService,
  ) {
    super({
      clientID: configService.get<string>('GOOGLE_CLIENT_ID'),
      clientSecret: configService.get<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: configService.get<string>('GOOGLE_CALLBACK_URL') || 'http://localhost:3001/api/auth/google/callback',
      scope: ['email', 'profile'],
    });
  }

  async validate(
    accessToken: string,
    refreshToken: string,
    profile: any,
    done: VerifyCallback,
  ): Promise<any> {
    const { emails, displayName, photos } = profile;
    
    if (!emails || emails.length === 0) {
      return done(new UnauthorizedException('Không tìm thấy email từ Google'), null);
    }

    const email = emails[0].value;
    const emailDomain = email.split('@')[1];

    // Kiểm tra email domain phải là @school.edu.vn
    if (emailDomain !== 'school.edu.vn') {
      return done(
        new UnauthorizedException('Chỉ cho phép đăng nhập bằng email @school.edu.vn'),
        null,
      );
    }

    // Tìm hoặc tạo user
    const user = await this.authService.validateOrCreateGoogleUser({
      email,
      full_name: displayName,
      avatar_url: photos?.[0]?.value,
    });

    return done(null, user);
  }
}
