import type { Rec, Shelves } from '@/lib/types';

/**
 * Kartu rekomendasi tanpa poster nggak boleh tampil (docs/recs.md). Server A3 udah ngebuang, tapi data rak datang dari
 * jaringan/cache, jadi client nyaring lagi SEKALI di <BlendLive> sebelum dipakai rak, hitungan rak, dan cerita.
 * `seenTogether` bukan kartu rekomendasi (film yang udah ditonton berdua), jadi dibiarkan; barisnya punya cadangan poster.
 */
export const hasPoster = (r: Pick<Rec, 'film'>): boolean => typeof r.film?.posterPath === 'string' && r.film.posterPath.trim().length > 0;

export function withPosters(s: Shelves): Shelves {
  return {
    ...s,
    watchTogether: s.watchTogether.filter(hasPoster),
    oneHasSeen: s.oneHasSeen.filter(hasPoster),
    comingSoon: s.comingSoon.filter(hasPoster),
  };
}
