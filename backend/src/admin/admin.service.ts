import { Injectable, NotFoundException, ForbiddenException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  RejectBookDto,
  RequestChangesDto,
  ApproveWithConditionsDto,
  BatchApproveDto,
  CreateTagDto,
  UpdateTagDto,
  MergeTagsDto,
  TransferOwnershipDto,
} from './dto/admin-requests.dto';
import { ApprovalDto, TagDto, CategoryDto, StaffMemberDto, AuditLogDto } from './dto/admin-responses.dto';

@Injectable()
export class AdminService {
  constructor(private prisma: PrismaService) {}

  async clearAllStudioCache(userId: number): Promise<{ deleted: number }> {
    await this.verifyAdmin(userId);
    const result = await this.prisma.studioCache.deleteMany({});
    return { deleted: result.count };
  }

  private async verifyAdmin(userId: number): Promise<void> {
    const lecturer = await this.prisma.lecturer.findUnique({
      where: { user_id: userId },
    });

    if (!lecturer || !lecturer.is_admin) {
      throw new ForbiddenException('Admin access required');
    }
  }

  async getApprovals(userId: number): Promise<ApprovalDto[]> {
    await this.verifyAdmin(userId);

    const books = await this.prisma.book.findMany({
      where: {
        approval_status: 'PENDING',
      },
      include: {
        book_author: {
          include: {
            lecturer: true,
          },
        },
        course_book: {
          include: {
            course: true,
          },
        },
        book_version_history: {
          orderBy: { submitted_at: 'desc' },
        },
        book_major: {
          include: {
            major: true,
          },
        },
      },
      orderBy: {
        submitted_at: 'desc',
      },
    });

    return books.map((book) => {
      const primaryAuthor = book.book_author[0];
      const lecturer = primaryAuthor?.lecturer;
      const primaryCourse = book.course_book[0]?.course;
      const authorNames = book.book_author
        .map((ba) => ba.lecturer?.full_name)
        .filter(Boolean)
        .join(', ') || 'Unknown';

      // Find the pending version (the one being reviewed)
      const pendingVersion = book.book_version_history.find(
        vh => vh.status === 'PENDING'
      );

      // Find the latest approved version (if any)
      const approvedVersions = book.book_version_history
        .filter(vh => vh.status === 'APPROVED')
        .sort((a, b) => {
          const aNum = parseInt(a.version_number.replace('v', '')) || 0;
          const bNum = parseInt(b.version_number.replace('v', '')) || 0;
          return bNum - aNum;
        });
      const latestApprovedVersion = approvedVersions[0];

      // Determine version to display: pending version if exists, otherwise latest approved, otherwise 'v1'
      const displayVersion = pendingVersion 
        ? pendingVersion.version_number 
        : (latestApprovedVersion ? latestApprovedVersion.version_number : 'v1');

      // Determine if this is a new book (no approved versions) or an update
      const isNewBook = approvedVersions.length === 0;
      const replacesVersion = pendingVersion && latestApprovedVersion 
        ? latestApprovedVersion.version_number 
        : undefined;

      // Get change log from pending version, or from latest approved if no pending
      const changeLog = pendingVersion?.change_log 
        || latestApprovedVersion?.change_log 
        || book.rejection_reason 
        || '';

      // Get tags from book_major
      const tags = book.book_major.map((bm) => bm.major.major_name);

      return {
        id: book.book_id,
        book: {
          id: book.book_id,
          title: book.title,
          version: displayVersion,
          price_vnd: book.price ? Number(book.price) : 0,
          author: authorNames,
          type: 'Main', // Default type since not tracked in schema
          tags: tags,
          description: book.description || undefined,
          cover_image: book.cover_image || undefined,
        },
        teacher: {
          id: lecturer?.user_id || 0,
          name: lecturer?.full_name || 'Unknown',
          department: undefined, // Lecturer model doesn't have department field
        },
        course: primaryCourse ? {
          id: primaryCourse.course_id,
          code: primaryCourse.course_code,
        } : undefined,
        status: 'PENDING' as const,
        submitted_at: book.submitted_at || book.created_at || new Date(),
        indicators: {
          copyright_flag: false, // Add logic to detect copyright issues if needed
          is_new_book: isNewBook,
          replaces_version: replacesVersion,
        },
        change_log: changeLog,
      };
    });
  }

  async approveBook(userId: number, bookId: number): Promise<void> {
    await this.verifyAdmin(userId);

    const book = await this.prisma.book.findUnique({
      where: { book_id: bookId },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.approval_status !== 'PENDING') {
      throw new BadRequestException('Book is not pending approval');
    }

    await this.prisma.$transaction(async (tx) => {
      // Update book status
      await tx.book.update({
        where: { book_id: bookId },
        data: {
          approval_status: 'APPROVED',
          approved_by_id: userId,
          approved_at: new Date(),
        },
      });

      // Update version history to APPROVED
      const latestPendingVersion = await tx.book_version_history.findFirst({
        where: {
          book_id: bookId,
          status: 'PENDING',
        },
        orderBy: { submitted_at: 'desc' },
      });

      if (latestPendingVersion) {
        await tx.book_version_history.update({
          where: { version_history_id: latestPendingVersion.version_history_id },
          data: {
            status: 'APPROVED',
            reviewed_by_id: userId,
            reviewed_at: new Date(),
          },
        });
      }
    });
  }

  async rejectBook(userId: number, bookId: number, dto: RejectBookDto): Promise<void> {
    await this.verifyAdmin(userId);

    const book = await this.prisma.book.findUnique({
      where: { book_id: bookId },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.approval_status !== 'PENDING') {
      throw new BadRequestException('Book is not pending approval');
    }

    await this.prisma.$transaction(async (tx) => {
      // Update book status
      await tx.book.update({
        where: { book_id: bookId },
        data: {
          approval_status: 'REJECTED',
          rejection_reason: dto.reason,
        },
      });

      // Update version history to FAILED_APPROVAL
      const latestPendingVersion = await tx.book_version_history.findFirst({
        where: {
          book_id: bookId,
          status: 'PENDING',
        },
        orderBy: { submitted_at: 'desc' },
      });

      if (latestPendingVersion) {
        await tx.book_version_history.update({
          where: { version_history_id: latestPendingVersion.version_history_id },
          data: {
            status: 'FAILED_APPROVAL',
            reviewed_by_id: userId,
            reviewed_at: new Date(),
            rejection_reason: dto.reason,
          },
        });
      }
    });
  }

  async requestChanges(userId: number, bookId: number, dto: RequestChangesDto): Promise<void> {
    await this.verifyAdmin(userId);

    const book = await this.prisma.book.findUnique({
      where: { book_id: bookId },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    await this.prisma.$transaction(async (tx) => {
      // Set status to UPDATE_REQUIRED (or REJECTED if UPDATE_REQUIRED not supported)
      await tx.book.update({
        where: { book_id: bookId },
        data: {
          approval_status: 'UPDATE_REQUIRED',
          rejection_reason: dto.message,
        },
      });

      // Update version history to FAILED_APPROVAL
      const latestPendingVersion = await tx.book_version_history.findFirst({
        where: {
          book_id: bookId,
          status: 'PENDING',
        },
        orderBy: { submitted_at: 'desc' },
      });

      if (latestPendingVersion) {
        await tx.book_version_history.update({
          where: { version_history_id: latestPendingVersion.version_history_id },
          data: {
            status: 'FAILED_APPROVAL',
            reviewed_by_id: userId,
            reviewed_at: new Date(),
            rejection_reason: dto.message,
          },
        });
      }
    });
  }

  async approveWithConditions(userId: number, bookId: number, dto: ApproveWithConditionsDto): Promise<void> {
    await this.verifyAdmin(userId);

    const book = await this.prisma.book.findUnique({
      where: { book_id: bookId },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    if (book.approval_status !== 'PENDING') {
      throw new BadRequestException('Book is not pending approval');
    }

    await this.prisma.book.update({
      where: { book_id: bookId },
      data: {
        approval_status: 'APPROVED',
        approved_by_id: userId,
        approved_at: new Date(),
      },
    });
  }

  async batchApprove(userId: number, dto: BatchApproveDto): Promise<void> {
    await this.verifyAdmin(userId);

    await this.prisma.book.updateMany({
      where: {
        book_id: { in: dto.ids },
        approval_status: 'PENDING',
      },
      data: {
        approval_status: 'APPROVED',
        approved_by_id: userId,
        approved_at: new Date(),
      },
    });
  }

  async getTags(userId: number): Promise<{ tags: TagDto[]; categories: CategoryDto[] }> {
    await this.verifyAdmin(userId);

    const majors = await this.prisma.major.findMany({
      include: {
        book_major: true,
        course: true,
        student: true,
        lecturer: true,
      },
      orderBy: { major_name: 'asc' },
    });

    const tags: TagDto[] = majors.map((major) => ({
      id: major.major_id,
      name: major.major_name,
      type: 'subject' as const,
      description: major.description || undefined,
      usage_count: major.book_major.length + major.course.length + major.student.length + major.lecturer.length,
      status: 'active' as const,
    }));

    const categories: CategoryDto[] = majors.map((major) => ({
      id: major.major_id,
      name: major.major_name,
    }));

    return { tags, categories };
  }

  async createTag(userId: number, dto: CreateTagDto): Promise<TagDto> {
    await this.verifyAdmin(userId);

    const existing = await this.prisma.major.findFirst({
      where: { major_name: dto.name },
    });

    if (existing) {
      throw new BadRequestException('Ngành với tên này đã tồn tại');
    }

    const majorCode = this.generateMajorCode(dto.name);
    const existingCode = await this.prisma.major.findUnique({
      where: { major_code: majorCode },
    });

    if (existingCode) {
      throw new BadRequestException(`Mã ngành ${majorCode} đã tồn tại. Vui lòng thử tên khác.`);
    }

    const major = await this.prisma.major.create({
      data: {
        major_code: majorCode,
        major_name: dto.name,
        description: dto.description,
        faculty: dto.type === 'SUBJECT' ? 'Khoa học' : dto.type === 'SKILL' ? 'Kỹ năng' : 'Cấp độ',
      },
      include: {
        book_major: true,
        course: true,
        student: true,
        lecturer: true,
      },
    });

    return {
      id: major.major_id,
      name: major.major_name,
      type: 'subject' as const,
      description: major.description || undefined,
      usage_count: major.book_major.length + major.course.length + major.student.length + major.lecturer.length,
      status: 'active' as const,
    };
  }

  private generateMajorCode(name: string): string {
    const normalized = name
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, '')
      .trim();
    
    const words = normalized.split(/\s+/).filter(Boolean);
    if (words.length === 0) return 'MAJOR';
    
    if (words.length === 1) {
      return words[0].slice(0, 20).padEnd(3, 'X');
    }
    
    const code = words.map((w) => w[0]).join('').slice(0, 20);
    return code.length >= 3 ? code : code + 'X'.repeat(3 - code.length);
  }

  async updateTag(userId: number, tagId: number, dto: UpdateTagDto): Promise<TagDto> {
    await this.verifyAdmin(userId);

    const major = await this.prisma.major.findUnique({
      where: { major_id: tagId },
    });

    if (!major) {
      throw new NotFoundException('Ngành không tồn tại');
    }

    if (dto.name && dto.name !== major.major_name) {
      const existing = await this.prisma.major.findFirst({
        where: { major_name: dto.name },
      });

      if (existing) {
        throw new BadRequestException('Ngành với tên này đã tồn tại');
      }
    }

    const updated = await this.prisma.major.update({
      where: { major_id: tagId },
      data: {
        major_name: dto.name || major.major_name,
        description: dto.description !== undefined ? dto.description : major.description,
      },
      include: {
        book_major: true,
        course: true,
        student: true,
        lecturer: true,
      },
    });

    return {
      id: updated.major_id,
      name: updated.major_name,
      type: 'subject' as const,
      description: updated.description || undefined,
      usage_count: updated.book_major.length + updated.course.length + updated.student.length + updated.lecturer.length,
      status: 'active' as const,
    };
  }

  async mergeTags(userId: number, dto: MergeTagsDto): Promise<void> {
    await this.verifyAdmin(userId);

    const fromMajor = await this.prisma.major.findFirst({
      where: { major_name: dto.from },
    });

    const toMajor = await this.prisma.major.findFirst({
      where: { major_name: dto.to },
    });

    if (!fromMajor) {
      throw new NotFoundException(`Ngành nguồn "${dto.from}" không tồn tại`);
    }

    if (!toMajor) {
      throw new NotFoundException(`Ngành đích "${dto.to}" không tồn tại`);
    }

    if (fromMajor.major_id === toMajor.major_id) {
      throw new BadRequestException('Không thể merge ngành với chính nó');
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.book_major.updateMany({
        where: { major_id: fromMajor.major_id },
        data: { major_id: toMajor.major_id },
      });

      await tx.course.updateMany({
        where: { major_id: fromMajor.major_id },
        data: { major_id: toMajor.major_id },
      });

      await tx.student.updateMany({
        where: { major_id: fromMajor.major_id },
        data: { major_id: toMajor.major_id },
      });

      await tx.lecturer.updateMany({
        where: { major_id: fromMajor.major_id },
        data: { major_id: toMajor.major_id },
      });

      await tx.major.delete({
        where: { major_id: fromMajor.major_id },
      });
    });
  }

  async deprecateTag(userId: number, tagId: number): Promise<void> {
    await this.verifyAdmin(userId);

    const major = await this.prisma.major.findUnique({
      where: { major_id: tagId },
      include: {
        book_major: true,
        course: true,
        student: true,
        lecturer: true,
      },
    });

    if (!major) {
      throw new NotFoundException('Ngành không tồn tại');
    }

    const usageCount = major.book_major.length + major.course.length + major.student.length + major.lecturer.length;
    if (usageCount > 0) {
      throw new BadRequestException(
        `Không thể xóa ngành đang được sử dụng (${usageCount} tham chiếu). Vui lòng merge hoặc chuyển tham chiếu trước.`
      );
    }

    await this.prisma.major.delete({
      where: { major_id: tagId },
    });
  }

  async getStaff(userId: number): Promise<StaffMemberDto[]> {
    await this.verifyAdmin(userId);

    const lecturers = await this.prisma.lecturer.findMany({
      include: {
        user: true,
        book_author: true,
        course: true,
        major: true,
      },
    });

    return lecturers.map((lecturer) => ({
      id: lecturer.user_id,
      name: lecturer.full_name,
      department: lecturer.major?.major_name ?? lecturer.major?.major_code ?? undefined,
      system_role: lecturer.is_admin ? 'ADMIN' : 'NORMAL',
      status: lecturer.user?.is_active !== false ? 'active' : 'suspended',
      books_owned: lecturer.book_author.length,
      // Giữ thêm cho tương thích nếu có chỗ dùng
      full_name: lecturer.full_name,
      email: lecturer.user?.email,
      lecturer_code: lecturer.lecturer_code,
      is_admin: lecturer.is_admin || false,
      books_count: lecturer.book_author.length,
      courses_count: lecturer.course.length,
    }));
  }

  async promoteStaff(userId: number, staffId: number): Promise<void> {
    await this.verifyAdmin(userId);

    await this.prisma.lecturer.update({
      where: { user_id: staffId },
      data: { is_admin: true },
    });
  }

  async revokeStaff(userId: number, staffId: number): Promise<void> {
    await this.verifyAdmin(userId);

    await this.prisma.lecturer.update({
      where: { user_id: staffId },
      data: { is_admin: false },
    });
  }

  async suspendStaff(userId: number, staffId: number): Promise<void> {
    await this.verifyAdmin(userId);

    await this.prisma.user.update({
      where: { user_id: staffId },
      data: { is_active: false },
    });
  }

  async transferOwnership(userId: number, dto: TransferOwnershipDto): Promise<void> {
    await this.verifyAdmin(userId);

    // Update book_author records
    await this.prisma.book_author.updateMany({
      where: {
        lecturer_id: dto.from_staff_id,
        book_id: { in: dto.book_ids },
      },
      data: {
        lecturer_id: dto.to_staff_id,
      },
    });
  }

  async getAuditLogs(
    userId: number,
    staff?: string,
    action?: string,
    from?: string,
    to?: string,
  ): Promise<AuditLogDto[]> {
    await this.verifyAdmin(userId);

    // This would require an audit_logs table
    return [];
  }

  async getAuditLogDetail(userId: number, logId: number): Promise<AuditLogDto> {
    await this.verifyAdmin(userId);

    // This would require an audit_logs table
    throw new NotFoundException('Audit log not found');
  }

  async exportAuditLogs(userId: number, format: string): Promise<any> {
    await this.verifyAdmin(userId);

    // This would generate CSV or PDF export
    return { success: true, format };
  }
}

