import { Injectable, Logger } from '@nestjs/common';
import type { MindMapData } from './pdf-outline.service';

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
  private readonly gradioApiUrl = process.env.GRADIO_API_URL?.trim();
  /** Flashcard / quiz / mindmap: chờ queue + SSE (Gradio cold start có thể > 2 phút). */
  private static readonly GRADIO_CALL_TIMEOUT_MS = AiService.parseEnvTimeoutMs(
    process.env.GRADIO_CALL_TIMEOUT_MS,
    240_000,
  );
  private static readonly GRADIO_GO_NEXT_TIMEOUT_MS = AiService.parseEnvTimeoutMs(
    process.env.GRADIO_GO_NEXT_TIMEOUT_MS,
    90_000,
  );
  /**
   * Chat POST: chờ event_id (queue trên Space có thể lâu).
   * Mặc định 120s — đồng bộ gợi ý trong .env.example.
   */
  private static readonly GRADIO_CHAT_POST_TIMEOUT_MS = AiService.parseEnvTimeoutMs(
    process.env.GRADIO_CHAT_POST_TIMEOUT_MS,
    120_000,
  );
  /**
   * Chat SSE: chờ model stream xong.
   * Mặc định 300s — LLM trên Hugging Face / gradio.live thường > 60s; phải < HTTP_REQUEST_TIMEOUT_MS.
   */
  private static readonly GRADIO_CHAT_SSE_TIMEOUT_MS = AiService.parseEnvTimeoutMs(
    process.env.GRADIO_CHAT_SSE_TIMEOUT_MS,
    300_000,
  );
  /**
   * Tổng thời gian thử handle_chat + handle_chat_1.
   * Mặc định 660s — đủ ~2 lượt POST+SSE (Space có thể trả chậm / thử sai tên API); HTTP_REQUEST_TIMEOUT_MS nên ≥ giá trị này.
   */
  private static readonly GRADIO_CHAT_TOTAL_TIMEOUT_MS = AiService.parseEnvTimeoutMs(
    process.env.GRADIO_CHAT_TOTAL_TIMEOUT_MS,
    660_000,
  );

  private static parseEnvTimeoutMs(raw: string | undefined, fallbackMs: number): number {
    if (raw == null || String(raw).trim() === '') {
      return fallbackMs;
    }
    const n = parseInt(String(raw), 10);
    return Number.isFinite(n) && n >= 5_000 ? n : fallbackMs;
  }

  /** FileData cho Gradio — `file_url` là HTTPS public (Supabase Storage, Cloudinary, …). */
  private buildGradioFileDataFromPublicUrl(fileUrl: string): Record<string, unknown> {
    let origName = 'document.pdf';
    try {
      const last = new URL(fileUrl).pathname.split('/').filter(Boolean).pop();
      if (last && /\.pdf$/i.test(last)) origName = last;
    } catch {
      /* ignore */
    }
    return {
      path: fileUrl,
      url: fileUrl,
      orig_name: origName,
      mime_type: 'application/pdf',
      is_stream: false,
      meta: { _type: 'gradio.FileData' },
    };
  }

  /**
   * POST + SSE; thử /gradio_api/call rồi /call.
   * Truyền URL public — Gradio tự tải file.
   */
  async callGradioApi(apiName: string, fileUrl: string, sseDebugLabel?: 'mindmap'): Promise<unknown[]> {
    const filePayload = this.buildGradioFileDataFromPublicUrl(fileUrl);
    return this.callGradioApiWithData(apiName, { data: [filePayload] }, AiService.GRADIO_CALL_TIMEOUT_MS, sseDebugLabel);
  }

  /** Gọi API Gradio không kèm file (vd. go_next). */
  async callGradioApiNoFile(apiName: string): Promise<unknown[]> {
    return this.callGradioApiWithData(apiName, { data: [] }, AiService.GRADIO_GO_NEXT_TIMEOUT_MS);
  }

  private async callGradioApiWithData(
    apiName: string,
    requestBody: { data: unknown[] },
    timeoutMs: number,
    sseDebugLabel?: 'mindmap',
  ): Promise<unknown[]> {
    const base = this.getGradioBaseUrl();
    const prefixes = this.gradioCallPrefixes(base);
    const deadline = Date.now() + timeoutMs;
    let lastError: Error | null = null;

    for (const prefix of prefixes) {
      const remainingMs = deadline - Date.now();
      if (remainingMs < 3_000) {
        this.logger.warn(
          `Gradio bỏ qua ${prefix}/${apiName}: chỉ còn ${remainingMs}ms sau lỗi/thử trước — tăng GRADIO_CALL_TIMEOUT_MS hoặc GRADIO_GO_NEXT_TIMEOUT_MS.`,
        );
        break;
      }

      const controller = new AbortController();
      const attemptTimeout = setTimeout(() => controller.abort(), remainingMs);
      try {
        const initUrl = `${prefix}/${apiName}`;

        const initResponse = await fetch(initUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(requestBody),
          signal: controller.signal,
        });

        if (!initResponse.ok) {
          throw new Error(`POST ${apiName} HTTP ${initResponse.status}`);
        }

        const initJson: unknown = await initResponse.json();
        const eventId =
          typeof initJson === 'object' && initJson !== null && 'event_id' in initJson
            ? (initJson as { event_id?: unknown }).event_id
            : undefined;
        if (typeof eventId !== 'string' || !eventId) {
          throw new Error('Gradio response missing event_id');
        }

        const sseUrl = `${prefix}/${apiName}/${eventId}`;
        const sseResponse = await fetch(sseUrl, {
          headers: { Accept: 'text/event-stream' },
          signal: controller.signal,
        });
        if (!sseResponse.ok) {
          throw new Error(`SSE ${apiName} HTTP ${sseResponse.status}`);
        }
        const text = await sseResponse.text();
        if (sseDebugLabel === 'mindmap') {
          this.logger.log(`[Mindmap SSE] Length: ${text.length}`);
          const preview = text.length > 300 ? `${text.slice(0, 300)}…` : text;
          this.logger.log(`[Mindmap SSE] First 300 chars: ${preview.replace(/\r?\n/g, ' ')}`);
          if (text.includes('event: error')) {
            const errMatch = text.match(/event:\s*error\s*(?:\r?\n)\s*data:\s*(.+)/i);
            this.logger.warn(`[Mindmap] Gradio error event raw: ${errMatch?.[1]?.slice(0, 500) ?? '(unparsed)'}`);
          }
        }
        return this.parseGradioSseResultArray(text, apiName);
      } catch (err) {
        const e = err as Error & { cause?: unknown };
        if (e.message.includes('Gradio SSE error')) {
          throw e;
        }
        lastError = e;
        const causeStr = e.cause != null ? ` [cause: ${String(e.cause)}]` : '';
        this.logger.warn(`Gradio try ${prefix}/${apiName}: ${e.message}${causeStr}`);
      } finally {
        clearTimeout(attemptTimeout);
      }
    }

    throw lastError ?? new Error('Gradio call failed for all paths');
  }

  private getGradioBaseUrl(): string {
    if (!this.gradioApiUrl) {
      throw new Error('GRADIO_API_URL is not configured.');
    }
    return this.gradioApiUrl.replace(/\/+$/, '');
  }

  /** gradio.live / hf.space thường chỉ có `/gradio_api/call` — `/call` trả 404, bỏ qua để khỏi lãng phí slot tổng timeout. */
  private gradioCallPrefixes(base: string): string[] {
    const b = base.toLowerCase();
    if (b.includes('gradio.live') || b.includes('hf.space') || b.includes('huggingface.co')) {
      return [`${base}/gradio_api/call`];
    }
    return [`${base}/gradio_api/call`, `${base}/call`];
  }

  /** Chuẩn hóa payload `data:` sau event Gradio — đôi khi bọc trong object. */
  private normalizeGradioSseDataArray(parsed: unknown): unknown[] | null {
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (parsed && typeof parsed === 'object') {
      const o = parsed as Record<string, unknown>;
      if (Array.isArray(o.data)) {
        return o.data as unknown[];
      }
      const out = o.output;
      if (Array.isArray(out)) {
        return out as unknown[];
      }
      if (out && typeof out === 'object' && Array.isArray((out as Record<string, unknown>).data)) {
        return (out as Record<string, unknown>).data as unknown[];
      }
    }
    return null;
  }

  /**
   * Ưu tiên mảng JSON ngay sau `event: complete` (chuẩn Gradio).
   * `event: error` → ném lỗi rõ (thường do handler Python hoặc PDF không tải được).
   */
  private parseGradioSseResultArray(sseBody: string, apiName: string): unknown[] {
    const lines = sseBody.split(/\r?\n/);
    let lastArray: unknown[] | null = null;
    let lastEvent: string | null = null;

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line) {
        continue;
      }
      if (line.startsWith('event:')) {
        lastEvent = line.slice(6).trim().toLowerCase();
        continue;
      }
      if (!line.startsWith('data:')) {
        lastEvent = null;
        continue;
      }
      const payload = line.slice(5).trimStart();
      if (!payload || payload === 'COMPLETE' || payload === '"COMPLETE"') {
        lastEvent = null;
        continue;
      }

      if (lastEvent === 'error') {
        let detail = payload;
        try {
          const p: unknown = JSON.parse(payload);
          if (p == null) {
            detail = '(null — thường là exception trên space; xem log Python/Gradio)';
          } else if (typeof p === 'string') {
            detail = p;
          } else if (typeof p === 'object' && p !== null && 'message' in p) {
            detail = String((p as { message: unknown }).message);
          } else {
            detail = JSON.stringify(p);
          }
        } catch {
          // giữ nguyên payload thô
        }
        throw new Error(
          `Gradio SSE error (${apiName}): ${detail}. Kiểm tra URL PDF (HTTPS public), handler Python và log space.`,
        );
      }

      try {
        const parsed: unknown = JSON.parse(payload);
        const asArray = this.normalizeGradioSseDataArray(parsed);
        if (asArray) {
          lastArray = asArray;
          if (lastEvent === 'complete') {
            return asArray;
          }
        }
      } catch {
        // ignore
      }
      lastEvent = null;
    }

    if (lastArray) {
      return lastArray;
    }

    const preview = sseBody.length > 400 ? `${sseBody.slice(0, 400)}…` : sseBody;
    this.logger.warn(`Gradio SSE ${apiName} không parse được mảng kết quả. Đầu stream: ${preview.replace(/\s+/g, ' ')}`);
    throw new Error('No JSON array result in Gradio SSE stream');
  }

  async generateFlashcards(
    bookId: number,
    fileUrl: string,
    count = 10,
    /** Gọi khi mỗi thẻ sẵn sàng (SSE / UI) — trước đây chỉ gọi sau khi toàn bộ Gradio xong nên client trông như treo. */
    onCard?: (card: FlashcardItem, current: number, total: number) => void,
  ): Promise<{ cards: FlashcardItem[]; source: 'gradio' | 'mock' }> {
    const fallback = this.mockFlashcards(`Giáo trình #${bookId}`).slice(0, Math.max(1, count));
    const emitDeck = (deck: FlashcardItem[]) => {
      const n = deck.length;
      deck.forEach((c, i) => onCard?.(c, i + 1, n));
    };
    if (!this.gradioApiUrl) {
      this.logger.warn(`Flashcards: GRADIO_API_URL missing, mock fallback (book ${bookId}).`);
      emitDeck(fallback);
      return { cards: fallback, source: 'mock' };
    }

    try {
      const data = await this.callGradioApi('handle_create_flashcards', fileUrl);
      if (!Array.isArray(data)) {
        emitDeck(fallback);
        return { cards: fallback, source: 'mock' };
      }

      const statusText = typeof data[0] === 'string' ? data[0] : '';
      const match = statusText.match(/(\d+)\s*thẻ/i);
      let total = match ? parseInt(match[1], 10) : 5;
      total = Math.min(Math.max(total, 1), 15, Math.max(1, count));

      const cards: FlashcardItem[] = [];
      const firstHtml = typeof data[1] === 'string' ? data[1] : '';
      const first = this.parseFlashcardHtmlSingle(firstHtml);
      if (first) {
        const item = { id: '1', front: first.front, back: first.back };
        cards.push(item);
        onCard?.(item, 1, total);
      }

      for (let i = 2; i <= total; i += 1) {
        try {
          const nextData = await this.callGradioApiNoFile('go_next');
          const html =
            typeof nextData[0] === 'string'
              ? nextData[0]
              : typeof nextData[1] === 'string'
                ? nextData[1]
                : '';
          const card = this.parseFlashcardHtmlSingle(html);
          if (card) {
            const item = { id: String(i), front: card.front, back: card.back };
            cards.push(item);
            onCard?.(item, i, total);
          }
        } catch (e) {
          this.logger.warn(`go_next thẻ ${i} thất bại: ${(e as Error).message}`);
          break;
        }
      }

      if (cards.length > 0) {
        return { cards, source: 'gradio' };
      }
      this.logger.warn(
        `Flashcard không parse được (book ${bookId}). Status: ${statusText.slice(0, 80)}… — fallback mock.`,
      );
      emitDeck(fallback);
      return { cards: fallback, source: 'mock' };
    } catch (error) {
      this.logger.warn(`Gradio flashcards failed for book ${bookId}, fallback mock: ${(error as Error).message}`);
      emitDeck(fallback);
      return { cards: fallback, source: 'mock' };
    }
  }

  async generateFlashcardsStream(
    bookId: number,
    fileUrl: string,
    count = 10,
    onCard?: (card: FlashcardItem, current: number, total: number) => void,
  ): Promise<{ cards: FlashcardItem[]; source: 'gradio' | 'mock' }> {
    return this.generateFlashcards(bookId, fileUrl, count, onCard);
  }

  /**
   * Gradio 3–5: Radio có thể là { label, choices } hoặc bọc { value: {...} }, choices là string[] hoặc object[].
   */
  private tryParseGradioQuizRow(raw: unknown): { question: string; options: string[] } | null {
    if (raw == null) return null;

    let o: Record<string, unknown> | null = null;
    if (typeof raw === 'string') {
      const t = raw.trim();
      if (!t.startsWith('{') && !t.startsWith('[')) return null;
      try {
        const parsed: unknown = JSON.parse(t);
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          o = parsed as Record<string, unknown>;
        } else {
          return null;
        }
      } catch {
        return null;
      }
    } else if (typeof raw === 'object' && !Array.isArray(raw)) {
      o = raw as Record<string, unknown>;
    } else {
      return null;
    }

    if (o.visible === false) return null;

    const inner = o.value;
    if (inner && typeof inner === 'object' && !Array.isArray(inner)) {
      o = { ...o, ...(inner as Record<string, unknown>) };
    }
    const props = o.props;
    if (props && typeof props === 'object' && !Array.isArray(props)) {
      o = { ...o, ...(props as Record<string, unknown>) };
    }

    const rawLabel =
      (typeof o.label === 'string' && o.label) ||
      (typeof o.title === 'string' && o.title) ||
      (typeof o.question === 'string' && o.question) ||
      '';
    const question = rawLabel.replace(/^Câu\s*\d+[:.]\s*/i, '').trim();
    if (!question) return null;

    const choicesRaw = o.choices ?? o.options;
    const options: string[] = [];
    const pushChoiceText = (c: unknown) => {
      if (typeof c === 'string' && c.trim()) {
        options.push(c.trim());
        return;
      }
      if (typeof c === 'number' && Number.isFinite(c)) {
        options.push(String(c));
        return;
      }
      // Gradio: tuple [label, value] hoặc mảng chỉ chuỗi — typeof [] === 'object' nên phải xử lý Array trước object thường.
      if (Array.isArray(c)) {
        const texts = c
          .map((x) => (typeof x === 'string' ? x.trim() : typeof x === 'number' ? String(x) : ''))
          .filter(Boolean);
        if (texts.length > 0) {
          options.push(texts[0] ?? texts.join(' '));
        }
        return;
      }
      if (c && typeof c === 'object') {
        const r = c as Record<string, unknown>;
        const s =
          (typeof r.label === 'string' && r.label) ||
          (typeof r.value === 'string' && r.value) ||
          (typeof r.text === 'string' && r.text) ||
          (typeof r.name === 'string' && r.name) ||
          '';
        if (s.trim()) options.push(s.trim());
      }
    };

    if (Array.isArray(choicesRaw)) {
      for (const c of choicesRaw) {
        pushChoiceText(c);
      }
    } else if (choicesRaw && typeof choicesRaw === 'object' && !Array.isArray(choicesRaw)) {
      for (const v of Object.values(choicesRaw as Record<string, unknown>)) {
        pushChoiceText(v);
      }
    } else if (typeof choicesRaw === 'string' && choicesRaw.trim()) {
      options.push(
        ...choicesRaw
          .split(/\r?\n+/)
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }

    if (options.length === 0) return null;
    return { question, options };
  }

  async generateQuiz(
    bookId: number,
    fileUrl: string,
    count: number,
    type: 'multiple_choice' | 'essay',
  ): Promise<{ questions: QuizItem[]; source: 'gradio' | 'mock' }> {
    const fallback = this.mockQuiz(`Giáo trình #${bookId}`, count, type);
    if (!this.gradioApiUrl) {
      this.logger.warn(`Quiz: GRADIO_API_URL missing, mock fallback (book ${bookId}).`);
      return { questions: fallback, source: 'mock' };
    }

    try {
      const data = await this.callGradioApi('handle_create_quiz', fileUrl);
      if (!Array.isArray(data)) {
        return { questions: fallback, source: 'mock' };
      }

      if (type !== 'multiple_choice') {
        this.logger.warn(`Quiz essay: Gradio chỉ trả Radio TN — mock (book ${bookId}).`);
        return { questions: fallback, source: 'mock' };
      }

      const parsedQuestions: QuizItem[] = [];

      const pushRow = (row: { question: string; options: string[] }) => {
        if (parsedQuestions.length >= count) return;
        parsedQuestions.push({
          id: String(parsedQuestions.length + 1),
          question: row.question,
          type: 'multiple_choice',
          options: row.options,
          answer: '',
        });
      };

      for (const el of data) {
        if (parsedQuestions.length >= count) break;
        if (el && typeof el === 'object' && !Array.isArray(el)) {
          const nested = (el as Record<string, unknown>).questions;
          if (Array.isArray(nested)) {
            for (const q of nested) {
              if (parsedQuestions.length >= count) break;
              const row = this.tryParseGradioQuizRow(q);
              if (row) pushRow(row);
            }
          }
        }
      }

      const maxIdx = Math.min(data.length, 40);
      for (let i = 0; i < maxIdx && parsedQuestions.length < count; i += 1) {
        const row = this.tryParseGradioQuizRow(data[i]);
        if (row) pushRow(row);
      }

      const limited = parsedQuestions.slice(0, Math.max(1, count));
      if (limited.length > 0) {
        return { questions: limited, source: 'gradio' };
      }

      const preview = data
        .slice(0, 4)
        .map((x) => (typeof x === 'object' && x !== null ? Object.keys(x as object).join(',') : typeof x))
        .join(' | ');
      this.logger.warn(
        `Quiz parse failed for book ${bookId}, fallback mock. data.length=${data.length} previewKeys=${preview.slice(0, 400)}`,
      );
      return { questions: fallback, source: 'mock' };
    } catch (error) {
      this.logger.warn(`Gradio quiz failed for book ${bookId}, fallback mock: ${(error as Error).message}`);
      return { questions: fallback, source: 'mock' };
    }
  }

  private mockMindmap(): MindMapData {
    return {
      source: 'mock',
      root: { id: 'root', label: 'Giáo trình' },
      nodes: [
        { id: '1', label: 'Chương 1: Giới thiệu', parentId: 'root', level: 1 },
        { id: '2', label: 'Chương 2: Nội dung chính', parentId: 'root', level: 1 },
        { id: '3', label: 'Chương 3: Tổng kết', parentId: 'root', level: 1 },
      ],
    };
  }

  /** Gradio đôi khi trả luôn chuỗi HTML trong output thay vì path file. */
  private isProbablyInlineHtml(s: string): boolean {
    const t = s.trimStart();
    return (
      t.startsWith('<!DOCTYPE') ||
      t.startsWith('<!doctype') ||
      /^<html[\s>]/i.test(t) ||
      (t.startsWith('<') && t.length > 200 && /<\/(html|body|div)>/i.test(t))
    );
  }

  /** Lấy mọi chuỗi có thể là path/url/HTML từ phần tử thứ 2 của tuple Gradio. */
  private collectMindmapOutputStrings(raw: unknown): string[] {
    const out: string[] = [];
    const push = (s: string) => {
      const t = s.trim();
      if (t && !out.includes(t)) out.push(t);
    };

    if (typeof raw === 'string') {
      push(raw);
      return out;
    }
    if (!raw || typeof raw !== 'object') return out;

    const o = raw as Record<string, unknown>;
    for (const key of ['url', 'path', 'file', 'name', 'orig_name']) {
      const v = o[key];
      if (typeof v === 'string') push(v);
    }
    const meta = o.meta;
    if (meta && typeof meta === 'object') {
      const m = meta as Record<string, unknown>;
      if (typeof m.path === 'string') push(m.path);
      if (typeof m.url === 'string') push(m.url);
    }
    return out;
  }

  private async downloadMindmapHtmlFromGradio(filePath: string, bookId: number): Promise<string> {
    const timeoutMs = 30_000;
    const fetchText = async (url: string): Promise<string> => {
      const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res.text();
    };

    if (/^https?:\/\//i.test(filePath)) {
      try {
        const htmlContent = await fetchText(filePath);
        if (htmlContent.trim()) {
          this.logger.log(`[Mindmap] Downloaded mindmap HTML from absolute URL (book ${bookId})`);
          return htmlContent;
        }
      } catch (e) {
        this.logger.warn(`[Mindmap] fetch absolute URL failed: ${(e as Error).message}`);
      }
    }

    const base = this.getGradioBaseUrl();
    const encoded = encodeURIComponent(filePath);
    const urlPatterns = [
      `${base}/gradio/file=${filePath}`,
      `${base}/file=${filePath}`,
      `${base}/gradio/file=${encoded}`,
      `${base}/file=${encoded}`,
      `${base}/gradio_api/file=${filePath}`,
      `${base}/gradio_api/file=${encoded}`,
    ];

    let lastErr: Error | null = null;
    for (const url of urlPatterns) {
      try {
        const htmlContent = await fetchText(url);
        if (htmlContent.trim()) {
          this.logger.log(`[Mindmap] Downloaded mindmap HTML from: ${url}`);
          return htmlContent;
        }
      } catch (e) {
        lastErr = e as Error;
        this.logger.debug(`[Mindmap] try URL failed (${url}): ${(e as Error).message}`);
      }
    }

    throw lastErr ?? new Error('Cannot download mindmap HTML from Gradio');
  }

  async generateMindmap(bookId: number, fileUrl: string): Promise<MindMapData> {
    if (!this.gradioApiUrl) {
      this.logger.warn(`Mindmap: GRADIO_API_URL missing (book ${bookId}), mock.`);
      return this.mockMindmap();
    }

    try {
      const data = await this.callGradioApi('handle_create_mindmap', fileUrl, 'mindmap');
      if (!Array.isArray(data) || data.length < 2) {
        throw new Error('Invalid Gradio mindmap response shape');
      }

      const raw1 = data[1];
      const rawJson = JSON.stringify(raw1);
      this.logger.log(`[Mindmap] data[1] raw: ${rawJson}`);

      const candidates = this.collectMindmapOutputStrings(raw1);
      if (candidates.length === 0) {
        throw new Error('Cannot extract filepath/HTML from Gradio response');
      }

      for (const c of candidates) {
        if (this.isProbablyInlineHtml(c)) {
          this.logger.log(`[Mindmap] Using inline HTML from Gradio output (${c.length} chars, book ${bookId})`);
          return { source: 'gradio', html: c };
        }
      }

      let lastErr: Error | null = null;
      for (const filePath of candidates) {
        this.logger.log(`[Mindmap] filePath candidate: ${filePath}`);
        try {
          const htmlContent = await this.downloadMindmapHtmlFromGradio(filePath, bookId);
          if (htmlContent.trim()) {
            return { source: 'gradio', html: htmlContent };
          }
        } catch (e) {
          lastErr = e as Error;
          this.logger.warn(`[Mindmap] candidate failed: ${filePath} — ${(e as Error).message}`);
        }
      }

      throw lastErr ?? new Error('All mindmap download candidates failed');
    } catch (e) {
      const msg = (e as Error).message;
      this.logger.warn(`Mindmap Gradio failed: ${msg}, using mock`);
      return this.mockMindmap();
    }
  }

  async checkHealth(): Promise<boolean> {
    if (!this.gradioApiUrl) return false;
    const base = this.getGradioBaseUrl();
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);
    try {
      const tryUrls = [`${base}/info`, `${base}/`];
      for (const url of tryUrls) {
        const response = await fetch(url, { signal: controller.signal, method: 'GET' });
        if (response.ok) return true;
      }
      return false;
    } catch {
      return false;
    } finally {
      clearTimeout(timeout);
    }
  }

  /**
   * Gradio chat nhận history dạng list [[user, bot], ...] giống gr.Chatbot (tuple từng lượt).
   * Frontend gửi OpenAI-style [{role, content}, ...] — phải gom cặp user→assistant, không được
   * tách thành (user,'') và ('',bot) từng dòng (sẽ làm handler Python / LLM lệch so với UI).
   */
  private buildGradioChatHistoryTuples(
    history: Array<{ role: string; content: string }>,
  ): [string, string][] {
    const tuples: [string, string][] = [];
    for (let i = 0; i < history.length; i += 1) {
      const h = history[i];
      if (h.role === 'user') {
        const u = String(h.content ?? '').trim();
        const next = history[i + 1];
        if (next?.role === 'assistant') {
          tuples.push([u, String(next.content ?? '').trim()]);
          i += 1;
        } else if (u) {
          tuples.push([u, '']);
        }
      } else if (h.role === 'assistant') {
        const a = String(h.content ?? '').trim();
        if (a) {
          tuples.push(['', a]);
        }
      }
    }
    return tuples;
  }

  /** Lấy tin nhắn bot mới nhất từ mảng kết quả SSE (thường data[0] = history cập nhật). */
  private extractChatReplyFromGradioData(data: unknown[]): string | null {
    if (!Array.isArray(data) || data.length === 0) {
      return null;
    }
    const slot0 = data[0];
    if (Array.isArray(slot0) && slot0.length > 0) {
      const lastTurn = slot0[slot0.length - 1];
      if (Array.isArray(lastTurn) && lastTurn.length >= 2) {
        const bot = lastTurn[1];
        if (typeof bot === 'string' && bot.trim()) {
          return bot.trim();
        }
      }
      if (typeof lastTurn === 'string' && lastTurn.trim()) {
        return lastTurn.trim();
      }
    }
    if (typeof data[1] === 'string' && data[1].trim()) {
      return data[1].trim();
    }
    return null;
  }

  private isAbortTimeout(err: unknown): boolean {
    const e = err as { name?: string; message?: string };
    return e?.name === 'AbortError' || e?.name === 'TimeoutError' || /aborted|timeout/i.test(String(e?.message ?? ''));
  }

  /** Gradio gửi `event: complete` trước khi đóng socket — chỉ khi đã thấy marker mới parse để tránh dừng sớm với bản chat chưa xong. */
  private sseBufferHasCompleteEvent(buffer: string): boolean {
    return /(^|\r?\n)event:\s*complete\s*(\r?\n|$)/i.test(buffer);
  }

  /**
   * Đọc body SSE theo chunk; khi buffer đã có `event: complete` và parse ra được câu trả lời chat thì dừng và gọi onEarlyComplete (abort + clear timeout).
   * Tránh `response.text()` chờ mãi tới khi proxy đóng kết nối dù model đã xong.
   */
  private async readGradioSseStreamForChat(
    sseRes: Response,
    apiName: string,
    onEarlyComplete: () => void,
  ): Promise<string> {
    const reader = sseRes.body?.getReader();
    if (!reader) {
      return sseRes.text();
    }
    const decoder = new TextDecoder();
    let buffer = '';
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) {
          break;
        }
        buffer += decoder.decode(value, { stream: true });
        if (!this.sseBufferHasCompleteEvent(buffer)) {
          continue;
        }
        try {
          const arr = this.parseGradioSseResultArray(buffer, apiName);
          const reply = this.extractChatReplyFromGradioData(arr);
          if (reply?.trim()) {
            onEarlyComplete();
            await reader.cancel().catch(() => undefined);
            this.logger.log(`Chat SSE đóng sớm sau event complete (~${buffer.length} byte) — ${apiName}`);
            return buffer;
          }
        } catch (e) {
          const msg = (e as Error).message ?? '';
          if (msg.includes('Gradio SSE error')) {
            onEarlyComplete();
            await reader.cancel().catch(() => undefined);
            throw e;
          }
          // JSON/stream chưa đủ chunk — đọc tiếp
        }
      }
      return buffer;
    } catch (e) {
      if (buffer.length > 0) {
        return buffer;
      }
      throw e;
    }
  }

  private async tryGradioChatSse(
    initUrl: string,
    ssePrefix: string,
    apiName: string,
    requestBody: { data: unknown[] },
    totalDeadline: number,
  ): Promise<string | null> {
    const remainingMs = () => Math.max(0, totalDeadline - Date.now());

    // POST: lấy event_id
    const postTimeoutMs = Math.min(AiService.GRADIO_CHAT_POST_TIMEOUT_MS, remainingMs());
    if (postTimeoutMs < 2_000) {
      this.logger.warn(`Chat ${apiName}: bỏ qua — còn ${postTimeoutMs}ms < 2s.`);
      return null;
    }

    let initRes: Response;
    try {
      initRes = await fetch(initUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
        signal: AbortSignal.timeout(postTimeoutMs),
      });
    } catch (e) {
      const phase = this.isAbortTimeout(e)
        ? `POST timeout sau ${postTimeoutMs}ms`
        : (e as Error).message;
      this.logger.warn(`Chat ${apiName} (${initUrl}): ${phase}`);
      return null;
    }

    if (!initRes.ok) {
      this.logger.warn(`Chat ${apiName} POST HTTP ${initRes.status} (${initUrl})`);
      return null;
    }

    let initJson: unknown;
    try {
      initJson = await initRes.json();
    } catch (e) {
      this.logger.warn(`Chat ${apiName}: POST body không phải JSON — ${(e as Error).message}`);
      return null;
    }
    const eventId =
      typeof initJson === 'object' && initJson !== null && 'event_id' in initJson
        ? (initJson as { event_id?: unknown }).event_id
        : undefined;
    if (typeof eventId !== 'string' || !eventId) {
      this.logger.warn(`Chat ${apiName}: Gradio response missing event_id`);
      return null;
    }

    // SSE: đợi model sinh phản hồi
    const sseTimeoutMs = Math.min(AiService.GRADIO_CHAT_SSE_TIMEOUT_MS, remainingMs());
    if (sseTimeoutMs < 2_000) {
      this.logger.warn(`Chat ${apiName}: bỏ qua SSE — còn ${sseTimeoutMs}ms < 2s.`);
      return null;
    }

    const sseUrl = `${ssePrefix}/${apiName}/${eventId}`;
    let text: string;
    const sseAbort = new AbortController();
    const sseTimeoutId = setTimeout(() => sseAbort.abort(), sseTimeoutMs);
    const clearSseWait = () => {
      clearTimeout(sseTimeoutId);
    };
    try {
      const sseRes = await fetch(sseUrl, {
        headers: { Accept: 'text/event-stream' },
        signal: sseAbort.signal,
      });
      if (!sseRes.ok) {
        this.logger.warn(`Chat ${apiName} SSE HTTP ${sseRes.status}`);
        return null;
      }
      text = await this.readGradioSseStreamForChat(sseRes, apiName, () => {
        clearSseWait();
        sseAbort.abort();
      });
    } catch (e) {
      const phase = this.isAbortTimeout(e)
        ? `SSE timeout sau ${sseTimeoutMs}ms`
        : (e as Error).message;
      this.logger.warn(`Chat ${apiName} ${phase} (${sseUrl})`);
      return null;
    } finally {
      clearSseWait();
    }
    try {
      const arr = this.parseGradioSseResultArray(text, apiName);
      const reply = this.extractChatReplyFromGradioData(arr);
      if (reply) {
        this.logger.log(`Chat OK via ${apiName}`);
        return reply;
      }
    } catch (e) {
      this.logger.warn(`Chat ${apiName} SSE parse: ${(e as Error).message}`);
    }
    return null;
  }

  /**
   * Gọi chat Gradio: cùng thứ tự prefix với callGradioApiWithData (gradio_api trước — gradio.live thường không có /call).
   * Thử handle_chat trước handle_chat_1 (notebook cũ / Space chỉ đăng ký một tên).
   */
  private async callGradioChat(
    fileUrl: string,
    message: string,
    history: Array<{ role: string; content: string }>,
  ): Promise<string | null> {
    const filePayload = this.buildGradioFileDataFromPublicUrl(fileUrl);
    const gradioHistory = this.buildGradioChatHistoryTuples(history);
    const requestBody = { data: [filePayload, message, gradioHistory] };
    const base = this.getGradioBaseUrl();

    const prefixes = this.gradioCallPrefixes(base);
    const apiNames = ['handle_chat', 'handle_chat_1'] as const;
    const attempts: Array<{ apiName: string; prefix: string }> = [];
    for (const apiName of apiNames) {
      for (const prefix of prefixes) {
        attempts.push({ apiName, prefix });
      }
    }

    const totalDeadline = Date.now() + AiService.GRADIO_CHAT_TOTAL_TIMEOUT_MS;

    for (const { apiName, prefix } of attempts) {
      if (Date.now() >= totalDeadline) {
        this.logger.warn(`Chat: hết tổng thời gian (${AiService.GRADIO_CHAT_TOTAL_TIMEOUT_MS}ms), dừng thử.`);
        break;
      }
      const initUrl = `${prefix}/${apiName}`;
      const reply = await this.tryGradioChatSse(initUrl, prefix, apiName, requestBody, totalDeadline);
      if (reply) {
        return reply;
      }
    }
    return null;
  }

  /** @param fileUrl — URL PDF công khai (HTTPS) để Gradio tải. */
  async chat(fileUrl: string, message: string, history: Array<{ role: string; content: string }>): Promise<string> {
    const fallback = `Đây là câu trả lời mẫu cho: ${message}`;
    if (!this.gradioApiUrl) {
      this.logger.warn('Chat: GRADIO_API_URL missing, mock fallback.');
      return fallback;
    }

    try {
      const reply = await this.callGradioChat(fileUrl, message, history);
      if (reply?.trim()) {
        return reply;
      }
      this.logger.warn('Chat: không lấy được phản hồi từ Gradio, mock fallback.');
      return fallback;
    } catch (error) {
      this.logger.warn(`Chat Gradio failed, mock fallback: ${(error as Error).message}`);
      return fallback;
    }
  }

  /** Một cặp front/back từ HTML một thẻ (flashcard Gradio). */
  private parseFlashcardHtmlSingle(html: string): { front: string; back: string } | null {
    if (!html?.trim()) {
      return null;
    }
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
    const qm = html.match(/class\s*=\s*["']question-style[^"']*["'][^>]*>([^<]+)/i);
    const am = html.match(/class\s*=\s*["']answer-style[^"']*["'][^>]*>([^<]+)/i);
    if (qm?.[1] && am?.[1]) {
      const front = decode(stripTags(qm[1]));
      const back = decode(stripTags(am[1]));
      if (front && back) {
        return { front, back };
      }
    }
    return this.parseFlashcardHtmlPairFallback(html);
  }

  private parseFlashcardsFromHtml(html: string, maxCards: number): FlashcardItem[] {
    if (!html) return [];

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

    const qRegex = /class\s*=\s*["']question-style["'][^>]*>([^<]+)/gi;
    const aRegex = /class\s*=\s*["']answer-style["'][^>]*>([^<]+)/gi;
    const qs = [...html.matchAll(qRegex)].map((m) => decode(stripTags(m[1] || '')));
    const as = [...html.matchAll(aRegex)].map((m) => decode(stripTags(m[1] || '')));

    const n = Math.min(qs.length, as.length, Math.max(1, maxCards));
    const cards: FlashcardItem[] = [];
    for (let i = 0; i < n; i += 1) {
      const front = qs[i];
      const back = as[i];
      if (!front || !back) continue;
      cards.push({ id: `fc-${cards.length + 1}`, front, back });
    }

    if (cards.length === 0) {
      const single = this.parseFlashcardHtmlPairFallback(html);
      if (single) {
        cards.push({ id: 'fc-1', front: single.front, back: single.back });
      }
    }

    return cards;
  }

  /** Fallback nếu HTML có thẻ lồng nhau (không khớp [^<]+). */
  private parseFlashcardHtmlPairFallback(html: string): { front: string; back: string } | null {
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
      html.match(/class\s*=\s*["']question-style["'][^>]*>([^<]+)</i) ||
      html.match(/class\s*=\s*["']question-style["'][^>]*>([\s\S]*?)<\/[^>]*>/i);
    const answerMatch =
      html.match(/class\s*=\s*["']answer-style["'][^>]*>([^<]+)</i) ||
      html.match(/class\s*=\s*["']answer-style["'][^>]*>([\s\S]*?)<\/[^>]*>/i);
    if (!questionMatch || !answerMatch) return null;

    const front = decode(stripTags(questionMatch[1] || ''));
    const back = decode(stripTags(answerMatch[1] || ''));
    if (!front || !back) return null;
    return { front, back };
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
