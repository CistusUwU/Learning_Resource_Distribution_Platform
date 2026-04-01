import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateBookDto, SubmitBookDto, AdoptBookDto, UpdateBookDto } from './dto/create-book.dto';
import { DashboardWidgetsDto, StaffCourseDto, CourseDetailDto, StaffBookDto, AnalyticsDto } from './dto/staff-responses.dto';

function parseVersionNum(s: string): number {
  const num = parseInt(String(s).replace(/^v/i, ''), 10);
  return isNaN(num) ? 0 : num;
}

/** Returns the latest version (highest version number). Simple: latest = current. */
function getCurrentVersion(history: Array<{ version_number: string }>): string {
  if (!history || history.length === 0) return 'v1';
  const sorted = [...history]
    .filter((vh) => vh.version_number)
    .sort((a, b) => parseVersionNum(b.version_number) - parseVersionNum(a.version_number));
  return sorted.length > 0 ? sorted[0].version_number : 'v1';
}

@Injectable()
export class StaffService {
  constructor(private prisma: PrismaService) {}

  async getDashboardWidgets(userId: number): Promise<DashboardWidgetsDto> {
    const lecturer = await this.prisma.lecturer.findUnique({
      where: { user_id: userId },
    });

    if (!lecturer) {
      throw new ForbiddenException('User is not a staff member');
    }

    // Count courses
    const myCourses = await this.prisma.course.count({
      where: { lecturer_id: userId },
    });

    // Count books authored by this lecturer
    const myBooks = await this.prisma.book_author.count({
      where: { lecturer_id: userId },
    });

    // For now, return mock data for other fields that don't have tables yet
    const pendingApprovals = lecturer.is_admin
      ? await this.prisma.book.count({
          where: { approval_status: 'PENDING' },
        })
      : 0;

    const systemAlerts = 0;
    const recentlyPublished = await this.prisma.book.count({
      where: {
        approval_status: 'APPROVED',
        approved_at: {
          gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000), // Last 7 days
        },
      },
    });

    const departmentReports = 0;

    return {
      my_courses: myCourses,
      my_books: myBooks,
      pending_approvals: pendingApprovals,
      system_alerts: systemAlerts,
      recently_published: recentlyPublished,
      department_reports: departmentReports,
    };
  }

  async getCourses(userId: number, tab?: string): Promise<StaffCourseDto[]> {
    const courses = await this.prisma.course.findMany({
      where: { lecturer_id: userId },
      include: {
        lecturer: true,
        course_book: {
          include: {
            book: true,
          },
        },
      },
    });

    // Filter by tab if provided
    let filteredCourses = courses;
    if (tab) {
      // For now, return all courses. You can add filtering logic based on semester/academic_year
      filteredCourses = courses;
    }

    return filteredCourses.map((course) => ({
      id: course.course_id,
      course_code: course.course_code,
      course_name: course.course_name,
      semester: course.semester || '',
      academic_year: course.academic_year || '',
      enrolled_students: 0, // This would require a student_course junction table
      assigned_books: course.course_book.length,
      instructors: [course.lecturer.full_name],
    }));
  }

  async getCourseDetail(userId: number, courseId: number): Promise<CourseDetailDto> {
    const course = await this.prisma.course.findUnique({
      where: { course_id: courseId },
      include: {
        lecturer: true,
        course_book: {
          include: {
            book: true,
          },
        },
      },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.lecturer_id !== userId) {
      throw new ForbiddenException('You do not have access to this course');
    }

    return {
      course: {
        id: course.course_id,
        course_code: course.course_code,
        course_name: course.course_name,
        semester: course.semester || '',
        academic_year: course.academic_year || '',
      },
      instructors: [course.lecturer.full_name],
      sections: {
        required: course.course_book.map((cb) => ({
          book_id: cb.book_id,
          version: 'v1', // You may want to add a version field to course_book
        })),
        supplementary: [],
        references: [],
      },
      instructions: course.description || '',
      access_rules: [],
    };
  }

  async getMyBooks(userId: number): Promise<StaffBookDto[]> {
    const bookAuthors = await this.prisma.book_author.findMany({
      where: { lecturer_id: userId },
      include: {
        lecturer: true,
        book: {
          include: {
            book_author: { include: { lecturer: true } },
            book_major: { include: { major: true } },
            course_book: {
              include: {
                course: true,
              },
            },
            book_version_history: {
              orderBy: { submitted_at: 'desc' },
            },
          },
        },
      },
    });

    return bookAuthors.map((ba) => {
      const authorNames = ba.book.book_author
        .map((a) => a.lecturer?.full_name)
        .filter(Boolean)
        .join(', ') || 'Unknown';
      const tags = ba.book.book_major.map((bm) => bm.major.major_name);
      const currentVersion = getCurrentVersion(ba.book.book_version_history);

      return {
        id: ba.book.book_id,
        title: ba.book.title,
        author: authorNames,
        tags,
        version: currentVersion,
        approval_status: ba.book.approval_status || 'DRAFT',
        last_updated: ba.book.updated_at || ba.book.created_at || new Date(),
        courses_used_in: ba.book.course_book.map((cb) => ({
          id: cb.course.course_id,
          course_code: cb.course.course_code,
        })),
        price_vnd: Number(ba.book.price),
        download_count: ba.book.download_count || 0,
        visibility: ((ba.book as any).visibility as string) || 'COURSE',
        is_archived: !!((ba.book as any).is_archived),
        rejection_reason: ba.book.rejection_reason || undefined,
        description: ba.book.description || undefined,
        file_url: ba.book.file_url || undefined,
        cover_image: ba.book.cover_image || undefined,
        version_history: ba.book.book_version_history.map(vh => ({
          version_number: vh.version_number,
          status: vh.status,
          change_log: vh.change_log || undefined,
          submitted_at: vh.submitted_at || undefined,
          reviewed_at: vh.reviewed_at || undefined,
          rejection_reason: vh.rejection_reason || undefined,
        })),
      };
    });
  }

  async createBook(userId: number, dto: CreateBookDto): Promise<StaffBookDto> {
    if (!dto.title || dto.title.trim() === '') {
      throw new BadRequestException('Title cannot be empty');
    }

    if (!dto.author_ids || dto.author_ids.length === 0) {
      throw new BadRequestException('At least one author is required');
    }

    if (!dto.author_ids.includes(userId)) {
      throw new BadRequestException('You must include yourself as an author');
    }

    // price: DECIMAL(10,2) => max 99_999_999.99
    const priceRaw = dto.price_vnd != null ? Number(dto.price_vnd) : 0;
    const price = Number.isNaN(priceRaw) ? 0 : Math.max(0, Math.min(99_999_999.99, priceRaw));

    const book = await this.prisma.$transaction(async (tx) => {
      const book = await tx.book.create({
        data: {
          title: dto.title,
          description: dto.description || '',
          price,
          file_url: dto.file_url || '',
          cover_image: dto.cover_image || '',
          approval_status: 'DRAFT',
          visibility: 'COURSE',
          is_archived: false,
        },
      });

      await tx.book_author.createMany({
        data: dto.author_ids.map((lecturerId) => ({
          lecturer_id: lecturerId,
          book_id: book.book_id,
          contribution_role: 'Author',
        })),
      });

      return book;
    });

    const bookWithAuthors = await this.prisma.book.findUnique({
      where: { book_id: book.book_id },
      include: {
        book_author: { include: { lecturer: true } },
        course_book: { include: { course: true } },
      },
    });

    const authorNames = bookWithAuthors!.book_author
      .map((ba) => ba.lecturer?.full_name)
      .filter(Boolean)
      .join(', ') || 'Unknown';

    return {
      id: book.book_id,
      title: book.title,
      author: authorNames,
      tags: dto.tags || [],
      version: 'v1',
      approval_status: book.approval_status || 'DRAFT',
      last_updated: book.updated_at || book.created_at || new Date(),
      courses_used_in: bookWithAuthors!.course_book.map((cb) => ({
        id: cb.course.course_id,
        course_code: cb.course.course_code,
      })),
      price_vnd: Number(book.price),
      download_count: book.download_count || 0,
      visibility: 'COURSE',
    };
  }

  async updateBook(userId: number, bookId: number, dto: UpdateBookDto): Promise<StaffBookDto> {
    // Check if user is the author
    const bookAuthor = await this.prisma.book_author.findFirst({
      where: {
        book_id: bookId,
        lecturer_id: userId,
      },
      include: {
        book: {
          include: {
            course_book: {
              include: {
                course: true,
              },
            },
            book_version_history: {
              orderBy: { submitted_at: 'desc' },
            },
          },
        },
      },
    });

    if (!bookAuthor) {
      throw new ForbiddenException('You are not authorized to update this book');
    }

    const book = bookAuthor.book;

    // Note: We allow updates for REJECTED/UPDATE_REQUIRED books because the "Upload New Version"
    // flow uses updateBook + submitBookForApproval. Blocking updateBook would break that flow.
    // Editing metadata and submitting for approval is the intended path for rejected books.

    // Validate title if provided
    if (dto.title !== undefined && (!dto.title || dto.title.trim() === '')) {
      throw new BadRequestException('Title cannot be empty');
    }

    // Prepare update data
    const updateData: any = {
      updated_at: new Date(),
    };

    if (dto.title !== undefined) {
      updateData.title = dto.title;
    }
    if (dto.description !== undefined) {
      updateData.description = dto.description;
    }
    if (dto.file_url !== undefined) {
      updateData.file_url = dto.file_url;
    }
    if (dto.cover_image !== undefined) {
      updateData.cover_image = dto.cover_image;
    }
    if (dto.price_vnd !== undefined) {
      const priceRaw = Number(dto.price_vnd);
      updateData.price = Number.isNaN(priceRaw) ? 0 : Math.max(0, Math.min(99_999_999.99, priceRaw));
    }
    if (dto.visibility !== undefined) {
      const v = String(dto.visibility).toUpperCase();
      if (['PRIVATE', 'COURSE', 'GLOBAL'].includes(v)) {
        updateData.visibility = v;
      }
    }
    if (dto.is_archived !== undefined) {
      const currentlyArchived = !!((book as any).is_archived ?? false);
      if (dto.is_archived === true) {
        updateData.is_archived = true;
      } else if (!currentlyArchived) {
        updateData.is_archived = false;
      }
      // Archived books cannot be unarchived: ignore is_archived: false when already archived
    }

    const updatedBook = await this.prisma.$transaction(async (tx) => {
      const bookResult = await tx.book.update({
        where: { book_id: bookId },
        data: updateData,
        include: {
          book_author: { include: { lecturer: true } },
          course_book: {
            include: {
              course: true,
            },
          },
        },
      });

      if (dto.tags !== undefined && Array.isArray(dto.tags)) {
        await tx.book_major.deleteMany({ where: { book_id: bookId } });
        if (dto.tags.length > 0) {
          const majors = await tx.major.findMany({
            where: { major_name: { in: dto.tags } },
          });
          const majorIds = majors.map((m) => m.major_id);
          if (majorIds.length > 0) {
            await tx.book_major.createMany({
              data: majorIds.map((majorId, idx) => ({
                book_id: bookId,
                major_id: majorId,
                is_primary: idx === 0,
              })),
            });
          }
        }
      }

      return tx.book.findUnique({
        where: { book_id: bookId },
        include: {
          book_author: { include: { lecturer: true } },
          book_major: { include: { major: true } },
          course_book: {
            include: {
              course: true,
            },
          },
          book_version_history: {
            orderBy: { submitted_at: 'desc' },
          },
        },
      });
    });

    if (!updatedBook) {
      throw new NotFoundException('Book not found after update');
    }

    const authorNames = updatedBook.book_author
      .map((a) => a.lecturer?.full_name)
      .filter(Boolean)
      .join(', ') || 'Unknown';

    const tags = (updatedBook.book_major || []).map((bm) => bm.major.major_name);
    const version = getCurrentVersion(updatedBook.book_version_history);

    return {
      id: updatedBook.book_id,
      title: updatedBook.title,
      author: authorNames,
      tags,
      version,
      approval_status: updatedBook.approval_status || 'DRAFT',
      last_updated: updatedBook.updated_at || updatedBook.created_at || new Date(),
      courses_used_in: updatedBook.course_book.map((cb) => ({
        id: cb.course.course_id,
        course_code: cb.course.course_code,
      })),
      price_vnd: Number(updatedBook.price),
      download_count: updatedBook.download_count || 0,
      visibility: ((updatedBook as any).visibility as string) || 'COURSE',
      is_archived: !!((updatedBook as any).is_archived),
      description: updatedBook.description || undefined,
      rejection_reason: updatedBook.rejection_reason || undefined,
    };
  }

  async submitBookForApproval(userId: number, bookId: number, dto: SubmitBookDto): Promise<void> {
    // Check if user is the author
    const bookAuthor = await this.prisma.book_author.findFirst({
      where: {
        book_id: bookId,
        lecturer_id: userId,
      },
      include: {
        book: true,
      },
    });

    if (!bookAuthor) {
      throw new ForbiddenException('You are not authorized to submit this book');
    }

    const book = bookAuthor.book;

    // Admin who is the author skips approval: auto-approve own textbook
    const lecturer = await this.prisma.lecturer.findUnique({
      where: { user_id: userId },
    });
    const isAdminAuthor = !!lecturer?.is_admin;

    // Calculate next version number: use max across ALL history (approved, failed, rejected, etc.)
    const allVersions = await this.prisma.book_version_history.findMany({
      where: { book_id: bookId },
      select: { version_number: true },
    });
    const maxVersionNum = allVersions.reduce((max, vh) => {
      const num = parseInt(String(vh.version_number).replace(/^v/i, ''), 10) || 0;
      return Math.max(max, num);
    }, 0);
    const nextVersion = `v${maxVersionNum + 1}`;

    const isNewVersion = book.approval_status === 'APPROVED';
    const changeLog = dto.change_log || (isNewVersion ? `New version ${nextVersion} uploaded` : 'Initial submission');

    await this.prisma.$transaction(async (tx) => {
      if (isAdminAuthor) {
        // Auto-approve: set book to APPROVED and version history to APPROVED
        await tx.book.update({
          where: { book_id: bookId },
          data: {
            approval_status: 'APPROVED',
            submitted_at: new Date(),
            approved_by_id: userId,
            approved_at: new Date(),
          },
        });
        await tx.book_version_history.create({
          data: {
            book_id: bookId,
            version_number: nextVersion,
            status: 'APPROVED',
            change_log: changeLog,
            submitted_at: new Date(),
            reviewed_by_id: userId,
            reviewed_at: new Date(),
          },
        });
      } else {
        // Normal flow: PENDING
        await tx.book.update({
          where: { book_id: bookId },
          data: {
            approval_status: 'PENDING',
            submitted_at: new Date(),
          },
        });
        await tx.book_version_history.create({
          data: {
            book_id: bookId,
            version_number: nextVersion,
            status: 'PENDING',
            change_log: changeLog,
            submitted_at: new Date(),
          },
        });
      }
    });
  }

  async cancelSubmission(userId: number, bookId: number): Promise<void> {
    // Check if user is the author
    const bookAuthor = await this.prisma.book_author.findFirst({
      where: {
        book_id: bookId,
        lecturer_id: userId,
      },
      include: {
        book: true,
      },
    });

    if (!bookAuthor) {
      throw new ForbiddenException('You are not authorized to cancel submission for this book');
    }

    // Only allow canceling if status is PENDING
    if (bookAuthor.book.approval_status !== 'PENDING') {
      throw new BadRequestException('Can only cancel submission for books with PENDING status');
    }

    await this.prisma.$transaction(async (tx) => {
      // Update book status back to DRAFT
      await tx.book.update({
        where: { book_id: bookId },
        data: {
          approval_status: 'DRAFT',
          submitted_at: null,
        },
      });

      // Update the latest pending version history to CANCELLED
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
            status: 'CANCELLED',
            reviewed_at: new Date(),
          },
        });
      }
    });
  }

  async cancelPublication(userId: number, bookId: number): Promise<void> {
    const bookAuthor = await this.prisma.book_author.findFirst({
      where: {
        book_id: bookId,
        lecturer_id: userId,
      },
      include: { book: true },
    });

    if (!bookAuthor) {
      throw new ForbiddenException('You are not authorized to cancel publication for this book');
    }

    if (bookAuthor.book.approval_status !== 'APPROVED') {
      throw new BadRequestException('Can only cancel publication for approved books');
    }

    await this.prisma.book.update({
      where: { book_id: bookId },
      data: {
        approval_status: 'DRAFT',
        submitted_at: null,
        approved_by_id: null,
        approved_at: null,
      },
    });
  }

  async getGlobalLibrary(): Promise<StaffBookDto[]> {
    const books = await this.prisma.book.findMany({
      where: {
        approval_status: 'APPROVED',
      },
      include: {
        book_author: {
          include: {
            lecturer: true,
          },
        },
        book_major: {
          include: {
            major: true,
          },
        },
        course_book: {
          include: {
            course: true,
          },
        },
        book_version_history: true,
      },
    });

    return books.map((book) => {
      const authorNames = book.book_author
        .map((a) => a.lecturer?.full_name)
        .filter(Boolean)
        .join(', ') || 'Unknown';
      
      const tags = book.book_major.map((bm) => bm.major.major_name);
      const latestVersion = getCurrentVersion(book.book_version_history);
      
      return {
        id: book.book_id,
        title: book.title,
        author: authorNames,
        tags,
        version: latestVersion,
        approval_status: book.approval_status || 'DRAFT',
        last_updated: book.updated_at || book.created_at || new Date(),
        courses_used_in: book.course_book.map((cb) => ({
          id: cb.course.course_id,
          course_code: cb.course.course_code,
        })),
        price_vnd: Number(book.price),
        download_count: book.download_count || 0,
        visibility: ((book as any).visibility as string) || 'COURSE',
        description: book.description || undefined,
        cover_image: book.cover_image || undefined,
        file_url: book.file_url || undefined,
      };
    });
  }

  async getApprovedBooksForAdoption(userId: number): Promise<StaffBookDto[]> {
    // Same logic as getGlobalLibrary but accessible to all staff
    return this.getGlobalLibrary();
  }

  async adoptBookToCourse(userId: number, courseId: number, dto: AdoptBookDto): Promise<void> {
    // Check if course belongs to user
    const course = await this.prisma.course.findUnique({
      where: { course_id: courseId },
    });

    if (!course) {
      throw new NotFoundException('Course not found');
    }

    if (course.lecturer_id !== userId) {
      throw new ForbiddenException('You do not have access to this course');
    }

    // Check if book exists
    const book = await this.prisma.book.findUnique({
      where: { book_id: dto.book_id },
    });

    if (!book) {
      throw new NotFoundException('Book not found');
    }

    // Create course_book relationship
    await this.prisma.course_book.create({
      data: {
        course_id: courseId,
        book_id: dto.book_id,
        semester_used: dto.section,
      },
    });
  }

  async getActiveTags(userId: number) {
    const lecturer = await this.prisma.lecturer.findUnique({
      where: { user_id: userId },
    });

    if (!lecturer) {
      throw new ForbiddenException('Staff access required');
    }

    const majors = await this.prisma.major.findMany({
      include: {
        book_major: true,
        course: true,
        student: true,
        lecturer: true,
      },
      orderBy: { major_name: 'asc' },
    });

    return majors.map((major) => ({
      id: major.major_id,
      name: major.major_name,
      type: 'subject' as const,
      usage_count: major.book_major.length + major.course.length + major.student.length + major.lecturer.length,
      status: 'active' as const,
    }));
  }

  async getLecturers(): Promise<Array<{ id: number; name: string; lecturer_code: string }>> {
    const lecturers = await this.prisma.lecturer.findMany({
      include: { user: true },
      orderBy: { full_name: 'asc' },
    });

    return lecturers.map((l) => ({
      id: l.user_id,
      name: l.full_name,
      lecturer_code: l.lecturer_code,
    }));
  }

  async getAnalytics(userId: number): Promise<AnalyticsDto> {
    // Get books by this lecturer
    const bookAuthors = await this.prisma.book_author.findMany({
      where: { lecturer_id: userId },
    });

    const bookIds = bookAuthors.map((ba) => ba.book_id);

    // Get most accessed books
    const mostAccessed = await this.prisma.book.findMany({
      where: {
        book_id: { in: bookIds },
      },
      orderBy: {
        view_count: 'desc',
      },
      take: 10,
    });

    // Get least accessed books
    const leastAccessed = await this.prisma.book.findMany({
      where: {
        book_id: { in: bookIds },
      },
      orderBy: {
        view_count: 'asc',
      },
      take: 10,
    });

    // Calculate weekly trends from actual library access data
    const now = new Date();
    const weeklyTrends = [];
    
    for (let i = 11; i >= 0; i--) {
      const weekStart = new Date(now);
      weekStart.setDate(now.getDate() - (i + 1) * 7);
      const weekEnd = new Date(now);
      weekEnd.setDate(now.getDate() - i * 7);

      const accessCount = await this.prisma.library.count({
        where: {
          book_id: { in: bookIds },
          last_accessed: {
            gte: weekStart,
            lt: weekEnd,
          },
        },
      });

      // Format week label (e.g., "W1", "W2", etc.)
      weeklyTrends.push({
        week_label: `W${12 - i}`,
        accesses: accessCount,
      });
    }

    return {
      most_accessed: mostAccessed.map((book) => ({
        book_id: book.book_id,
        title: book.title,
        count: book.view_count || 0,
      })),
      least_accessed: leastAccessed.map((book) => ({
        book_id: book.book_id,
        title: book.title,
        count: book.view_count || 0,
      })),
      weekly_trends: weeklyTrends,
    };
  }

}
