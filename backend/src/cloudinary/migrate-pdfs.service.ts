import { Injectable, Logger } from '@nestjs/common';
import { existsSync } from 'fs';
import { unlink } from 'fs/promises';
import { basename, join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseStorageService } from '../storage/supabase-storage.service';

export interface MigratePdfsResult {
  total: number;
  success: number;
  failed: number;
  skipped: number;
  errors: string[];
  message?: string;
}

@Injectable()
export class MigratePdfsService {
  private readonly logger = new Logger(MigratePdfsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabaseStorage: SupabaseStorageService,
  ) {}

  async migratePdfs(): Promise<MigratePdfsResult> {
    if (!this.supabaseStorage.isConfigured()) {
      return {
        total: 0,
        success: 0,
        failed: 0,
        skipped: 0,
        errors: [],
        message: 'Supabase chưa cấu hình — không migrate.',
      };
    }

    const books = await this.prisma.book.findMany({
      where: {
        NOT: { file_url: { startsWith: 'http' } },
      },
      select: { book_id: true, file_url: true },
    });

    let success = 0;
    let failed = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (const book of books) {
      const raw = (book.file_url || '').trim();
      if (!raw) {
        skipped += 1;
        continue;
      }
      if (/^https?:\/\//i.test(raw)) {
        skipped += 1;
        continue;
      }

      const localPath = raw.startsWith('/') ? join(process.cwd(), raw.replace(/^\//, '')) : join(process.cwd(), raw);
      if (!existsSync(localPath)) {
        failed += 1;
        const msg = `book ${book.book_id}: không tìm thấy file ${localPath}`;
        errors.push(msg);
        this.logger.warn(msg);
        continue;
      }

      const oldPath = book.file_url;
      try {
        const fileName = basename(localPath);
        const publicUrl = await this.supabaseStorage.uploadPdf(localPath, fileName);
        await this.prisma.book.update({
          where: { book_id: book.book_id },
          data: { file_url: publicUrl },
        });
        try {
          await unlink(localPath);
        } catch {
          /* file có thể đã xóa */
        }
        success += 1;
        this.logger.log(`Migrated book ${book.book_id}: ${oldPath} → ${publicUrl}`);
      } catch (e) {
        failed += 1;
        const msg = `book ${book.book_id}: ${(e as Error).message}`;
        errors.push(msg);
        this.logger.warn(msg);
      }
    }

    return {
      total: books.length,
      success,
      failed,
      skipped,
      errors,
    };
  }
}
