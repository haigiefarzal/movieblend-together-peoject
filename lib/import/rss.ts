import { XMLParser } from 'fast-xml-parser';
import { z } from 'zod';
import type { Watch } from '@/lib/types';
import { parseIsoDate, parseRating, parseYear } from './types';

/**
 * Parser RSS publik Letterboxd (letterboxd.com/<username>/rss/): sekitar 50 entri diary terbaru + list terbaru.
 * Murni (tanpa jaringan) biar bisa dites; yang fetch ada di rss.server.ts.
 */

/** Username Letterboxd: huruf, angka, underscore. */
export const letterboxdUsername = z
  .string()
  .trim()
  .regex(/^[A-Za-z0-9_]{1,30}$/, 'invalid_username');

export interface RssList {
  title: string;
  link?: string;
}

export interface RssParseResult {
  watches: Watch[];
  lists: RssList[];
  skipped: number; // entri tanpa TMDB ID film (mis. serial TV) atau data rusak
}

const parser = new XMLParser({
  ignoreAttributes: true,
  parseTagValue: false, // semua string; konversi angka kita yang atur
  trimValues: true,
  isArray: (name) => name === 'item',
  processEntities: true,
});

type RssItem = Record<string, unknown>;

const text = (value: unknown): string | undefined => {
  if (value === undefined || value === null) return undefined;
  const s = String(typeof value === 'object' && value && '#text' in value ? (value as { '#text': unknown })['#text'] : value).trim();
  return s.length ? s : undefined;
};

function isListItem(item: RssItem): boolean {
  const guid = text(item.guid) ?? '';
  const link = text(item.link) ?? '';
  return guid.startsWith('letterboxd-list-') || /\/list\/[^/]+\/?$/.test(link);
}

export function parseRss(xml: string): RssParseResult {
  const doc = parser.parse(xml) as { rss?: { channel?: { item?: RssItem[] } } };
  const items = doc.rss?.channel?.item ?? [];
  const byFilm = new Map<number, Watch>();
  const lists: RssList[] = [];
  let skipped = 0;

  for (const item of items) {
    if (isListItem(item)) {
      const title = text(item.title);
      if (title) lists.push({ title, link: text(item.link) });
      continue;
    }

    const tmdbId = Number.parseInt(text(item['tmdb:movieId']) ?? '', 10);
    const title = text(item['letterboxd:filmTitle']);
    if (!Number.isInteger(tmdbId) || tmdbId <= 0 || !title) {
      skipped++;
      continue;
    }

    const year = parseYear(text(item['letterboxd:filmYear']));
    const rating = parseRating(text(item['letterboxd:memberRating']));
    const liked = text(item['letterboxd:memberLike'])?.toLowerCase() === 'yes';
    const watchedOn = parseIsoDate(text(item['letterboxd:watchedDate']));

    const existing = byFilm.get(tmdbId);
    if (!existing) {
      byFilm.set(tmdbId, {
        film: { tmdbId, title, year: year ?? 0, letterboxdTitle: title },
        rating,
        liked,
        watchedOn,
      });
      continue;
    }
    existing.liked = Boolean(existing.liked) || liked;
    // Entri paling baru menang buat tanggal dan rating.
    if (watchedOn && (!existing.watchedOn || watchedOn > existing.watchedOn)) {
      existing.watchedOn = watchedOn;
      if (rating !== undefined) existing.rating = rating;
    } else if (existing.rating === undefined && rating !== undefined) {
      existing.rating = rating;
    }
  }

  return { watches: [...byFilm.values()], lists, skipped };
}
