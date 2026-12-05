import { TMDB_GENRES } from '@/lib/tmdb/genres';
import type { FilmRef, I18nRef, RecWhy } from '@/lib/types';

/**
 * Teks halaman hasil Blend dari key i18n + parameter (B4). Fungsi murni: `t` dioper dari komponen, jadi bisa dites
 * tanpa React. Aturannya:
 * - Parameter `genre` selalu slug (lib/tmdb/genres.ts) → diterjemahin lewat `genre.<slug>`.
 * - Kalimat yang nyebut orang ditulis dari sudut pandang yang lagi baca (kamu vs teman Blend-mu).
 */

export type Side = 'a' | 'b';
export type Translate = (key: string, values?: Record<string, string | number>) => string;

const GENRE_SLUGS = new Set(Object.values(TMDB_GENRES));

export interface Viewer {
  you: Side;
  /** Nama tampil per sisi (`@username`, atau "kamu" / "teman Blend-mu" kalau belum verifikasi). */
  names: Record<Side, string>;
}

export const other = (side: Side): Side => (side === 'a' ? 'b' : 'a');

/** Nama tampil: `@username` kalau ada, kalau nggak "Kamu" / "Teman Blend-mu". */
export function displayName(t: Translate, username: string | null | undefined, side: Side, you: Side): string {
  if (username) return `@${username}`;
  return side === you ? t('reveal.you') : t('reveal.mate');
}

/** Slug genre → nama genre. Slug asing ditampilin apa adanya (lebih baik daripada key mentah). */
export function genreLabel(t: Translate, slug: unknown): string {
  if (typeof slug !== 'string') return '';
  return GENRE_SLUGS.has(slug) ? t(`genre.${slug}`) : slug;
}

function withGenre(t: Translate, params: Record<string, string | number> | undefined): Record<string, string | number> {
  const out = { ...(params ?? {}) };
  if ('genre' in out) out.genre = genreLabel(t, out.genre);
  return out;
}

/**
 * Alasan skor (reason.match/differ/fun). `genreSplit` punya `fan` = sisi yang lebih sering nonton genre itu; kalimatnya
 * nyebut yang jarang nonton, dari sudut pandang pembaca: `a` = teman Blend-mu (pakai nama), selain itu = kamu.
 */
export function reasonText(t: Translate, ref: I18nRef, viewer: Viewer): string {
  const params = withGenre(t, ref.params);
  if (ref.key === 'reason.differ.genreSplit') {
    const fan = ref.params?.fan === 'a' || ref.params?.fan === 'b' ? (ref.params.fan as Side) : null;
    const skipper = fan ? other(fan) : viewer.you;
    params.fan = skipper === viewer.you ? 'you' : 'a';
    params.name = viewer.names[skipper];
  }
  return t(ref.key, params);
}

/**
 * Alasan rekomendasi (recWhy.<key>). `oneLoved` ditulis ulang dari sudut pandang pembaca:
 * - pembaca yang belum nonton → "{name} suka banget film ini. Minta dia nunjukin ke kamu"
 * - pembaca yang udah nonton → "Kamu suka banget film ini. Tunjukin ke {other}"
 * Nama dari server boleh kosong (nama disembunyikan / belum verifikasi): diisi dari `viewer.names`.
 * `releaseIn` bawa tanggal ISO, diformat di UI sesuai locale (`formatDate`).
 */
export function recWhyText(
  t: Translate,
  why: RecWhy,
  viewer: Viewer,
  opts: { recommendedTo?: Side; formatDate: (iso: string) => string },
): string {
  const params = withGenre(t, why.params);
  if (why.key === 'oneLoved' && opts.recommendedTo) {
    const to = opts.recommendedTo;
    const from = other(to);
    if (to === viewer.you) return t('recWhy.oneLovedForYou', { name: viewer.names[from] });
    return t('recWhy.oneLovedByYou', { other: viewer.names[to] });
  }
  if (why.key === 'releaseIn' && typeof params.date === 'string') params.date = opts.formatDate(params.date);
  return t(`recWhy.${why.key}`, params);
}

/** Judul tampil di kartu: judul Letterboxd kalau film itu pernah di-log, kalau nggak judul TMDB (docs/recs.md). */
export function filmTitle(film: FilmRef): string {
  return film.letterboxdTitle?.trim() || film.title;
}

/** Tahun 0 = nggak diketahui (lihat PROGRESS). */
export function filmYear(film: FilmRef): number | null {
  return film.year > 0 ? film.year : null;
}

/** Prediksi suka 0..1 → persen bulat 0..100 (buat "{name}: 82% cocok"). */
export function percent(x: number): number {
  if (!Number.isFinite(x)) return 0;
  return Math.round(Math.min(1, Math.max(0, x)) * 100);
}
