import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { isStudioMockFallbackAllowed } from './studio-env';

export interface FlashcardItem {
  id: string;
  front: string;
  back: string;
}

export interface QuizItem {
  id: string;
  question: string;
  type: 'multiple_choice' | 'essay';
  options?: string[];
  answer: string;
  explanation?: string;
}

@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly gradioApiUrl = process.env.GRADIO_API_URL;
  private static readonly REQUEST_TIMEOUT_MS = 120_000;
  private static readonly GO_NEXT_TIMEOUT_MS = 30_000;
  private static readonly MAX_FLASHCARDS = 15;

  async generateFlashcards(bookId: number, fileUrl: string, count = 10): Promise<{ cards: FlashcardItem[] }> {
    const fallback = this.mockFlashcards(`Giáo trình #${bookId}`).slice(0, Math.max(1, count));
    if (!this.gradioApiUrl) {
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          'Chưa cấu hình GRADIO_API_URL. Studio cần dịch vụ Gradio để tạo flashcard từ PDF thật.',
        );
      }
      return { cards: fallback };
    }

    try {
      const cards = await this.collectFlashcards(fileUrl, count);
      if (cards.length > 0) {
        return { cards };
      }
      this.logger.warn(`Flashcard HTML parse failed for book ${bookId}, fallback mock.`);
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          `Không đọc được flashcard từ Gradio (giáo trình #${bookId}). Kiểm tra định dạng HTML / API handle_create_flashcards, go_next.`,
        );
      }
      return { cards: fallback };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.warn(`Gradio flashcards failed for book ${bookId}, fallback mock: ${(error as Error).message}`);
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          `Gradio flashcard lỗi (giáo trình #${bookId}): ${(error as Error).message}`,
        );
      }
      return { cards: fallback };
    }
  }

  async generateFlashcardsStream(
    bookId: number,
    fileUrl: string,
    count = 10,
    onCard?: (card: FlashcardItem, current: number, total: number) => void,
  ): Promise<{ cards: FlashcardItem[] }> {
    const fallback = this.mockFlashcards(`Giáo trình #${bookId}`).slice(0, Math.max(1, count));
    if (!this.gradioApiUrl) {
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          'Chưa cấu hình GRADIO_API_URL. Studio cần dịch vụ Gradio để tạo flashcard từ PDF thật.',
        );
      }
      fallback.forEach((card, idx) => onCard?.(card, idx + 1, fallback.length));
      return { cards: fallback };
    }
    try {
      const cards = await this.collectFlashcards(fileUrl, count, onCard);
      if (cards.length > 0) return { cards };
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          `Không đọc được flashcard từ Gradio (giáo trình #${bookId}). Kiểm tra API và HTML trả về.`,
        );
      }
      fallback.forEach((card, idx) => onCard?.(card, idx + 1, fallback.length));
      return { cards: fallback };
    } catch (err) {
      if (err instanceof ServiceUnavailableException) throw err;
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          `Gradio flashcard lỗi (giáo trình #${bookId}): ${(err as Error).message}`,
        );
      }
      fallback.forEach((card, idx) => onCard?.(card, idx + 1, fallback.length));
      return { cards: fallback };
    }
  }

  private async collectFlashcards(
    fileUrl: string,
    count: number,
    onCard?: (card: FlashcardItem, current: number, total: number) => void,
  ): Promise<FlashcardItem[]> {
    const data = await this.callGradioApi('handle_create_flashcards', fileUrl);
    const status = typeof data?.[0] === 'string' ? data[0] : '';
    const firstHtml = typeof data?.[1] === 'string' ? data[1] : '';
    const totalFromStatus = this.parseFlashcardCountFromStatus(status);
    const expectedCount = Math.min(
      Math.max(1, Math.min(totalFromStatus || 1, count)),
      AiService.MAX_FLASHCARDS,
    );

    const cards: FlashcardItem[] = [];
    const firstCard = this.parseFlashcardHtml(firstHtml);
    if (firstCard) {
      const card = { id: 'fc-1', front: firstCard.front, back: firstCard.back };
      cards.push(card);
      onCard?.(card, 1, expectedCount);
    }

    for (let i = cards.length; i < expectedCount; i += 1) {
      const nextData = await this.callGradioApi('go_next', undefined, [], AiService.GO_NEXT_TIMEOUT_MS);
      const nextHtml = typeof nextData?.[0] === 'string' ? nextData[0] : '';
      const nextCard = this.parseFlashcardHtml(nextHtml);
      if (!nextCard) break;
      const card = {
        id: `fc-${cards.length + 1}`,
        front: nextCard.front,
        back: nextCard.back,
      };
      cards.push(card);
      onCard?.(card, cards.length, expectedCount);
    }
    return cards;
  }

  async generateQuiz(
    bookId: number,
    fileUrl: string,
    count: number,
    type: 'multiple_choice' | 'essay',
  ): Promise<{ questions: QuizItem[] }> {
    const fallback = this.mockQuiz(`Giáo trình #${bookId}`, count, type);
    if (!this.gradioApiUrl) {
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          'Chưa cấu hình GRADIO_API_URL. Studio cần Gradio để tạo đề từ PDF thật.',
        );
      }
      return { questions: fallback };
    }

    try {
      const data = await this.callGradioApi('handle_create_quiz', fileUrl);
      const updates = Array.isArray(data) ? data.slice(1, 11) : [];
      const parsedQuestions = updates
        .map((item, idx) => {
          if (!item || typeof item !== 'object') return null;
          const rawLabel = typeof (item as { label?: unknown }).label === 'string' ? (item as { label: string }).label : '';
          const question = rawLabel.replace(/^Câu \d+:\s*/i, '').trim();
          const choices = Array.isArray((item as { choices?: unknown[] }).choices)
            ? (item as { choices: unknown[] }).choices.filter((choice): choice is string => typeof choice === 'string')
            : [];
          if (!question) return null;
          return {
            id: `q-${idx + 1}`,
            question,
            type,
            options: type === 'multiple_choice' ? choices : undefined,
            answer: '',
          } as QuizItem;
        })
        .filter((item) => Boolean(item))
        .slice(0, Math.max(1, count));

      if (parsedQuestions.length > 0) {
        return { questions: parsedQuestions };
      }
      this.logger.warn(`Quiz parse failed for book ${bookId}, fallback mock.`);
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          `Không parse được câu hỏi từ Gradio (giáo trình #${bookId}). Kiểm tra handle_create_quiz và định dạng label/choices.`,
        );
      }
      return { questions: fallback };
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.warn(`Gradio quiz failed for book ${bookId}, fallback mock: ${(error as Error).message}`);
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          `Gradio quiz lỗi (giáo trình #${bookId}): ${(error as Error).message}`,
        );
      }
      return { questions: fallback };
    }
  }

  async generateMindmap(
    bookId: number,
    fileUrl: string,
  ): Promise<{ source: 'gradio'; html: string } | null> {
    if (!this.gradioApiUrl) {
      if (!isStudioMockFallbackAllowed()) {
        this.logger.warn(`Mindmap Gradio skipped: no GRADIO_API_URL (book ${bookId}).`);
      }
      return null;
    }
    try {
      const data = await this.callGradioApi('handle_create_mindmap', fileUrl);
      const filepath = typeof data?.[1] === 'string' ? data[1] : '';
      if (!filepath) return null;
      const htmlUrl = `${this.gradioApiUrl}/file=${encodeURIComponent(filepath)}`;
      const response = await this.fetchWithTimeout(htmlUrl);
      if (!response.ok) {
        this.logger.warn(`Mindmap HTML fetch failed for book ${bookId}: ${response.status}`);
        return null;
      }
      const htmlContent = await response.text();
      if (!htmlContent.trim()) return null;
      return { source: 'gradio', html: htmlContent };
    } catch (error) {
      this.logger.warn(`Gradio mindmap failed for book ${bookId}, fallback local: ${(error as Error).message}`);
      return null;
    }
  }

  async checkHealth(): Promise<boolean> {
    if (!this.gradioApiUrl) return false;
    try {
      // Gradio thường trả 200 ở root URL.
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10_000);
      try {
        const response = await fetch(this.gradioApiUrl, { signal: controller.signal });
        return response.ok;
      } finally {
        clearTimeout(timeout);
      }
    } catch {
      return false;
    }
  }

  async chat(content: string, message: string, history: Array<{ role: string; content: string }>): Promise<string> {
    const fallback = `Đây là câu trả lời mẫu cho: ${message}`;
    if (!this.gradioApiUrl) {
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(
          'Chưa cấu hình GRADIO_API_URL. Chat Studio cần endpoint /chat trên cùng host Gradio.',
        );
      }
      return fallback;
    }

    try {
      const response = await fetch(`${this.gradioApiUrl}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content, message, history }),
      });
      if (!response.ok) {
        if (!isStudioMockFallbackAllowed()) {
          throw new ServiceUnavailableException(`Chat Gradio HTTP ${response.status}`);
        }
        return fallback;
      }
      const data = await response.json();
      const reply = typeof data?.reply === 'string' ? data.reply : null;
      if (reply) return reply;
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException('Chat Gradio trả về không hợp lệ (thiếu reply).');
      }
      return fallback;
    } catch (error) {
      if (error instanceof ServiceUnavailableException) throw error;
      this.logger.warn(`Kaggle chat failed, use mock: ${(error as Error).message}`);
      if (!isStudioMockFallbackAllowed()) {
        throw new ServiceUnavailableException(`Chat Gradio lỗi: ${(error as Error).message}`);
      }
      return fallback;
    }
  }

  private async uploadPdfToGradio(fileUrl: string) {
    // Gradio file component (type=filepath) thường nhận object theo model `gradio.FileData`.
    // config/api_info của file component cũng cho thấy field quan trọng gồm: path (+ meta nội bộ).
    let size: number | undefined;
    let mimeType: string | undefined;
    try {
      const headRes = await fetch(fileUrl, { method: 'HEAD' });
      const contentLength = headRes.headers.get('content-length');
      if (contentLength) {
        const n = Number(contentLength);
        if (Number.isFinite(n) && n >= 0) size = n;
      }
      const contentType = headRes.headers.get('content-type');
      if (contentType && typeof contentType === 'string') {
        mimeType = contentType.split(';')[0].trim();
      }
    } catch {
      // size is optional
    }

    const origName = (() => {
      try {
        const u = new URL(fileUrl);
        const last = u.pathname.split('/').filter(Boolean).pop();
        if (last) return last;
      } catch {
        // ignore
      }
      return 'document.pdf';
    })();

    return {
      path: fileUrl,
      url: fileUrl,
      size,
      orig_name: origName,
      mime_type: mimeType || 'application/pdf',
      is_stream: false,
      meta: { _type: 'gradio.FileData' },
    };
  }

  private async callGradioApi(
    apiName: string,
    fileUrl?: string,
    dataOverride?: unknown[],
    timeoutMs?: number,
  ): Promise<unknown[]> {
    if (!this.gradioApiUrl) {
      throw new Error('GRADIO_API_URL is not configured.');
    }

    if (!fileUrl && dataOverride === undefined) {
      throw new Error('No input data for Gradio call.');
    }

    const dataPayload = dataOverride ?? [await this.uploadPdfToGradio(fileUrl as string)];
    console.log(`[Gradio] Calling ${apiName} for ${fileUrl || 'override-data'}`);

    const callBases = [`${this.gradioApiUrl}/call`, `${this.gradioApiUrl}/gradio_api/call`];
    let text = '';
    let lastError: Error | null = null;

    for (const callBase of callBases) {
      try {
        const initResponse = await this.fetchWithTimeout(
          `${callBase}/${apiName}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ data: dataPayload }),
          },
          15_000,
        );
        if (!initResponse.ok) throw new Error(`Gradio init failed: ${initResponse.status}`);

        const initData: unknown = await initResponse.json();
        const eventId =
          typeof initData === 'object' && initData !== null && 'event_id' in initData
            ? (initData as { event_id?: unknown }).event_id
            : undefined;
        if (typeof eventId !== 'string' || !eventId) {
          throw new Error('No event_id returned');
        }
        console.log(`[Gradio] event_id: ${eventId}`);

        const sseResponse = await this.fetchWithTimeout(
          `${callBase}/${apiName}/${eventId}`,
          { headers: { Accept: 'text/event-stream' } },
          timeoutMs ?? 180_000,
        );
        if (!sseResponse.ok) throw new Error(`Gradio SSE failed: ${sseResponse.status}`);

        text = await sseResponse.text();
        console.log(`[Gradio] endpoint success: ${callBase}/${apiName}`);
        break;
      } catch (err) {
        lastError = err as Error;
        continue;
      }
    }

    if (!text) {
      throw new Error(lastError?.message || 'Gradio call failed for all call paths');
    }

    console.log(`[Gradio] SSE response length: ${text.length}`);
    console.log(`[Gradio] First 500 chars: ${text.substring(0, 500)}`);

    const lines = text.split('\n');
    let isComplete = false;
    for (let i = 0; i < lines.length; i += 1) {
      const line = lines[i].trim();
      if (line === 'event: complete') {
        isComplete = true;
        continue;
      }
      if (isComplete && line.startsWith('data: ')) {
        const jsonStr = line.slice(6);
        try {
          const parsed = JSON.parse(jsonStr);
          return Array.isArray(parsed) ? parsed : [parsed];
        } catch {
          throw new Error(`Cannot parse Gradio response: ${jsonStr}`);
        }
      }
    }

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith('data: [')) continue;
      try {
        return JSON.parse(line.slice(6));
      } catch {
        // continue scanning
      }
    }

    throw new Error('No complete event found in SSE response');
  }

  private async fetchWithTimeout(url: string, init?: RequestInit, timeoutMs?: number): Promise<Response> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs ?? AiService.REQUEST_TIMEOUT_MS);
    try {
      return await fetch(url, {
        ...init,
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }
  }

  private parseFlashcardHtml(html: string): { front: string; back: string } | null {
    if (!html) return null;
    const decode = (input: string) =>
      input
        .replace(/&nbsp;/g, ' ')
        .replace(/&amp;/g, '&')
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&#39;/g, "'")
        .trim();

    const stripTags = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    const questionMatch =
      html.match(/class=["']question-style["'][^>]*>([^<]+)</i) ||
      html.match(/class=["']question-style["'][^>]*>([\s\S]*?)<\/[^>]*>/i);
    const answerMatch =
      html.match(/class=["']answer-style["'][^>]*>([^<]+)</i) ||
      html.match(/class=["']answer-style["'][^>]*>([\s\S]*?)<\/[^>]*>/i);
    if (!questionMatch || !answerMatch) return null;

    const front = decode(stripTags(questionMatch[1] || ''));
    const back = decode(stripTags(answerMatch[1] || ''));
    if (!front || !back) return null;
    return { front, back };
  }

  private parseFlashcardCountFromStatus(status: string): number {
    if (!status) return 0;
    const match = status.match(/(\d+)\s*thẻ/i);
    if (!match) return 0;
    const count = Number(match[1]);
    if (!Number.isFinite(count) || count <= 0) return 0;
    return Math.floor(count);
  }

  private mockFlashcards(content: string): FlashcardItem[] {
    const topic = content || 'Giáo trình';
    return [
      { id: 'fc-1', front: `${topic} tập trung vào nội dung gì?`, back: `${topic} trình bày các khái niệm nền tảng và ví dụ thực hành.` },
      { id: 'fc-2', front: 'Khái niệm quan trọng nhất của chương mở đầu là gì?', back: 'Khái niệm cốt lõi là nắm nguyên lý trước khi áp dụng bài tập.' },
      { id: 'fc-3', front: 'Khi áp dụng thực tế cần lưu ý điều gì?', back: 'Cần đối chiếu điều kiện bài toán, dữ liệu đầu vào và ràng buộc nghiệp vụ.' },
      { id: 'fc-4', front: 'Dấu hiệu cho thấy đã hiểu bài?', back: 'Có thể tự giải thích lại và làm đúng bài tập tình huống tương tự.' },
      { id: 'fc-5', front: 'Cách ôn tập hiệu quả từ tài liệu?', back: 'Tóm tắt theo mục lớn, lập câu hỏi ngắn, và luyện ví dụ ngay sau khi đọc.' },
    ];
  }

  private mockQuiz(content: string, count: number, type: 'multiple_choice' | 'essay'): QuizItem[] {
    const topic = content || 'nội dung giáo trình';
    return Array.from({ length: count }, (_, idx) => {
      const index = idx + 1;
      if (type === 'essay') {
        return {
          id: `q-${index}`,
          question: `Câu ${index}: Phân tích ý nghĩa của chủ đề ${topic} trong bối cảnh học tập.`,
          type: 'essay',
          answer: `Gợi ý: Trình bày khái niệm, ví dụ minh họa và ứng dụng thực tế của ${topic}.`,
          explanation: 'Nên cấu trúc theo mở bài, thân bài, kết luận.',
        };
      }
      return {
        id: `q-${index}`,
        question: `Câu ${index}: Nội dung nào mô tả đúng nhất về ${topic}?`,
        type: 'multiple_choice',
        options: [
          'A) Chỉ gồm lý thuyết, không có ứng dụng',
          'B) Là tập hợp kiến thức và ví dụ áp dụng',
          'C) Chỉ dùng cho bài tập nâng cao',
          'D) Không liên quan đến thực hành',
        ],
        answer: 'B',
        explanation: 'Đáp án B phản ánh đúng bản chất: có kiến thức nền và ứng dụng.',
      };
    });
  }
}
