import 'server-only';
import { logWarn } from '@/lib/ops/log.server';
import { parseRss, letterboxdUsername, type RssParseResult } from './rss';

const MAX_RSS_BYTES = 2 * 1024 * 1024;
const SIX_HOURS = 6 * 60 * 60;

export type FetchRssResult =
  | ({ ok: true } & RssParseResult)
  | { ok: false; error: 'invalid_username' | 'not_found' | 'unavailable' | 'too_large' };

/**
 * Ambil RSS publik Letterboxd. Cuma halaman RSS resmi, bukan scraping profil.
 * Cache 6 jam (Next data cache). Buat verifikasi kode pakai `fresh: true`.
 */
export async function fetchRss(username: string, options: { fresh?: boolean } = {}): Promise<FetchRssResult> {
  const parsed = letterboxdUsername.safeParse(username);
  if (!parsed.success) return { ok: false, error: 'invalid_username' };

  let response: Response;
  try {
    response = await fetch(`https://letterboxd.com/${encodeURIComponent(parsed.data)}/rss/`, {
      headers: { Accept: 'application/rss+xml, application/xml;q=0.9', 'User-Agent': 'MovieBlend/0.1 (RSS reader)' },
      signal: AbortSignal.timeout(10_000),
      ...(options.fresh ? { cache: 'no-store' as const } : { next: { revalidate: SIX_HOURS } }),
    });
  } catch {
    return { ok: false, error: 'unavailable' };
  }

  if (response.status === 404) return { ok: false, error: 'not_found' };
  if (!response.ok) {
    // Letterboxd di belakang Cloudflare: 403 / 429 dari IP server = verifikasi & import RSS gagal buat semua orang.
    logWarn('import.rss.status', new Error(`letterboxd rss ${response.status} (${response.headers.get('server') ?? '?'})`), { status: response.status });
    return { ok: false, error: 'unavailable' };
  }
  const length = Number(response.headers.get('content-length') ?? 0);
  if (length > MAX_RSS_BYTES) return { ok: false, error: 'too_large' };

  const xml = await response.text();
  if (xml.length > MAX_RSS_BYTES) return { ok: false, error: 'too_large' };
  try {
    return { ok: true, ...parseRss(xml) };
  } catch {
    return { ok: false, error: 'unavailable' };
  }
}
