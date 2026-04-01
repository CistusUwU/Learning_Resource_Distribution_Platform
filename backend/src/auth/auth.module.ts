import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { GoogleStrategy } from './google.strategy';
import { PrismaService } from '../prisma/prisma.service';
import { RolesGuard } from './guards/roles.guard';

// Only register GoogleStrategy when credentials are set (use POST /auth/google/mock when empty)
const authProviders = [
  AuthService,
  JwtStrategy,
  PrismaService,
  RolesGuard,
  ...(process.env.GOOGLE_CLIENT_ID ? [GoogleStrategy] : []),
];

@Module({
  imports: [
    PassportModule,
    JwtModule.registerAsync({
      imports: [ConfigModule],
      useFactory: async (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: {
          expiresIn: configService.get<string>('JWT_EXPIRES_IN') || '7d',
        },
      }),
      inject: [ConfigService],
    }),
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    JwtStrategy,
    // Only register GoogleStrategy when OAuth credentials are configured
    ...(process.env.GOOGLE_CLIENT_ID ? [GoogleStrategy] : []),
    PrismaService,
    RolesGuard,
  ],
  exports: [AuthService, RolesGuard],
})
export class AuthModule {}
