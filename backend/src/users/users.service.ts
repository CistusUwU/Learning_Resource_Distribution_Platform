import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findOne(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { user_id: userId },
      include: {
        student: {
          include: {
            major: true,
          },
        },
        lecturer: {
          include: {
            major: true,
          },
        },
      },
    });

    if (!user) {
      return null;
    }

    // Determine role and build response
    if (user.lecturer) {
      return {
        id: user.user_id,
        university_id: user.lecturer.lecturer_code,
        full_name: user.lecturer.full_name,
        email: user.email,
        role: 'STAFF',
        isAdmin: user.lecturer.is_admin || false,
        avatar_url: user.lecturer.avatar_url,
        major: user.lecturer.major ? {
          id: user.lecturer.major.major_id,
          code: user.lecturer.major.major_code,
          name: user.lecturer.major.major_name,
        } : null,
      };
    } else if (user.student) {
      return {
        id: user.user_id,
        university_id: user.student.student_code,
        full_name: user.student.full_name,
        email: user.email,
        role: 'STUDENT',
        isAdmin: false,
        avatar_url: user.student.avatar_url,
        major: user.student.major ? {
          id: user.student.major.major_id,
          code: user.student.major.major_code,
          name: user.student.major.major_name,
        } : null,
      };
    }

    return {
      id: user.user_id,
      university_id: '',
      full_name: '',
      email: user.email,
      role: 'UNKNOWN',
      isAdmin: false,
    };
  }
}
