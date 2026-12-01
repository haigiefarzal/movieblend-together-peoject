import { z } from 'zod';

/** Kontrak request API import (dipakai server buat validasi, client buat bentuk payload). */

export const MATCH_BATCH = 100;
export const WATCHES_BATCH = 1000;

const name = z.string().trim().min(1).max(300);
const year = z.number().int().min(1870).max(2100).nullable();
const rating = z.number().min(0.5).max(5).multipleOf(0.5);
const isoDate = z.iso.date();

/** /api/import/match: cuma judul + tahun. Rating dan data pribadi lain nggak ikut. */
export const matchRequest = z.object({
  films: z.array(z.object({ name, year }).strict()).min(1).max(MATCH_BATCH),
});

/** /api/import/watches: cuma film_id + rating + tanggal (+ like, jumlah tonton, judul Letterboxd). */
export const watchInput = z
  .object({
    tmdbId: z.number().int().positive(),
    rating: rating.optional(),
    liked: z.boolean().default(false),
    watchedOn: isoDate.optional(),
    watchCount: z.number().int().min(1).max(10_000).default(1),
    letterboxdTitle: name.optional(),
  })
  .strict();

export const watchesRequest = z.object({
  source: z.enum(['zip', 'rss']),
  watches: z.array(watchInput).min(1).max(WATCHES_BATCH),
});

export const rssRequest = z.object({ username: z.string() }).strict();

export type MatchRequest = z.infer<typeof matchRequest>;
export type WatchInput = z.input<typeof watchInput>;
export type WatchesRequest = z.input<typeof watchesRequest>;
