import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { readFileSync } from 'fs';
import { basename } from 'path';

@Injectable()
export class SupabaseStorageService {
  private readonly logger = new Logger(SupabaseStorageService.name);
  private readonly supabase: SupabaseClient | null;
  private readonly bucket: string;
  private readonly configured: boolean;

  constructor(private readonly config: ConfigService) {
    const url = this.config.get<string>('SUPABASE_URL')?.trim();
    const secret = this.config.get<string>('SUPABASE_SECRET_KEY')?.trim();
    this.bucket = this.config.get<string>('SUPABASE_BUCKET')?.trim() || 'books';

    if (url && secret) {
      this.supabase = createClient(url, secret);
      this.configured = true;
    } else {
      this.supabase = null;
      this.configured = false;
      this.logger.warn(
        'Supabase Storage chưa cấu hình (SUPABASE_URL / SUPABASE_SECRET_KEY). Upload bucket bị tắt.',
      );
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  private safeFileName(name: string): string {
    const base = basename(name).replace(/[^\w.\-]/g, '_') || 'document.pdf';
    return base.endsWith('.pdf') ? base : `${base}.pdf`;
  }

  async uploadPdf(filePath: string, fileName: string): Promise<string> {
    if (!this.supabase) {
      throw new Error('Supabase chưa cấu hình');
    }
    const buffer = readFileSync(filePath);
    return this.uploadPdfBuffer(buffer, fileName);
  }

  async uploadPdfBuffer(buffer: Buffer, fileName: string): Promise<string> {
    if (!this.supabase) {
      throw new Error('Supabase chưa cấu hình');
    }
    const uniqueName = `pdf/${Date.now()}_${this.safeFileName(fileName)}`;

    const { error } = await this.supabase.storage.from(this.bucket).upload(uniqueName, buffer, {
      contentType: 'application/pdf',
      upsert: false,
    });

    if (error) {
      throw new Error(`Supabase upload failed: ${error.message}`);
    }

    const { data: urlData } = this.supabase.storage.from(this.bucket).getPublicUrl(uniqueName);
    return urlData.publicUrl;
  }

  async deleteFile(fileUrl: string): Promise<void> {
    if (!this.supabase) {
      this.logger.warn('deleteFile bỏ qua — Supabase chưa cấu hình');
      return;
    }
    const marker = `/storage/v1/object/public/${this.bucket}/`;
    const idx = fileUrl.indexOf(marker);
    if (idx === -1) {
      this.logger.warn(`deleteFile: không parse được path từ URL`);
      return;
    }
    const path = decodeURIComponent(fileUrl.slice(idx + marker.length).split('?')[0]);
    if (!path) return;

    const { error } = await this.supabase.storage.from(this.bucket).remove([path]);
    if (error) {
      this.logger.warn(`Supabase remove failed: ${error.message}`);
    }
  }
}
