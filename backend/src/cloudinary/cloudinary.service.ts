import { Injectable, Logger } from '@nestjs/common';
import { v2 as cloudinary, UploadApiResponse } from 'cloudinary';
import { basename } from 'path';
import { statSync } from 'fs';
import { PdfCompressService } from './pdf-compress.service';

const RAW_UPLOAD_OPTS = {
  resource_type: 'raw' as const,
  folder: 'books/pdf',
  use_filename: true,
  unique_filename: true,
};

const NINE_MB = 9 * 1024 * 1024;

@Injectable()
export class CloudinaryService {
  private readonly logger = new Logger(CloudinaryService.name);
  private readonly configured: boolean;

  constructor(private readonly pdfCompress: PdfCompressService) {
    const cloud_name = process.env.CLOUDINARY_CLOUD_NAME?.trim();
    const api_key = process.env.CLOUDINARY_API_KEY?.trim();
    const api_secret = process.env.CLOUDINARY_API_SECRET?.trim();

    if (cloud_name && api_key && api_secret) {
      cloudinary.config({ cloud_name, api_key, api_secret });
      this.configured = true;
    } else {
      this.configured = false;
      this.logger.warn(
        'Cloudinary chưa cấu hình đủ (CLOUDINARY_CLOUD_NAME / CLOUDINARY_API_KEY / CLOUDINARY_API_SECRET). Upload lên cloud bị tắt; server vẫn chạy.',
      );
    }
  }

  isConfigured(): boolean {
    return this.configured;
  }

  async uploadPdf(filePath: string): Promise<string> {
    if (!this.configured) {
      throw new Error('Cloudinary chưa cấu hình');
    }

    const originalBytes = statSync(filePath).size;
    const name = basename(filePath);

    if (originalBytes <= NINE_MB) {
      return new Promise((resolve, reject) => {
        cloudinary.uploader.upload(filePath, RAW_UPLOAD_OPTS, (err, result: UploadApiResponse | undefined) => {
          if (err) {
            reject(err);
            return;
          }
          if (!result?.secure_url) {
            reject(new Error('Cloudinary không trả secure_url'));
            return;
          }
          resolve(result.secure_url);
        });
      });
    }

    const buffer = await this.pdfCompress.compressPdf(filePath);
    const compressedBytes = buffer.length;
    this.logger.log(
      `Compressed ${(originalBytes / 1024 / 1024).toFixed(2)}MB → ${(compressedBytes / 1024 / 1024).toFixed(2)}MB`,
    );
    return this.uploadPdfFromBuffer(buffer, name);
  }

  async uploadPdfFromBuffer(buffer: Buffer, filename: string): Promise<string> {
    if (!this.configured) {
      throw new Error('Cloudinary chưa cấu hình');
    }
    const safeName = basename(filename).replace(/[^\w.\-]/g, '_') || 'document.pdf';
    return new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          ...RAW_UPLOAD_OPTS,
          filename_override: safeName,
        },
        (err, result: UploadApiResponse | undefined) => {
          if (err) {
            reject(err);
            return;
          }
          if (!result?.secure_url) {
            reject(new Error('Cloudinary không trả secure_url'));
            return;
          }
          resolve(result.secure_url);
        },
      );
      stream.end(buffer);
    });
  }

  async deleteFile(publicId: string): Promise<void> {
    if (!this.configured) {
      this.logger.warn(`deleteFile(${publicId}) bỏ qua — Cloudinary chưa cấu hình`);
      return;
    }
    await new Promise<void>((resolve, reject) => {
      cloudinary.uploader.destroy(publicId, { resource_type: 'raw' }, (err) => {
        if (err) reject(err);
        else resolve();
      });
    });
  }
}
