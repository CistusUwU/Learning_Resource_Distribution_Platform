import { Controller, Delete, Get, Post, Patch, Body, Param, Query, UseGuards } from '@nestjs/common';
import { AdminService } from './admin.service';
import { MigratePdfsService } from '../cloudinary/migrate-pdfs.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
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

@Controller('admin')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly migratePdfsService: MigratePdfsService,
  ) {}

  // Approvals
  @Get('approvals')
  async getApprovals(@CurrentUser() user: any) {
    return this.adminService.getApprovals(user.id);
  }

  @Post('approvals/:id/approve')
  async approveBook(@CurrentUser() user: any, @Param('id') id: string) {
    await this.adminService.approveBook(user.id, parseInt(id));
    return { success: true };
  }

  @Post('approvals/:id/reject')
  async rejectBook(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: RejectBookDto,
  ) {
    await this.adminService.rejectBook(user.id, parseInt(id), dto);
    return { success: true };
  }

  @Post('approvals/:id/request-changes')
  async requestChanges(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: RequestChangesDto,
  ) {
    await this.adminService.requestChanges(user.id, parseInt(id), dto);
    return { success: true };
  }

  @Post('approvals/:id/approve-with-conditions')
  async approveWithConditions(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: ApproveWithConditionsDto,
  ) {
    await this.adminService.approveWithConditions(user.id, parseInt(id), dto);
    return { success: true };
  }

  @Post('approvals/batch-approve')
  async batchApprove(@CurrentUser() user: any, @Body() dto: BatchApproveDto) {
    await this.adminService.batchApprove(user.id, dto);
    return { success: true };
  }

  // Tags and Categories
  @Get('tags')
  async getTagsAndCategories(@CurrentUser() user: any) {
    return this.adminService.getTags(user.id);
  }

  @Post('tags')
  async createTag(@CurrentUser() user: any, @Body() dto: CreateTagDto) {
    return this.adminService.createTag(user.id, dto);
  }

  @Patch('tags/:id')
  async updateTag(
    @CurrentUser() user: any,
    @Param('id') id: string,
    @Body() dto: UpdateTagDto,
  ) {
    return this.adminService.updateTag(user.id, parseInt(id), dto);
  }

  @Post('tags/merge')
  async mergeTags(@CurrentUser() user: any, @Body() dto: MergeTagsDto) {
    await this.adminService.mergeTags(user.id, dto);
    return { success: true };
  }

  @Post('tags/:id/deprecate')
  async deprecateTag(@CurrentUser() user: any, @Param('id') id: string) {
    await this.adminService.deprecateTag(user.id, parseInt(id));
    return { success: true };
  }

  // Staff Management
  @Get('staff')
  async getStaff(@CurrentUser() user: any) {
    return this.adminService.getStaff(user.id);
  }

  @Post('staff/:id/promote')
  async promoteStaff(@CurrentUser() user: any, @Param('id') id: string) {
    await this.adminService.promoteStaff(user.id, parseInt(id));
    return { success: true };
  }

  @Post('staff/:id/revoke')
  async revokeStaff(@CurrentUser() user: any, @Param('id') id: string) {
    await this.adminService.revokeStaff(user.id, parseInt(id));
    return { success: true };
  }

  @Post('staff/:id/suspend')
  async suspendStaff(@CurrentUser() user: any, @Param('id') id: string) {
    await this.adminService.suspendStaff(user.id, parseInt(id));
    return { success: true };
  }

  @Post('staff/:id/transfer-ownership')
  async transferOwnership(@CurrentUser() user: any, @Body() dto: TransferOwnershipDto) {
    await this.adminService.transferOwnership(user.id, dto);
    return { success: true };
  }

  // Audit Logs
  @Get('audit-logs')
  async getAuditLogs(
    @CurrentUser() user: any,
    @Query('staff') staff?: string,
    @Query('action') action?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    return this.adminService.getAuditLogs(user.id, staff, action, from, to);
  }

  @Get('audit-logs/:id')
  async getAuditLogDetail(@CurrentUser() user: any, @Param('id') id: string) {
    return this.adminService.getAuditLogDetail(user.id, parseInt(id));
  }

  @Get('audit-logs/export')
  async exportAuditLogs(@CurrentUser() user: any, @Query('format') format: string) {
    return this.adminService.exportAuditLogs(user.id, format);
  }

  /** Xóa toàn bộ cache Studio (flashcard, quiz, mindmap) trên mọi giáo trình. */
  @Delete('studio-cache')
  async clearStudioCache(@CurrentUser() user: any) {
    return this.adminService.clearAllStudioCache(user.id);
  }

  /** Đẩy PDF local (/uploads/...) lên Cloudinary và cập nhật file_url (chỉ admin). */
  @Post('migrate-pdfs')
  async migratePdfs() {
    return this.migratePdfsService.migratePdfs();
  }
}

