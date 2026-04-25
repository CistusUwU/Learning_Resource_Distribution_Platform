import { Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizeSupabaseStoragePublicUrl } from '../common/normalize-supabase-public-url';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BooksService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  async findAll(query?: {
    categoryId?: number;
    search?: string;
    status?: 'APPROVED' | 'PENDING' | 'REJECTED' | 'HIDDEN';
    page?: number;
    limit?: number;
  }) {
    const { categoryId, search, status = 'APPROVED', page = 1, limit = 50 } = query || {};
    const skip = (page - 1) * limit;

    const where: any = {};
    if (categoryId) {
      where.book_major = {
        some: {
          major_id: categoryId,
        },
      };
    }
    if (status) where.approval_status = status;
    if (search) {
      where.OR = [
        { title: { contains: search } },
        { description: { contains: search } },
      ];
    }

    const [books, total] = await Promise.all([
      this.prisma.book.findMany({
        where,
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
          library: true,
        },
        skip,
        take: limit,
        orderBy: { created_at: 'desc' },
      }),
      this.prisma.book.count({ where }),
    ]);

    return {
      books: books.map(book => ({
        id: book.book_id,
        title: book.title,
        description: book.description,
        thumbnail_url: book.cover_image,
        price: Number(book.price),
        category: book.book_major[0]?.major ? {
          id: book.book_major[0].major.major_id,
          name: book.book_major[0].major.major_name,
          slug: book.book_major[0].major.major_code,
        } : null,
        subject: book.book_major[0]?.major ? {
          id: book.book_major[0].major.major_id,
          code: book.book_major[0].major.major_code,
          name: book.book_major[0].major.major_name,
        } : null,
        author: book.book_author.map((ba) => ba.lecturer?.full_name).filter(Boolean).join(', ') || 'Unknown',
        views: book.library.length,
        rating: 4.5,
        total_pages: book.pages,
        created_at: book.created_at,
      })),
      total,
      page,
      limit,
    };
  }

  async findOne(id: number) {
    const book = await this.prisma.book.findUnique({
      where: { book_id: id },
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
        library: true,
        book_version_history: {
          where: { status: 'APPROVED' },
          orderBy: { submitted_at: 'desc' },
          take: 1,
          select: { version_number: true },
        },
      },
    });

    if (!book) {
      throw new NotFoundException(`Book with ID ${id} not found`);
    }

    const version = book.book_version_history?.[0]?.version_number ?? 'v1';
    const supabaseBase = this.config.get<string>('SUPABASE_URL');
    const filePath = normalizeSupabaseStoragePublicUrl(book.file_url, supabaseBase);

    return {
      id: book.book_id,
      title: book.title,
      description: book.description,
      thumbnail_url: book.cover_image,
      file_path: filePath,
      price: Number(book.price),
      version,
      category: book.book_major[0]?.major ? {
        id: book.book_major[0].major.major_id,
        name: book.book_major[0].major.major_name,
        slug: book.book_major[0].major.major_code,
      } : null,
      subject: book.book_major[0]?.major ? {
        id: book.book_major[0].major.major_id,
        code: book.book_major[0].major.major_code,
        name: book.book_major[0].major.major_name,
      } : null,
      author: book.book_author.map((ba) => ba.lecturer?.full_name).filter(Boolean).join(', ') || 'Unknown',
      views: book.library.length,
      rating: 4.5,
      total_pages: book.pages,
      created_at: book.created_at,
    };
  }
}
