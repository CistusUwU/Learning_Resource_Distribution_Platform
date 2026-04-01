import {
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
import { FileInterceptor } from '@nestjs/platform-express';
import { StaffService } from './staff.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CreateBookDto, SubmitBookDto, AdoptBookDto, UpdateBookDto } from './dto/create-book.dto';
import { pdfUploadOptions, coverImageUploadOptions } from './upload.config';

@Controller('staff')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STAFF)
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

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
    return {
      file_url: `/uploads/books/${file.filename}`,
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

