import type { DuoPersonaKey, PersonaKey } from '@/lib/types';
import { HORROR } from '@/lib/tmdb/genres';
import type { EngineProfile, FilmCatalog } from './types';

/** Studio TMDB (company id). */
export const STUDIO = { ghibli: 10342, a24: 41077 } as const;

const RULES = { ghibliMin: 4, a24Min: 6, horrorShare: 0.25, festivalShare: 0.35, festivalMaxVotes: 5000 } as const;

function films(profile: EngineProfile, catalog: FilmCatalog) {
  return profile.watches.map((w) => catalog.get(w.tmdbId)).filter((f) => f !== undefined);
}

/** Persona satu orang (docs/engine.md). Urutan = prioritas. */
export function personaOf(profile: EngineProfile, catalog: FilmCatalog): PersonaKey {
  const list = films(profile, catalog);
  if (!list.length) return 'eclectic';
  const count = (pred: (f: (typeof list)[number]) => boolean) => list.filter(pred).length;
  if (count((f) => f.companyIds.includes(STUDIO.ghibli)) >= RULES.ghibliMin) return 'ghibliGuardian';
  if (count((f) => f.companyIds.includes(STUDIO.a24)) >= RULES.a24Min) return 'a24Devotee';
  if (count((f) => f.genreIds.includes(HORROR)) / list.length >= RULES.horrorShare) return 'horrorGremlin';
  return 'eclectic';
}

function festivalShare(profile: EngineProfile, catalog: FilmCatalog): number {
  const list = films(profile, catalog);
  if (!list.length) return 0;
  const festival = list.filter((f) => f.language && f.language !== 'en' && (f.voteCount ?? 0) < RULES.festivalMaxVotes);
  return festival.length / list.length;
}

export function computePersonas(a: EngineProfile, b: EngineProfile, catalog: FilmCatalog) {
  const pa = personaOf(a, catalog);
  const pb = personaOf(b, catalog);
  let duo: DuoPersonaKey = 'eclectic';
  if (festivalShare(a, catalog) >= RULES.festivalShare && festivalShare(b, catalog) >= RULES.festivalShare) duo = 'festivalDuo';
  else if (pa === pb && pa !== 'eclectic') duo = 'same';
  return { a: pa, b: pb, duo };
}
