import type { TmdbReleaseDates, TmdbWatchProviders } from '@/lib/tmdb/client';

/** Jenis rilis TMDB: 2 bioskop terbatas, 3 bioskop, 4 digital. Bioskop didahulukan (docs/recs.md). */
const THEATRICAL = new Set([2, 3]);
const DIGITAL = 4;

/** Tanggal rilis mendatang per region: bioskop dulu, kalau nggak ada pakai digital. Cuma yang setelah `today`. */
export function upcomingRelease(dates: TmdbReleaseDates, region: string, today: string): string | undefined {
  const entry = dates.find((d) => d.iso_3166_1 === region);
  if (!entry) return undefined;
  const future = (types: (t: number) => boolean) =>
    entry.release_dates
      .filter((r) => types(r.type))
      .map((r) => r.release_date.slice(0, 10))
      .filter((d) => d > today)
      .sort()[0];
  return future((t) => THEATRICAL.has(t)) ?? future((t) => t === DIGITAL);
}

/** Platform langganan/gratis per region (sumber JustWatch). */
export function regionProviders(providers: TmdbWatchProviders, region: string): string[] | undefined {
  const r = providers[region];
  if (!r) return undefined;
  const names = [...(r.flatrate ?? []), ...(r.free ?? []), ...(r.ads ?? [])].map((p) => p.provider_name);
  return names.length ? [...new Set(names)] : undefined;
}

/** Region profil (ISO 3166-1). Kosong -> ambil dari locale (id-ID -> ID); masih kosong -> US (default TMDB). */
export function profileRegion(region: string | null | undefined, locale?: string | null): string {
  if (region && /^[A-Z]{2}$/.test(region)) return region;
  const fromLocale = locale?.match(/-([A-Za-z]{2})$/)?.[1]?.toUpperCase();
  return fromLocale ?? 'US';
}
