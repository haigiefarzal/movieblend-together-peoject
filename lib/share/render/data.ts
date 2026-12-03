import { createTranslator } from 'next-intl';
import { tierLabelKey } from '@/lib/engine/tier';
import { motifFor, type Motif } from '@/lib/share/templates/sprites';
import { genreSlug } from '@/lib/tmdb/genres';
import type { StoredBlend } from '@/lib/blend/types';
import type { Shelves } from '@/lib/types';
import { BRAND_GRADIENT, SHARE_FORMATS, type ShareFormat } from './formats';

/**
 * Data kartu share: semua teks udah diterjemahin (messages/<locale>.json), angka udah dibulatkan.
 * Privasi: kartu NGGAK PERNAH bawa rating detail (alasan "biggestFight" yang berisi rating nggak dipakai),
 * dan username disembunyikan kalau anggota minta.
 */
export interface ShareCardData {
  format: ShareFormat;
  width: number;
  height: number;
  scale: number;
  score: number; // dibulatkan, sama dengan yang tampil di halaman
  tierLabel: string;
  relationshipLabel: string;
  duoPersona: string;
  funLine: string | null;
  names: { a: string | null; b: string | null };
  colors: { a: string; b: string };
  posters: string[]; // URL poster TMDB (maks 3, dari "Tonton Bareng", urut togetherScore)
  shelfLabel: string; // judul rak "Tonton Bareng" (messages: shelf.watchTogether)
  posterCredit: string; // atribusi TMDB kecil, tampil kalau ada poster
  siteHost: string | null; // domain situs di pojok kanan bawah, dari NEXT_PUBLIC_SITE_URL
  motif: Motif; // sprite pixel kartu, ikut genre film #1 Tonton Bareng (lihat motifFor)
}

type Messages = Record<string, unknown>;

const HEX = /^#[0-9A-Fa-f]{6}$/;
const POSTER_PATH = /^\/[A-Za-z0-9_.-]+$/;
const POSTER = (path: string) => `https://image.tmdb.org/t/p/w342${path}`;

function siteHost(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const host = new URL(url).host;
    return host.startsWith('localhost') ? null : host.replace(/^www\./, '');
  } catch {
    return null;
  }
}

export function shareCardData(input: {
  blend: StoredBlend;
  shelves: Shelves | null;
  usernames: { a: string | null; b: string | null };
  signatureColors?: { a?: string | null; b?: string | null };
  format: ShareFormat;
  scale: number;
  locale: string;
  messages: Messages;
  siteUrl?: string;
}): ShareCardData | null {
  const { blend } = input;
  if (!blend.result || !blend.relationship) return null;
  const t = createTranslator({ locale: input.locale, messages: input.messages });
  const score = Math.min(100, Math.max(0, Math.round(blend.result.score)));
  const { personas, reasons } = blend.result;
  const persona = (k: string) => t(`persona.${k}` as never);
  const duoPersona = personas.duo === 'same' ? t('duoPersona.same' as never, { persona: persona(personas.a) } as never) : t(`duoPersona.${personas.duo}` as never);
  const fun = reasons.fun.key === 'reason.fun.telepathy' || reasons.fun.key === 'reason.fun.rareOverlap' || reasons.fun.key === 'reason.fun.sharedCount' ? t(reasons.fun.key as never, (reasons.fun.params ?? {}) as never) : null;
  const colors = {
    a: input.signatureColors?.a && HEX.test(input.signatureColors.a) ? input.signatureColors.a : BRAND_GRADIENT.a,
    b: input.signatureColors?.b && HEX.test(input.signatureColors.b) ? input.signatureColors.b : BRAND_GRADIENT.b,
  };
  const { width, height } = SHARE_FORMATS[input.format];
  // Film yang tampil = 3 teratas "Tonton Bareng" yang posternya valid; motif ikut film paling depan.
  const shown = (input.shelves?.watchTogether ?? []).filter((r) => typeof r.film.posterPath === 'string' && POSTER_PATH.test(r.film.posterPath)).slice(0, 3);
  const first = shown[0];
  const sharedGenre = reasons.match.key === 'reason.match.sharedGenre' ? reasons.match.params?.genre : undefined;
  const motif = motifFor({
    filmGenres: first?.genreIds?.map(genreSlug).filter((g): g is string => Boolean(g)),
    sharedGenre: typeof sharedGenre === 'string' ? sharedGenre : null,
    personas: [personas.a, personas.b, personas.duo],
  });
  return {
    format: input.format,
    width,
    height,
    scale: input.scale,
    score,
    tierLabel: t(tierLabelKey(score, blend.relationship) as never),
    relationshipLabel: t(`relationship.${blend.relationship}` as never),
    duoPersona,
    funLine: fun,
    names: blend.share.hideUsernames ? { a: null, b: null } : input.usernames,
    colors,
    posters: shown.map((r) => POSTER(r.film.posterPath)),
    shelfLabel: t('shelf.watchTogether' as never),
    posterCredit: t('share.posterCredit' as never),
    siteHost: siteHost(input.siteUrl),
    motif,
  };
}
