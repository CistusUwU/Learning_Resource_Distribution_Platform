import {
  BadRequestException,
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  UseGuards,
  UseInterceptors,
  UploadedFile,
} from '@nestjs/common';
import { readFileSync, statSync } from 'fs';
import { unlink } from 'fs/promises';
import { join } from 'path';
import { FileInterceptor } from '@nestjs/platform-express';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateBookDto, SubmitBookDto, AdoptBookDto, UpdateBookDto } from './dto/create-book.dto';
import { pdfUploadOptions, coverImageUploadOptions } from './upload.config';
import { CloudinaryService } from '../cloudinary/cloudinary.service';
import { PdfCompressService } from '../cloudinary/pdf-compress.service';
import { SupabaseStorageService } from '../storage/supabase-storage.service';

const NINE_MB = 9 * 1024 * 1024;

@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF)
export class StaffController {
  constructor(
    private readonly staffService: StaffService,
    private readonly cloudinaryService: CloudinaryService,
    private readonly supabaseStorage: SupabaseStorageService,
    private readonly pdfCompress: PdfCompressService,
  ) {}

  @Get('dashboard/widgets')
  async getDashboardWidgets(@CurrentUser() user: any) {
    return this.staffService.getDashboardWidgets(user.id);
  }

  @Get('courses')
  async getCourses(@CurrentUser() user: any, @Query('tab') tab?: string) {
    return this.staffService.getCourses(user.id, tab);
  }

  @Get('courses/:id')
  async getCourseDetail(@CurrentUser() user: any, @Param('id') id: string) {
    return this.staffService.getCourseDetail(user.id, parseInt(id));
  }

  @Get('books')
  async getMyBooks(@CurrentUser() user: any) {
    return this.staffService.getMyBooks(user.id);
  }

  @Post('books')
  async createBook(@CurrentUser() user: any, @Body() dto: CreateBookDto) {
    return this.staffService.createBook(user.id, dto);
  }

  @Patch('books/:id')
  async updateBook(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateBookDto,
  ) {
    return this.staffService.updateBook(user.id, parseInt(id), dto);
  }

  @Post('books/:id/submit')
  async submitBookForApproval(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: SubmitBookDto,
  ) {
    await this.staffService.submitBookForApproval(user.id, parseInt(id), dto);
    return { success: true };
  }

  @Post('books/:id/cancel-submission')
  async cancelSubmission(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    await this.staffService.cancelSubmission(user.id, parseInt(id));
    return { success: true };
  }

  @Post('books/:id/cancel-publication')
  async cancelPublication(
    @CurrentUser() user: any,
    @Param('id') id: string,
  ) {
    await this.staffService.cancelPublication(user.id, parseInt(id));
    return { success: true };
  }

  @Get('global-library')
  async getGlobalLibrary() {
    return this.staffService.getGlobalLibrary();
  }

  @Get('approved-books')
  async getApprovedBooks(@CurrentUser() user: any) {
    return this.staffService.getApprovedBooksForAdoption(user.id);
  }

  @Post('courses/:courseId/adopt')
  async adoptBookToCourse(
    @CurrentUser() user: any,
    @Param('courseId') courseId: string,
    @Body() dto: AdoptBookDto,
  ) {
    await this.staffService.adoptBookToCourse(user.id, parseInt(courseId), dto);
    return { success: true };
  }

  @Get('analytics')
  async getAnalytics(@CurrentUser() user: any) {
    return this.staffService.getAnalytics(user.id);
  }

  @Get('tags')
  async getActiveTags(@CurrentUser() user: any) {
    return this.staffService.getActiveTags(user.id);
  }

  @Get('lecturers')
  async getLecturers(@CurrentUser() user: any) {
    return this.staffService.getLecturers();
  }

  @Post('upload/pdf')
  @UseInterceptors(FileInterceptor('file', pdfUploadOptions))
  async uploadPdf(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new Error('No file uploaded');
    }
    const localPath = join(process.cwd(), 'uploads', 'books', file.filename);
    const localUrl = `/uploads/books/${file.filename}`;

    if (this.supabaseStorage.isConfigured()) {
      try {
        const st = statSync(localPath);
        const buffer =
          st.size > NINE_MB
            ? await this.pdfCompress.compressPdf(localPath)
            : Buffer.from(readFileSync(localPath));
        const publicUrl = await this.supabaseStorage.uploadPdfBuffer(buffer, file.originalname || file.filename);
        try {
          await unlink(localPath);
        } catch {
          /* ignore */
        }
        return {
          file_url: publicUrl,
          file_name: file.originalname,
          file_size: file.size,
        };
      } catch (e) {
        throw new BadRequestException(
          `Upload Supabase thất bại: ${(e as Error).message}. File vẫn lưu local tại ${localUrl}.`,
        );
      }
    }

    if (this.cloudinaryService.isConfigured()) {
      try {
        const secureUrl = await this.cloudinaryService.uploadPdf(localPath);
        try {
          await unlink(localPath);
        } catch {
          /* ignore */
        }
        return {
          file_url: secureUrl,
          file_name: file.originalname,
          file_size: file.size,
        };
      } catch (e) {
        throw new BadRequestException(
          `Upload Cloudinary thất bại: ${(e as Error).message}. File vẫn lưu local tại ${localUrl}.`,
        );
      }
    }

    return {
      file_url: localUrl,
      file_name: file.originalname,
      file_size: file.size,
    };
  }

  @Post('upload/cover')
  @UseInterceptors(FileInterceptor('file', coverImageUploadOptions))
  async uploadCover(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new Error('No file uploaded');
    }
    return {
      cover_image: `/uploads/covers/${file.filename}`,
      file_name: file.originalname,
      file_size: file.size,
    };
  }
}

