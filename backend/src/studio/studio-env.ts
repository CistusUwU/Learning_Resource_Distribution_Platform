/**
 * Khi false: flashcard / quiz / chat không trả mock; mindmap không trả cây 3 nút giả.
 * Mặc định: cho phép mock ở development; production cần Gradio + PDF public hoặc đặt STUDIO_ALLOW_MOCK_FALLBACK=true (chỉ nên dùng khi dev tạm).
 */
export function isStudioMockFallbackAllowed(): boolean {
  const v = process.env.STUDIO_ALLOW_MOCK_FALLBACK?.trim().toLowerCase();
  if (v === 'false' || v === '0') return false;
  if (v === 'true' || v === '1') return true;
  return process.env.NODE_ENV !== 'production';
}
