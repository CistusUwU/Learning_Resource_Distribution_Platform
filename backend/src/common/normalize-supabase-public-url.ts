/**
 * Giữ nguyên đường dẫn local (`/uploads/...`) và URL không phải Supabase Storage.
 * Với URL dạng `.../storage/v1/object/public/...`, gắn lại origin theo SUPABASE_URL
 * (hữu ích khi DB còn URL project Supabase cũ).
 */
export function normalizeSupabaseStoragePublicUrl(
  fileUrl: string | null | undefined,
  supabaseBase?: string | null,
): string {
  const raw = (fileUrl ?? '').trim();
  if (!raw) return '';

  const base = (supabaseBase ?? '').trim().replace(/\/+$/, '');
  if (!base || !/^https?:\/\//i.test(raw)) {
    return raw;
  }

  try {
    const u = new URL(raw);
    if (!/\/storage\/v1\/object\/public\//i.test(u.pathname)) {
      return raw;
    }
    const configured = new URL(base);
    if (u.origin === configured.origin) {
      return raw;
    }
    return new URL(u.pathname + u.search, configured.origin).toString();
  } catch {
    return raw;
  }
}
