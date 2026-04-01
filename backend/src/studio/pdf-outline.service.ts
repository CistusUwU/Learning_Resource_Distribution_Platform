import { Injectable } from '@nestjs/common';
import pdfParse from 'pdf-parse';

export interface MindMapNode {
  id: string;
  label: string;
  parentId: string | null;
  level: number;
}

export interface MindMapData {
  root?: { id: string; label: string };
  nodes?: MindMapNode[];
  html?: string;
  source: 'outline' | 'text_parse' | 'database' | 'mock' | 'gradio';
}

@Injectable()
export class PdfOutlineService {
  private readonly parsePdf = (pdfParse as unknown as (buffer: Buffer) => Promise<{ text: string }>); 

  async parse(buffer: Buffer, bookId: number, bookTitle: string): Promise<MindMapData | null> {
    const outlineNodes = this.extractOutlineNodesFromRawPdf(buffer, bookId);
    if (outlineNodes.length > 0) {
      return {
        root: { id: `book-${bookId}`, label: bookTitle },
        nodes: outlineNodes,
        source: 'outline',
      };
    }

    const textNodes = await this.extractHeadingNodesFromText(buffer, bookId);
    if (textNodes.length > 0) {
      return {
        root: { id: `book-${bookId}`, label: bookTitle },
        nodes: textNodes,
        source: 'text_parse',
      };
    }

    return null;
  }

  private extractOutlineNodesFromRawPdf(buffer: Buffer, bookId: number): MindMapNode[] {
    const raw = buffer.toString('latin1');
    if (!raw.includes('/Outlines')) return [];

    const titleRegex = /\/Title\s*\(([^)]{1,200})\)/g;
    const labels: string[] = [];
    let match: RegExpExecArray | null;

    while ((match = titleRegex.exec(raw)) !== null) {
      const decoded = this.decodePdfString(match[1]).trim();
      if (!decoded) continue;
      if (decoded.length > 120) continue;
      labels.push(decoded);
      if (labels.length >= 40) break;
    }

    const uniqueLabels = Array.from(new Set(labels));
    return this.buildTreeNodesFromLabels(uniqueLabels, bookId);
  }

  private async extractHeadingNodesFromText(buffer: Buffer, bookId: number): Promise<MindMapNode[]> {
    const parsed = await this.parsePdf(buffer);
    const lines = parsed.text
      .split('\n')
      .map((line) => line.trim().replace(/\s+/g, ' '))
      .filter(Boolean);

    const candidates: Array<{ label: string; level: number }> = [];
    for (const line of lines) {
      if (line.length > 80) continue;
      const headingLevel = this.detectHeadingLevel(line);
      if (headingLevel === 0) continue;
      candidates.push({ label: line, level: headingLevel });
      if (candidates.length >= 40) break;
    }

    const unique = Array.from(new Map(candidates.map((item) => [item.label.toLowerCase(), item])).values());
    return this.buildTreeNodes(unique, bookId);
  }

  private detectHeadingLevel(line: string): number {
    if (/^(chuong|chương|chapter)\s+\d+/i.test(line)) return 1;
    if (/^ph[aà]n\s+[ivxlcdm\d]+/i.test(line)) return 1;
    if (/^\d+\.\d+\.\d+\s+/.test(line)) return 3;
    if (/^\d+\.\d+\s+/.test(line)) return 2;
    if (/^\d+\.\s+/.test(line)) return 1;

    const allCapsLike =
      line.length >= 4 &&
      line.length <= 60 &&
      /^[\p{Lu}\d\s\-:]+$/u.test(line) &&
      /[\p{Lu}]/u.test(line);
    if (allCapsLike) return 1;

    const shortTrailingDot = line.length < 50 && /[.:]$/.test(line) && line.split(' ').length <= 8;
    if (shortTrailingDot) return 2;

    return 0;
  }

  private buildTreeNodesFromLabels(labels: string[], bookId: number): MindMapNode[] {
    const labeled = labels.map((label) => ({ label, level: this.detectHeadingLevel(label) || 1 }));
    return this.buildTreeNodes(labeled, bookId);
  }

  private buildTreeNodes(items: Array<{ label: string; level: number }>, bookId: number): MindMapNode[] {
    const rootId = `book-${bookId}`;
    const levelParentMap: Record<number, string> = { 0: rootId };
    const nodes: MindMapNode[] = [];

    items.forEach((item, idx) => {
      const level = Math.max(1, Math.min(3, item.level));
      const id = `${rootId}-node-${idx + 1}`;
      const parentId = level === 1 ? rootId : levelParentMap[level - 1] || rootId;
      nodes.push({
        id,
        label: item.label,
        parentId,
        level,
      });
      levelParentMap[level] = id;
      if (level < 3) {
        delete levelParentMap[level + 1];
      }
    });

    return nodes;
  }

  private decodePdfString(input: string): string {
    return input
      .replace(/\\\(/g, '(')
      .replace(/\\\)/g, ')')
      .replace(/\\\\/g, '\\')
      .replace(/\\n/g, ' ')
      .replace(/\s+/g, ' ');
  }
}
