import { Controller, Get, Put, Body, UseGuards } from '@nestjs/common';
import { UserLibraryService } from './user-library.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('user-library')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class UserLibraryController {
  constructor(private readonly userLibraryService: UserLibraryService) {}

  @Get()
  getUserBooks(@CurrentUser() user: any) {
    return this.userLibraryService.getUserBooks(user.id);
  }

  @Put('progress')
  updateProgress(
    @CurrentUser() user: any,
    @Body() body: { bookId: number; page: number },
  ) {
    return this.userLibraryService.updateReadingProgress(
      user.id,
      body.bookId,
      body.page,
    );
  }
}
