import { Controller, Get, UseGuards } from '@nestjs/common';
import { DashboardService } from './dashboard.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';

@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('stats')
  @UseGuards(JwtAuthGuard)
  async getStats(@CurrentUser() user: any) {
    return this.dashboardService.getStats(user.id);
  }

  @Get('progress')
  @UseGuards(JwtAuthGuard)
  async getProgress(@CurrentUser() user: any) {
    return this.dashboardService.getStudyProgress(user.id);
  }

  @Get('schedule')
  @UseGuards(JwtAuthGuard)
  async getSchedule(@CurrentUser() user: any) {
    return this.dashboardService.getTodaySchedule(user.id);
  }

  @Get('achievements')
  @UseGuards(JwtAuthGuard)
  async getAchievements(@CurrentUser() user: any) {
    return this.dashboardService.getAchievements(user.id);
  }
}
