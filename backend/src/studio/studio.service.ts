import {
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { normalizeSupabaseStoragePublicUrl } from '../common/normalize-supabase-public-url';
import { isStudioMockFallbackAllowed } from './studio-env';
import { readFile, stat } from 'fs/promises';
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { PrismaService } from '../prisma/prisma.service';
import { AiService } from './ai.service';
import { MindMapData, PdfOutlineService } from './pdf-outline.service';
import { Subject } from 'rxjs';

type StudioCacheType = 'flashcard' | 'quiz' | 'mindmap';
type StreamEventPayload =
  | { type: 'status'; message: string; total?: number; current?: number }
  | { type: 'card'; data: { id: string; front: string; back: string }; current: number; total?: number }
  | { type: 'done'; total: number }
  | { type: 'error'; message: string };

@Injectable()
export class StudioService {
  private readonly logger = new Logger(StudioService.name);
  private static readonly MAX_PDF_SIZE = 50 * 1024 * 1024;
  private static readonly CACHE_TTL_MS = 24 * 60 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly aiService: AiService,
    private readonly pdfOutlineService: PdfOutlineService,
    private readonly config: ConfigService,
  ) {}

  async getMindMap(studentUserId: number, bookId: number): Promise<MindMapData> {
    const cached = await this.getValidCache<MindMapData>(bookId, 'mindmap');
    if (cached) return cached;

    const computed = await this.computeMindMap(studentUserId, bookId);
    await this.setCache(bookId, 'mindmap', computed);
    return computed;
  }

  async createFlashcards(studentUserId: number, bookId: number) {
    const cached = await this.getValidCache<{ cards: Array<{ id: string; front: string; back: string }> }>(bookId, 'flashcard');
    if (cached?.cards?.length) {
      if (!this.isCachedFlashcardMock(cached.cards, bookId)) {
        return cached;
      }
      await this.prisma.studioCache.deleteMany({ where: { bookId, type: 'flashcard' } });
      this.logger.warn(`Đã xóa cache flashcard mock cho sách ${bookId}, gọi lại Gradio.`);
    }

    const book = await this.getAccessibleBook(studentUserId, bookId);
    const pdfFileUrl = await this.getBookPdfFileOrThrow(book);
    const { cards, source } = await this.aiService.generateFlashcards(book.book_id, pdfFileUrl, 10);
    if (source === 'gradio') {
      await this.setCache(bookId, 'flashcard', { cards });
    } else {
      this.logger.warn(
        `Flashcard mock cho sách ${bookId} — không lưu cache. Kiểm tra GRADIO_API_URL, BACKEND_PUBLIC_URL (PDF phải tải được từ internet), log backend.`,
      );
    }
    return { cards };
  }

  async createQuiz(studentUserId: number, bookId: number, count: number, type: 'multiple_choice' | 'essay') {
    const cached = await this.getValidCache<{ questions: any[] }>(bookId, 'quiz');
    if (cached?.questions?.length) {
      if (type !== 'multiple_choice' || !this.isCachedQuizMcMock(cached.questions, bookId)) {
        return cached;
      }
      await this.prisma.studioCache.deleteMany({ where: { bookId, type: 'quiz' } });
      this.logger.warn(`Đã xóa cache quiz mock cho sách ${bookId}, gọi lại Gradio.`);
    }

    const book = await this.getAccessibleBook(studentUserId, bookId);
    const pdfFileUrl = await this.getBookPdfFileOrThrow(book);
    const { questions, source } = await this.aiService.generateQuiz(book.book_id, pdfFileUrl, count, type);
    if (source === 'gradio') {
      await this.setCache(bookId, 'quiz', { questions });
    } else {
      this.logger.warn(`Quiz mock cho sách ${bookId} — không lưu cache.`);
    }
    return { questions };
  }

  streamFlashcards(studentUserId: number, bookId: number): Subject<{ data: StreamEventPayload }> {
    const stream = new Subject<{ data: StreamEventPayload }>();

    (async () => {
      try {
        const cached = await this.getValidCache<{ cards: Array<{ id: string; front: string; back: string }> }>(bookId, 'flashcard');
        if (cached?.cards?.length && !this.isCachedFlashcardMock(cached.cards, bookId)) {
          stream.next({
            data: {
              type: 'status',
              message: 'Tải từ cache...',
              total: cached.cards.length,
              current: cached.cards.length,
            },
          });
          for (let i = 0; i < cached.cards.length; i += 1) {
            stream.next({
              data: { type: 'card', data: cached.cards[i], current: i + 1, total: cached.cards.length },
            });
          }
          stream.next({ data: { type: 'done', total: cached.cards.length } });
          stream.complete();
          return;
        }

        const book = await this.getAccessibleBook(studentUserId, bookId);
        const pdfFileUrl = await this.getBookPdfFileOrThrow(book);

        stream.next({ data: { type: 'status', message: 'Đang tạo thẻ ghi nhớ...' } });
        stream.next({
          data: {
            type: 'status',
            message: 'Đang gọi AI (Gradio) — lần đầu có thể vài phút; thẻ sẽ hiện dần khi sẵn sàng.',
          },
        });
        const { cards: builtCards, source } = await this.aiService.generateFlashcardsStream(
          book.book_id,
          pdfFileUrl,
          10,
          (card, current, total) => {
            stream.next({
              data: {
                type: 'card',
                data: card,
                current,
                total,
              },
            });
          },
        );

        const result = { cards: builtCards };
        if (source === 'gradio') {
          await this.setCache(bookId, 'flashcard', result);
        } else {
          this.logger.warn(`Stream flashcard mock sách ${bookId} — không lưu cache.`);
        }
        stream.next({ data: { type: 'done', total: builtCards.length } });
        stream.complete();
      } catch (error) {
        stream.next({
          data: {
            type: 'error',
            message: error instanceof Error ? error.message : 'Không thể stream flashcards.',
          },
        });
        stream.complete();
      }
    })();

    return stream;
  }

  async clearBookCache(studentUserId: number, bookId: number) {
    await this.getAccessibleBook(studentUserId, bookId);
    await this.prisma.studioCache.deleteMany({
      where: { bookId },
    });
    return { deleted: true };
  }

  private async computeMindMap(studentUserId: number, bookId: number): Promise<MindMapData> {
    const book = await this.getAccessibleBook(studentUserId, bookId);
    const pdfFileUrl = await this.getBookPdfFileOrThrow(book);

    const mindFromAi = await this.aiService.generateMindmap(book.book_id, pdfFileUrl);
    if (mindFromAi.source === 'gradio' && mindFromAi.html?.trim()) {
      return mindFromAi;
    }

    const pdfMindMap = await this.tryParsePdfMindMap(book.book_id, book.title, book.file_url);
    if (pdfMindMap) return pdfMindMap;

    const chapterHints = await this.prisma.flashcard.findMany({
      where: { book_id: bookId, source_chapter: { not: null } },
      select: { source_chapter: true },
      distinct: ['source_chapter'],
      take: 12,
    });

    const chapterLabels = chapterHints
      .map((item) => item.source_chapter?.trim())
      .filter((text): text is string => Boolean(text));

    const rootId = `book-${book.book_id}`;
    if (chapterLabels.length > 0) {
      return {
        root: {
          id: rootId,
          label: book.title,
        },
        nodes: chapterLabels.map((label, idx) => ({
          id: `${rootId}-node-${idx + 1}`,
          label,
          parentId: rootId,
          level: 1,
        })),
        source: 'database',
      };
    }

    if (!isStudioMockFallbackAllowed()) {
      throw new ServiceUnavailableException(
        'Không tạo được sơ đồ tư duy từ Gradio hoặc PDF, và không có dữ liệu chương trong DB. Cấu hình GRADIO_API_URL + BACKEND_PUBLIC_URL (PDF phải tải được từ internet), hoặc đặt STUDIO_ALLOW_MOCK_FALLBACK=true chỉ khi cần.',
      );
    }

    if (
      mindFromAi.source === 'mock' &&
      mindFromAi.root &&
      mindFromAi.nodes?.length
    ) {
      return mindFromAi;
    }

    return {
      root: {
        id: rootId,
        label: book.title,
      },
      nodes: ['Giới thiệu', 'Nội dung chính', 'Tổng kết'].map((label, idx) => ({
        id: `${rootId}-node-${idx + 1}`,
        label,
        parentId: rootId,
        level: 1,
      })),
      source: 'mock',
    };
  }

  async chat(
    studentUserId: number,
    bookId: number,
    message: string,
    history: Array<{ role: string; content: string }>,
  ) {
    const book = await this.getAccessibleBook(studentUserId, bookId);
    const fileUrl = await this.getBookPdfFileOrThrow(book);
    const reply = await this.aiService.chat(fileUrl, message, history);
    return { reply };
  }

  async getAiStatus() {
    const connected = await this.aiService.checkHealth();
    const gradioUrl = process.env.GRADIO_API_URL?.trim() || null;
    return {
      connected,
      gradio_url: gradioUrl,
      message: gradioUrl
        ? connected
          ? 'Kết nối Gradio thành công.'
          : 'Không kết nối được tới Gradio.'
        : 'Chưa cấu hình GRADIO_API_URL.',
    };
  }

  /** Khớp flashcard mock trong seed — để không giữ cache mock 24h. */
  private isCachedFlashcardMock(cards: Array<{ front: string }>, bookId: number): boolean {
    const topic = `Giáo trình #${bookId}`;
    return cards[0]?.front === `${topic} tập trung vào nội dung gì?`;
  }

  /** Quiz trắc nghiệm mock seed. */
  private isCachedQuizMcMock(questions: Array<{ question: string }>, bookId: number): boolean {
    const topic = `Giáo trình #${bookId}`;
    const needle = `mô tả đúng nhất về ${topic}`;
    return questions.some((q) => typeof q.question === 'string' && q.question.includes(needle));
  }

  private async getValidCache<T>(bookId: number, type: StudioCacheType): Promise<T | null> {
    const cached = await this.prisma.studioCache.findUnique({
      where: { bookId_type: { bookId, type } },
    });
    if (!cached) return null;
    const ageMs = Date.now() - new Date(cached.updatedAt).getTime();
    if (ageMs > StudioService.CACHE_TTL_MS) return null;
    return cached.data as T;
  }

  private async setCache(bookId: number, type: StudioCacheType, data: unknown) {
    await this.prisma.studioCache.upsert({
      where: { bookId_type: { bookId, type } },
      create: { bookId, type, data: data as any },
      update: { data: data as any },
    });
  }

  private async getAccessibleBook(studentUserId: number, bookId: number) {
    const student = await this.prisma.student.findUnique({
      where: { user_id: studentUserId },
      select: { user_id: true },
    });
    if (!student) {
      throw new ForbiddenException('Chỉ sinh viên mới có quyền dùng Studio.');
    }

    const hasBook = await this.prisma.library.findFirst({
      where: {
        student_id: studentUserId,
        book_id: bookId,
      },
      select: { library_id: true },
    });
    if (!hasBook) {
      throw new ForbiddenException('Không có quyền truy cập giáo trình này.');
    }

    const book = await this.prisma.book.findUnique({
      where: { book_id: bookId },
      select: {
        book_id: true,
        title: true,
        description: true,
        file_url: true,
      },
    });
    if (!book) {
      throw new NotFoundException('Không tìm thấy giáo trình.');
    }

    return book;
  }

  private async getBookPdfFileOrThrow(book: { book_id: number; file_url?: string | null }) {
    const raw = (book.file_url || '').trim();
    const fileUrl = normalizeSupabaseStoragePublicUrl(
      raw,
      this.config.get<string>('SUPABASE_URL'),
    );
    if (!fileUrl) {
      throw new NotFoundException(`Không tìm thấy file PDF cho giáo trình #${book.book_id}.`);
    }

    if (/^https?:\/\//i.test(fileUrl)) return fileUrl;

    // DB hiện đang lưu dạng `/uploads/books/...` => cần đổi thành URL tuyệt đối
    // để Gradio server có thể tải PDF.
    const port = process.env.PORT || 3001;
    const backendBaseUrl = (
      process.env.BACKEND_PUBLIC_URL?.trim() ||
      (await this.tryReadNgrokPublicUrl()) ||
      `http://localhost:${port}`
    ).replace(/\/+$/, '');

    if (fileUrl.startsWith('/')) {
      // Gradio tải PDF qua GET công khai. Nhiều bản triển khai chỉ proxy /api → /uploads 404.
      const pathForGradio = fileUrl.startsWith('/uploads/') ? `/api${fileUrl}` : fileUrl;
      return `${backendBaseUrl}${pathForGradio}`;
    }

    return `${backendBaseUrl}/${fileUrl.replace(/^\/+/, '')}`;
  }

  private async tryReadNgrokPublicUrl(): Promise<string | null> {
    const tempNgrokPath = join(process.cwd(), 'temp_ngrok.json');
    // Ưu tiên đọc từ file temp nếu có.
    if (existsSync(tempNgrokPath)) {
    try {
      const raw = readFileSync(tempNgrokPath, 'utf-8');
      const data = JSON.parse(raw);
      const tunnel = data.tunnels?.find((t: any) => t.proto === 'https') ?? data.tunnels?.[0];
      const publicUrl: string | undefined = tunnel?.public_url;
      if (!publicUrl) return null;
      return publicUrl.replace(/\/$/, '');
    } catch {
      return null;
    }

    }

    // Fallback: query trực tiếp ngrok local API.
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1500);
      try {
        const res = await fetch('http://127.0.0.1:4040/api/tunnels', { signal: controller.signal });
        if (!res.ok) return null;
        const data = await res.json();
        const tunnel = data.tunnels?.find((t: any) => t.proto === 'https') ?? data.tunnels?.[0];
        const publicUrl: string | undefined = tunnel?.public_url;
        if (!publicUrl) return null;
        return publicUrl.replace(/\/$/, '');
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      return null;
    }
  }

  async prefetchInBackground(studentUserId: number, bookId: number): Promise<void> {
    try {
      await this.getAccessibleBook(studentUserId, bookId);
    } catch (e) {
      this.logger.warn(`Prefetch skip book ${bookId}: ${(e as Error).message}`);
      return;
    }

    const [fcCache, quizCache] = await Promise.all([
      this.prisma.studioCache.findUnique({
        where: { bookId_type: { bookId, type: 'flashcard' } },
      }),
      this.prisma.studioCache.findUnique({
        where: { bookId_type: { bookId, type: 'quiz' } },
      }),
    ]);

    const isStale = (row: { updatedAt: Date } | null) =>
      !row || Date.now() - new Date(row.updatedAt).getTime() > StudioService.CACHE_TTL_MS;

    const tasks: Promise<unknown>[] = [];
    if (isStale(fcCache)) {
      tasks.push(
        this.createFlashcards(studentUserId, bookId).catch((err) =>
          this.logger.warn(`Prefetch flashcard failed: ${(err as Error).message}`),
        ),
      );
    }
    if (isStale(quizCache)) {
      tasks.push(
        this.createQuiz(studentUserId, bookId, 10, 'multiple_choice').catch((err) =>
          this.logger.warn(`Prefetch quiz failed: ${(err as Error).message}`),
        ),
      );
    }

    if (tasks.length === 0) {
      this.logger.log(`Prefetch skipped for book ${bookId}: cache still fresh`);
      return;
    }

    this.logger.log(`Prefetch started for book ${bookId}: ${tasks.length} task(s)`);
    await Promise.all(tasks);
    this.logger.log(`Prefetch completed for book ${bookId}`);
  }

  async getStudioCacheStatus(
    studentUserId: number,
    bookId: number,
  ): Promise<{
    flashcard: { ready: boolean; cachedAt: string | null };
    quiz: { ready: boolean; cachedAt: string | null };
  }> {
    await this.getAccessibleBook(studentUserId, bookId);

    const [fcRow, quizRow] = await Promise.all([
      this.prisma.studioCache.findUnique({
        where: { bookId_type: { bookId, type: 'flashcard' } },
      }),
      this.prisma.studioCache.findUnique({
        where: { bookId_type: { bookId, type: 'quiz' } },
      }),
    ]);

    const fresh = (row: typeof fcRow) =>
      !!row && Date.now() - new Date(row.updatedAt).getTime() <= StudioService.CACHE_TTL_MS;

    return {
      flashcard: {
        ready: fresh(fcRow),
        cachedAt: fcRow ? new Date(fcRow.updatedAt).toISOString() : null,
      },
      quiz: {
        ready: fresh(quizRow),
        cachedAt: quizRow ? new Date(quizRow.updatedAt).toISOString() : null,
      },
    };
  }

  private async tryParsePdfMindMap(bookId: number, bookTitle: string, fileUrl?: string): Promise<MindMapData | null> {
    if (!fileUrl) return null;

    try {
      const pdfBuffer = await this.loadPdfBuffer(fileUrl);
      if (!pdfBuffer) return null;
      return await this.pdfOutlineService.parse(pdfBuffer, bookId, bookTitle);
    } catch (error) {
      this.logger.error(`PDF parse failed for book ${bookId}: ${(error as Error).message}`);
      return null;
    }
  }

  private async loadPdfBuffer(fileUrl: string): Promise<Buffer | null> {
    if (/^https?:\/\//i.test(fileUrl)) {
      const response = await fetch(fileUrl);
      if (!response.ok) {
        this.logger.warn(`Cannot download PDF from ${fileUrl}: ${response.status}`);
        return null;
      }
      const contentLength = Number(response.headers.get('content-length') || 0);
      if (contentLength > StudioService.MAX_PDF_SIZE) {
        this.logger.warn(`PDF too large from URL: ${fileUrl}`);
        return null;
      }
      const arr = await response.arrayBuffer();
      if (arr.byteLength > StudioService.MAX_PDF_SIZE) {
        this.logger.warn(`PDF body too large from URL: ${fileUrl}`);
        return null;
      }
      return Buffer.from(arr);
    }

    const normalizedPath = fileUrl.replace(/^\/+/, '');
    const localPath = join(process.cwd(), normalizedPath);
    let fileStat;
    try {
      fileStat = await stat(localPath);
    } catch (error: any) {
      if (error?.code === 'ENOENT') {
        this.logger.warn(`PDF file not found on disk: ${localPath}`);
        return null;
      }
      throw error;
    }
    if (fileStat.size > StudioService.MAX_PDF_SIZE) {
      this.logger.warn(`PDF too large on disk: ${localPath}`);
      return null;
    }
    return readFile(localPath);
  }
}
