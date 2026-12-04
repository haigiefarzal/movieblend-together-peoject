import type { BlendPageData } from '@/app/[locale]/_lib/blend.server';
import type { BlendListItem } from '@/lib/blend/list.server';
import type { Rec, SharedWatch, Shelves } from '@/lib/types';
import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';

/**
 * Data contoh buat /styleguide/views (QA visual tanpa Supabase). Semua nama & angka karangan; nggak ada data orang asli.
 * Tanggal relatif ke `now` biar "berlaku sampai" selalu masuk akal.
 */
export const loadoutA: PublicLoadout = { ...DEFAULT_LOADOUT, hair: 'curly', outfit: 'hoodie', backdrop: 'neon-marquee' };
export const loadoutB: PublicLoadout = { ...DEFAULT_LOADOUT, hair: 'bob', outfit: 'cardigan', skinTone: '#8D5B3E', backdrop: 'drive-in' };
export const loadoutC: PublicLoadout = { ...DEFAULT_LOADOUT, hair: 'bun', outfit: 'turtleneck', skinTone: '#E8B894', backdrop: 'rooftop-screen' };

const day = 86_400_000;
export const iso = (offsetDays: number) => new Date(Date.now() + offsetDays * day).toISOString();

export const meVerified = {
  username: 'popcornpilot',
  verified: true,
  films: 412,
  signatureColor: '#ED7524',
  region: 'ID',
  timeZone: 'Asia/Jakarta',
  locale: 'en',
  loadout: loadoutA,
  claim: null,
  privacy: { showInLobby: false, shelf: 'private', chat: 'nobody' },
  isAdult: false,
};

export const meNew = {
  ...meVerified,
  username: null,
  verified: false,
  films: 0,
  signatureColor: null,
  region: null,
  timeZone: null,
  locale: null,
  loadout: DEFAULT_LOADOUT,
};

export const blends: BlendListItem[] = [
  {
    id: '00000000-0000-4000-8000-000000000001', you: 'a', status: 'accepted', score: 92, relationship: 'partner',
    createdAt: iso(-3), acceptedAt: iso(-3), expiresAt: iso(4),
    partner: { username: 'reelrosa', signatureColor: '#198294', loadout: loadoutB },
  },
  {
    id: '00000000-0000-4000-8000-000000000002', you: 'b', status: 'accepted', score: 61, relationship: 'bestie',
    createdAt: iso(-9), acceptedAt: iso(-8), expiresAt: iso(-2),
    partner: { username: 'midnightmatinee', signatureColor: '#E2B33C', loadout: loadoutC },
  },
  {
    id: '00000000-0000-4000-8000-000000000003', you: 'a', status: 'accepted', score: 23, relationship: 'rival',
    createdAt: iso(-20), acceptedAt: iso(-19), expiresAt: iso(-13),
    partner: { username: null, signatureColor: null, loadout: DEFAULT_LOADOUT },
  },
  {
    id: '00000000-0000-4000-8000-000000000004', you: 'a', status: 'pending', score: null, relationship: 'family',
    createdAt: iso(-1), acceptedAt: null, expiresAt: iso(6), partner: null,
  },
];

export const TOKEN = 'Fx7kQ2mZpL9vR4tW8yB3nC6dH1jK5sA0eG2uI7oP9qX';

/** Halaman hasil: kamu = B (yang diundang, baru setuju), skor 82 (tier 75–89). */
export const blendPage: BlendPageData = {
  id: '6f1c2b9e-4d3a-4c8e-9b1f-2a7d5e0c3b41',
  you: 'b',
  score: 82,
  relationship: 'bestie',
  result: {
    score: 82.4,
    confidence: 'high',
    sub: { R: 0.78, O: 0.41, D: 0.86 },
    relationship: 'bestie',
    reasons: {
      match: { key: 'reason.match.bothLoved', params: { title: 'Past Lives' } },
      differ: { key: 'reason.differ.biggestFight', params: { title: 'Saltburn', ratingA: 4.5, ratingB: 1.5 } },
      fun: { key: 'reason.fun.sharedCount', params: { count: 37 } },
    },
    personas: { a: 'a24Devotee', b: 'ghibliGuardian', duo: 'festivalDuo' },
  },
  members: {
    a: { name: 'reelrosa', verified: true, signatureColor: '#198294', loadout: loadoutB },
    b: { name: 'popcornpilot', verified: true, signatureColor: '#ED7524', loadout: loadoutA },
  },
  share: {
    public: false,
    hideRatings: true,
    hideUsernames: false,
    yours: { public: false, hideRatings: true, hideUsernames: false },
    partnerPublic: true,
  },
};

/* ---------- Rak contoh (judul & sinopsis karangan; poster = path palsu, dicegat waktu screenshot) ---------- */

const dateOnly = (offsetDays: number) => iso(offsetDays).slice(0, 10);
const lb = (id: number) => `https://letterboxd.com/tmdb/${id}`;

function rec(
  id: number,
  title: string,
  year: number,
  synopsis: string,
  forA: number,
  forB: number,
  why: Rec['why'],
  extra: Partial<Rec> = {},
): Rec {
  return {
    film: { tmdbId: id, title, year, posterPath: `/mb-fixture-${id}.jpg` },
    synopsis,
    runtime: 95 + (id % 5) * 11,
    director: 'Fixture Director',
    genreIds: [18],
    forA,
    forB,
    together: 0.6 * Math.min(forA, forB) + 0.4 * ((forA + forB) / 2),
    why,
    letterboxdUrl: lb(id),
    byRegion: [
      { region: 'ID', releaseDate: `${year}-03-14`, providers: id % 3 ? ['Netflix'] : ['MUBI', 'Prime Video'] },
      { region: 'US', releaseDate: `${year}-02-02`, providers: id % 2 ? ['Max', 'Criterion Channel'] : [] },
    ],
    ...extra,
  };
}

export const blendShelves: Shelves = {
  watchTogether: [
    rec(9101, 'Lanterns Over the Harbor', 2023, 'Two ferry workers trade night shifts and, slowly, the stories they never tell anyone else.', 0.91, 0.86, { key: 'sharedFavorite', params: { title: 'Past Lives' } }),
    rec(9102, 'The Quiet Projectionist', 2022, 'A small-town cinema plays its last reel, and the man in the booth refuses to let the lights go down.', 0.84, 0.88, { key: 'sharedGenre', params: { genre: 'drama' } }),
    rec(9103, 'Monsoon Postcards', 2024, 'A grandmother mails her granddaughter one postcard a week for a year. The last one never arrives.', 0.82, 0.8, { key: 'sharedDirector', params: { director: 'Mira Santoso' } }),
    rec(9104, 'Static Bloom', 2021, 'A radio host starts getting calls from listeners who all describe the same dream.', 0.79, 0.83, { key: 'similarTo', params: { title: 'Aftersun' } }),
    rec(9105, 'Second Breakfast in Bandung', 2023, 'Three old friends, one rainy weekend, and a recipe nobody can quite remember.', 0.88, 0.71, { key: 'sharedGenre', params: { genre: 'comedy' } }),
    rec(9106, 'Paper Moons, Neon Tides', 2020, 'An animator and a fisherman build a festival float together in a town that has forgotten how to celebrate.', 0.74, 0.81, { key: 'safePick' }),
  ],
  oneHasSeen: [
    rec(9201, 'Afterglow Motel', 2019, 'A road trip stalls at a desert motel where every guest is waiting for someone.', 0.62, 0.84, { key: 'oneLoved', params: { name: 'reelrosa', other: 'popcornpilot' } }, { recommendedTo: 'b' }),
    rec(9202, 'The Long Intermission', 2018, 'During a power cut, an audience stuck in a cinema starts telling the ending they wish they had seen.', 0.6, 0.79, { key: 'oneLoved', params: { name: 'reelrosa', other: 'popcornpilot' } }, { recommendedTo: 'b' }),
    rec(9203, 'Kites for the Lighthouse', 2022, 'A boy who cannot swim decides to fly a kite all the way to the island lighthouse.', 0.81, 0.58, { key: 'oneLoved', params: { name: '', other: '' } }, { recommendedTo: 'a' }),
  ],
  comingSoon: [
    rec(9301, 'Velvet Departure', 2027, 'A retired stunt double gets one last call for a film that may not exist.', 0.77, 0.74, { key: 'releaseIn', params: { date: dateOnly(12) } }, {
      byRegion: [
        { region: 'ID', releaseDate: dateOnly(19) },
        { region: 'US', releaseDate: dateOnly(12) },
      ],
    }),
    rec(9302, 'Field Guide to Leaving', 2027, 'Two siblings clear out the family house and find a map their father never finished.', 0.72, 0.8, { key: 'releaseIn', params: { date: dateOnly(26) } }, {
      byRegion: [
        { region: 'ID', releaseDate: dateOnly(33) },
        { region: 'US', releaseDate: dateOnly(26) },
      ],
    }),
  ],
  seenTogether: ([
    ['Saltburn', 2023, 4.5, 1.5, 'biggest-fight'],
    ['Past Lives', 2023, 5, 5, 'in-sync'],
    ['Perfect Days', 2023, 4.5, 4, 'telepathy'],
    ['Aftersun', 2022, 4.5, 4.5, 'in-sync'],
    ['The Holdovers', 2023, 4, 4.5, undefined],
    ['Fallen Leaves', 2023, 4, 3.5, undefined],
    ['Decision to Leave', 2022, 4.5, 3.5, undefined],
    ['Anatomy of a Fall', 2023, 4, 4, 'in-sync'],
    ['Godland', 2022, 3.5, 3, undefined],
    ['Close', 2022, 4, undefined, undefined],
    ['Return to Seoul', 2022, 3.5, 4, undefined],
    ['Tár', 2022, 3, 4, undefined],
    ['The Zone of Interest', 2023, 4, 3.5, undefined],
    ['Poor Things', 2023, 3.5, 2.5, undefined],
    ['May December', 2023, 3, 3.5, undefined],
    ['Monster', 2023, 4.5, 4, undefined],
  ] as const).map(([title, year, ratingA, ratingB, badge], i): SharedWatch => ({
    film: { tmdbId: 9400 + i, title, year, posterPath: `/mb-fixture-${9400 + i}.jpg` },
    ratingA,
    ratingB,
    badge,
  })),
};

export const emptyShelves: Shelves = { watchTogether: [], oneHasSeen: [], comingSoon: [], seenTogether: [] };
