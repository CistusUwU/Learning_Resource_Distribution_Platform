import { Injectable, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import * as bcrypt from 'bcrypt';
import { LoginDto } from './dto/login.dto';
import { AuthResponseDto } from './dto/auth-response.dto';
import { GoogleUserDto } from './dto/google-user.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async login(loginDto: LoginDto): Promise<AuthResponseDto> {
    const { mssv, password, role } = loginDto;
    const code = mssv.trim();
    const errStudent = 'Mã số sinh viên hoặc mật khẩu không đúng';
    const errStaff = 'Mã số cán bộ hoặc mật khẩu không đúng';

    let user: { user_id: number; email: string; password_hash: string | null; is_active: boolean | null } | null = null;
    let university_id = '';
    let full_name = '';
    let resolvedRole: 'STUDENT' | 'STAFF' = role || 'STUDENT';

    if (resolvedRole === 'STAFF') {
      const lecturer = await this.prisma.lecturer.findUnique({
        where: { lecturer_code: code },
        include: { user: true },
      });
      if (lecturer?.user) {
        user = lecturer.user;
        university_id = lecturer.lecturer_code;
        full_name = lecturer.full_name;
      }
      if (!user) throw new UnauthorizedException(errStaff);
    } else {
      const student = await this.prisma.student.findUnique({
        where: { student_code: code },
        include: { user: true },
      });
      if (student?.user) {
        user = student.user;
        university_id = student.student_code;
        full_name = student.full_name;
      }
      if (!user) throw new UnauthorizedException(errStudent);
    }

    let isPasswordValid = false;
    if (user.password_hash) {
      if (user.password_hash.startsWith('$2b$') || user.password_hash.startsWith('$2a$')) {
        isPasswordValid = await bcrypt.compare(password, user.password_hash);
      } else {
        isPasswordValid = user.password_hash === password;
      }
    }

    if (!isPasswordValid) {
      throw new UnauthorizedException(resolvedRole === 'STAFF' ? errStaff : errStudent);
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Tài khoản đã bị khóa');
    }

    const payload = { sub: user.user_id, email: user.email };
    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: {
        id: user.user_id,
        university_id,
        full_name,
        email: user.email,
        role: resolvedRole,
      },
    };
  }

  async validateUser(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { user_id: userId },
    });

    if (!user || !user.is_active) {
      return null;
    }

    return user;
  }

  async validateOrCreateGoogleUser(googleUser: GoogleUserDto) {
    // Tìm user theo email
    let user = await this.prisma.user.findUnique({
      where: { email: googleUser.email },
    });

    if (!user) {
      // Tạo user mới nếu chưa tồn tại
      user = await this.prisma.user.create({
        data: {
          email: googleUser.email,
          is_active: true,
        },
      });
    }

    if (!user.is_active) {
      throw new UnauthorizedException('Tài khoản đã bị khóa');
    }

    return user;
  }

  async generateTokenForUser(user: any): Promise<AuthResponseDto> {
    const payload = {
      sub: user.user_id,
      email: user.email,
    };

    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: {
        id: user.user_id,
        university_id: '',
        full_name: '',
        email: user.email,
        role: 'STUDENT',
      },
    };
  }

  // TESTING ONLY: Register new user with password hashing
  // In production, accounts are school-provided, not self-registered
  async register(registerDto: RegisterDto): Promise<AuthResponseDto> {
    const { email, password, full_name, role, student_code, lecturer_code, major_id, enrollment_year, is_admin } = registerDto;

    console.log('📝 Registration attempt:', { email, role, full_name });

    const existingUser = await this.prisma.user.findUnique({
      where: { email },
    });

    if (existingUser) {
      console.log('❌ User already exists:', email);
      throw new BadRequestException('Email đã được sử dụng');
    }

    if (role === 'STAFF' && is_admin) {
      const existingAdmin = await this.prisma.lecturer.findFirst({
        where: { is_admin: true },
      });

      if (existingAdmin) {
        console.log('❌ Admin already exists in the system');
        throw new BadRequestException(
          'Chỉ được có 1 quản trị viên trong hệ thống. Vui lòng đăng ký với is_admin: false hoặc sử dụng tài khoản admin hiện có.'
        );
      }
    }

    const effectiveMajorId = role === 'STUDENT' ? (major_id ?? 1) : major_id;
    if (effectiveMajorId != null) {
      const major = await this.prisma.major.findUnique({
        where: { major_id: effectiveMajorId },
      });
      if (!major) {
        throw new BadRequestException(`major_id ${effectiveMajorId} không tồn tại. Vui lòng tạo ngành trước hoặc dùng major_id hợp lệ.`);
      }
    }

    if (role === 'STAFF' && effectiveMajorId == null) {
      throw new BadRequestException('major_id là bắt buộc cho tài khoản STAFF');
    }

    const saltRounds = 10;
    const password_hash = await bcrypt.hash(password, saltRounds);
    console.log('🔐 Password hashed successfully');

    type TxResult = { user: { user_id: number; email: string }; university_id: string };
    let result: TxResult;

    try {
      result = await this.prisma.$transaction(async (tx): Promise<TxResult> => {
        const user = await tx.user.create({
          data: {
            email,
            password_hash,
            is_active: true,
          },
        });
        console.log('✅ User created:', { user_id: user.user_id, email: user.email });

        if (role === 'STUDENT') {
          const n = await tx.student.count();
          const code = student_code || `SV${(n + 1).toString().padStart(4, '0')}`;
          const student = await tx.student.create({
            data: {
              user_id: user.user_id,
              student_code: code,
              full_name,
              major_id: effectiveMajorId ?? 1,
              enrollment_year: enrollment_year ?? new Date().getFullYear(),
            },
          });
          console.log('✅ Student profile created:', { user_id: student.user_id, student_code: student.student_code });
          return { user, university_id: student.student_code };
        }

        const n = await tx.lecturer.count();
        const code = lecturer_code || `CB${(n + 1).toString().padStart(4, '0')}`;
        const lecturer = await tx.lecturer.create({
          data: {
            user_id: user.user_id,
            lecturer_code: code,
            full_name,
            major_id: effectiveMajorId!,
            is_admin: is_admin ?? false,
          },
        });
        console.log('✅ Lecturer profile created:', { user_id: lecturer.user_id, lecturer_code: lecturer.lecturer_code });
        return { user, university_id: lecturer.lecturer_code };
      });
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError) {
        if (e.code === 'P2002') {
          throw new BadRequestException('Email hoặc mã sinh viên/cán bộ đã được sử dụng. Vui lòng thử mã khác.');
        }
        if (e.code === 'P2003') {
          throw new BadRequestException('Tham chiếu không hợp lệ (ví dụ: major_id không tồn tại).');
        }
      }
      throw e;
    }

    console.log('🎉 Registration completed successfully');

    const payload = { sub: result.user.user_id, email: result.user.email };
    const access_token = this.jwtService.sign(payload);

    return {
      access_token,
      user: {
        id: result.user.user_id,
        university_id: result.university_id,
        full_name,
        email: result.user.email,
        role,
      },
    };
  }
}
