import {
  BadRequestException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { createReadStream, existsSync } from 'fs';
import { join } from 'path';

/**
 * PDF dưới prefix /api để tunnel / reverse proxy chỉ mở /api vẫn tải được
 * (Gradio gọi GET từ internet — không qua static /uploads nếu host chỉ proxy /api).
 */
@Controller('uploads')
export class PublicUploadsController {
  @Get('books/:filename')
  streamBookPdf(@Param('filename') filename: string, @Res() res: Response) {
    if (!filename || !/^[\w.-]+\.pdf$/i.test(filename)) {
      throw new BadRequestException('Tên file không hợp lệ.');
    }
    const booksDir = join(process.cwd(), 'uploads', 'books');
    const absPath = join(booksDir, filename);
    if (!absPath.startsWith(booksDir)) {
      throw new BadRequestException();
    }
    if (!existsSync(absPath)) {
      throw new NotFoundException('Không tìm thấy file.');
    }
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    createReadStream(absPath).pipe(res);
  }
}
