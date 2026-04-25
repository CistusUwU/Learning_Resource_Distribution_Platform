import {
  Body,
  Controller,
  Delete,
  Get,
  Logger,
  MessageEvent,
  Param,
  ParseIntPipe,
  Post,
  Query,
  Sse,
  UseGuards,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RolesGuard, UserRole } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { StudioService } from './studio.service';
import { ChatDto, FlashcardsDto, MindmapQueryDto, QuizDto } from './dto/studio.dto';

@Controller('studio')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.STUDENT)
export class StudioController {
  private readonly logger = new Logger(StudioController.name);

  constructor(private readonly studioService: StudioService) {}

  @Post('prefetch')
  prefetch(@CurrentUser() user: { id: number }, @Body() body: FlashcardsDto) {
    void this.studioService.prefetchInBackground(user.id, body.bookId).catch((err: Error) => {
      this.logger.warn(`Prefetch failed: ${err?.message ?? err}`);
    });
    return { status: 'processing' as const };
  }

  @Get('cache-status')
  getCacheStatus(@CurrentUser() user: { id: number }, @Query() query: MindmapQueryDto) {
    return this.studioService.getStudioCacheStatus(user.id, query.bookId);
  }

  /** Mindmap: { source, html? } từ Gradio hoặc { source, root, nodes } từ PDF/DB/mock */
  @Get('mindmap')
  getMindmap(@CurrentUser() user: { id: number }, @Query() query: MindmapQueryDto) {
    return this.studioService.getMindMap(user.id, query.bookId);
  }

  @Post('flashcards')
  createFlashcards(@CurrentUser() user: { id: number }, @Body() body: FlashcardsDto) {
    return this.studioService.createFlashcards(user.id, body.bookId);
  }

  @Delete('cache/:bookId')
  clearCache(@CurrentUser() user: { id: number }, @Param('bookId', ParseIntPipe) bookId: number) {
    return this.studioService.clearBookCache(user.id, bookId);
  }

  @Sse('flashcards/stream')
  streamFlashcards(
    @CurrentUser() user: { id: number },
    @Query('bookId', ParseIntPipe) bookId: number,
    @Query('token') _token?: string,
  ): Observable<MessageEvent> {
    // token query được JwtStrategy đọc để hỗ trợ EventSource (không set được Authorization header).
    return this.studioService.streamFlashcards(user.id, bookId);
  }

  @Post('quiz')
  createQuiz(@CurrentUser() user: { id: number }, @Body() body: QuizDto) {
    return this.studioService.createQuiz(user.id, body.bookId, body.count, body.type);
  }

  @Post('chat')
  chat(@CurrentUser() user: { id: number }, @Body() body: ChatDto) {
    return this.studioService.chat(user.id, body.bookId, body.message, body.history || []);
  }
}

@Controller('studio')
export class StudioPublicController {
  constructor(private readonly studioService: StudioService) {}

  @Public()
  @Get('ai-status')
  getAiStatus() {
    return this.studioService.getAiStatus();
  }
}
