import { Injectable, Logger } from '@nestjs/common';
import { execFile, execSync } from 'child_process';
import { promisify } from 'util';
import { existsSync, readFileSync, statSync, mkdtempSync, rmSync } from 'fs';
import { join } from 'path';
import { tmpdir } from 'os';
import { PDFDocument } from 'pdf-lib';

const execFileAsync = promisify(execFile);

const TEN_MB = 10 * 1024 * 1024;
const THIRTY_MB = 30 * 1024 * 1024;
const FIFTY_MB = 50 * 1024 * 1024;

/**
 * Nén PDF trước khi upload Cloudinary (free ~10MB).
 * Windows: đường dẫn tuyệt đối tới gswin64c.exe. Linux/Mac: `gs` sau khi which thành công.
 */
@Injectable()
export class PdfCompressService {
  private readonly logger = new Logger(PdfCompressService.name);
  private ghostscriptPathResolved: string | null | undefined;

  /** Đường dẫn tới Ghostscript (exe đầy đủ trên Windows) hoặc null. */
  private getGhostscriptPath(): string | null {
    if (this.ghostscriptPathResolved !== undefined) {
      return this.ghostscriptPathResolved;
    }

    if (process.platform === 'win32') {
      const winPaths = [
        'D:\\Programs\\gs\\gs10.07.0\\bin\\gswin64c.exe',
        'C:\\Program Files\\gs\\gs10.07.0\\bin\\gswin64c.exe',
        'C:\\Program Files\\gs\\gs10.03.1\\bin\\gswin64c.exe',
      ];
      for (const p of winPaths) {
        if (existsSync(p)) {
          this.ghostscriptPathResolved = p;
          return p;
        }
      }
      this.ghostscriptPathResolved = null;
      return null;
    }

    try {
      execSync('which gs', { stdio: 'pipe' });
      this.ghostscriptPathResolved = 'gs';
      return 'gs';
    } catch {
      this.ghostscriptPathResolved = null;
      return null;
    }
  }

  private async tryGhostscript(inputPath: string, pdfSettings: '/ebook' | '/screen'): Promise<Buffer | null> {
    const gs = this.getGhostscriptPath();
    if (!gs) {
      return null;
    }
    const tmpDir = mkdtempSync(join(tmpdir(), 'pdf-compress-'));
    const outPath = join(tmpDir, 'out.pdf');
    try {
      await execFileAsync(
        gs,
        [
          '-sDEVICE=pdfwrite',
          '-dCompatibilityLevel=1.4',
          `-dPDFSETTINGS=${pdfSettings}`,
          '-dNOPAUSE',
          '-dQUIET',
          '-dBATCH',
          `-sOutputFile=${outPath}`,
          inputPath,
        ],
        { maxBuffer: 64 * 1024 * 1024 },
      );
      return Buffer.from(readFileSync(outPath));
    } catch (e) {
      this.logger.warn(`Ghostscript (${pdfSettings}) thất bại: ${(e as Error).message}`);
      return null;
    } finally {
      try {
        rmSync(tmpDir, { recursive: true, force: true });
      } catch {
        /* ignore */
      }
    }
  }

  private async tryPdfLib(inputPath: string): Promise<Buffer | null> {
    try {
      const bytes = readFileSync(inputPath);
      const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
      const out = await doc.save({ useObjectStreams: true });
      return Buffer.from(out);
    } catch (e) {
      this.logger.warn(`pdf-lib nén thất bại: ${(e as Error).message}`);
      return null;
    }
  }

  /** Trả buffer PDF (đã nén hoặc gốc). Dưới 10MB: không nén. */
  async compressPdf(inputPath: string): Promise<Buffer> {
    const size = statSync(inputPath).size;

    if (size < TEN_MB) {
      return Buffer.from(readFileSync(inputPath));
    }

    let pdfSettings: '/ebook' | '/screen' = '/ebook';
    if (size > FIFTY_MB) {
      pdfSettings = '/screen';
      this.logger.warn(
        `PDF > 50MB (${(size / 1024 / 1024).toFixed(1)}MB) — dùng /screen; có thể vẫn vượt 10MB sau nén`,
      );
    } else if (size >= THIRTY_MB) {
      pdfSettings = '/screen';
    }

    const gsBuf = await this.tryGhostscript(inputPath, pdfSettings);
    if (gsBuf && gsBuf.length > 0) {
      if (gsBuf.length > TEN_MB) {
        this.logger.warn(
          `Sau Ghostscript vẫn ~${(gsBuf.length / 1024 / 1024).toFixed(2)}MB (>10MB) — vẫn trả buffer để upload`,
        );
      }
      return gsBuf;
    }

    const libBuf = await this.tryPdfLib(inputPath);
    if (libBuf && libBuf.length > 0) {
      if (libBuf.length > TEN_MB) {
        this.logger.warn(
          `Sau pdf-lib vẫn ~${(libBuf.length / 1024 / 1024).toFixed(2)}MB (>10MB) — vẫn trả buffer để upload`,
        );
      }
      return libBuf;
    }

    this.logger.warn('Không nén được (không có gs / lỗi) — dùng file gốc');
    return Buffer.from(readFileSync(inputPath));
  }
}
