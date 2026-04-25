import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizeSupabaseStoragePublicUrl } from '../common/normalize-supabase-public-url';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class UserLibraryService {
  constructor(
    private prisma: PrismaService,
    private config: ConfigService,
  ) {}

  async getUserBooks(userId: number) {
    const library = await this.prisma.library.findMany({
      where: { student_id: userId },
      include: {
        book: {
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
          },
        },
      },
      orderBy: { purchased_date: 'desc' },
    });

    const supabaseBase = this.config.get<string>('SUPABASE_URL');

    return library.map(item => {
      const book = item.book;
      const totalPages = book.pages || 100;
      const progress = totalPages > 0 
        ? Math.round((item.reading_progress || 0) / totalPages * 100) 
        : 0;

      return {
        id: item.library_id,
        book: {
          id: book.book_id,
          title: book.title,
          thumbnail_url: book.cover_image,
          file_path: normalizeSupabaseStoragePublicUrl(book.file_url, supabaseBase),
          category: book.book_major[0]?.major ? {
            id: book.book_major[0].major.major_id,
            name: book.book_major[0].major.major_name,
          } : null,
          author: book.book_author[0]?.lecturer.full_name || 'Unknown',
          total_pages: book.pages,
        },
        progress,
        last_read_page: item.reading_progress || 0,
        purchase_date: item.purchased_date,
      };
    });
  }

  async updateReadingProgress(userId: number, bookId: number, page: number) {
    // Kiểm tra xem user có sách này không
    const libraryItem = await this.prisma.library.findFirst({
      where: {
        student_id: userId,
        book_id: bookId,
      },
    });

    if (!libraryItem) {
      throw new Error('Book not found in user library');
    }

    return this.prisma.library.update({
      where: { library_id: libraryItem.library_id },
      data: { 
        reading_progress: page,
        last_accessed: new Date(),
      },
    });
  }
}
