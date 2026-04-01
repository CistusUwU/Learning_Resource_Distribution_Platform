import { Injectable, CanActivate, ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../../prisma/prisma.service';

export enum UserRole {
  STUDENT = 'STUDENT',
  STAFF = 'STAFF',
  ADMIN = 'ADMIN',
}

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[]>('roles', [
      context.getHandler(),
      context.getClass(),
    ]);

    if (!requiredRoles) {
      return true;
    }

    const request = context.switchToHttp().getRequest();
    const user = request.user;

    if (!user) {
      throw new ForbiddenException('User not authenticated');
    }

    // Student check: validate by student profile in DB
    if (requiredRoles.includes(UserRole.STUDENT)) {
      const student = await this.prisma.student.findUnique({
        where: { user_id: user.id },
      });

      if (!student) {
        throw new ForbiddenException('Access denied. Student role required.');
      }
      return true;
    }

    // Staff/Admin check: keep existing lecturer table lookup
    if (requiredRoles.includes(UserRole.STAFF) || requiredRoles.includes(UserRole.ADMIN)) {
      const lecturer = await this.prisma.lecturer.findUnique({
        where: { user_id: user.id },
      });

      if (!lecturer) {
        throw new ForbiddenException('Access denied. Staff role required.');
      }

      // If admin role is required, check is_admin flag
      if (requiredRoles.includes(UserRole.ADMIN)) {
        if (!lecturer.is_admin) {
          throw new ForbiddenException('Access denied. Admin role required.');
        }
      }

      return true;
    }

    // No specific role required beyond authentication
    return true;
  }
}

