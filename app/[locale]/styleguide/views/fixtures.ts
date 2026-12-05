import type { BlendPageData } from '@/app/[locale]/_lib/blend.server';
import type { BlendListItem } from '@/lib/blend/list.server';
import type { Rec, SharedWatch, Shelves } from '@/lib/types';
import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';
import { toWardrobeItems, type CoinPack, type RawWardrobeItem } from '@/components/identity/wardrobe';
import { costumeTrial } from '@/lib/items/trial';
import type { DiaryFilm } from '@/lib/films/diary';
import type { FilmDetail } from '@/lib/films/diary.server';
import type { TasteNeighbor } from '@/lib/films/social.server';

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
  zip: { films: 398, importedAt: iso(-2) as string | null },
  signatureColor: '#ED7524',
  region: 'ID',
  timeZone: 'Asia/Jakarta',
  locale: 'en',
  loadout: loadoutA,
  claim: null,
  privacy: { showInLobby: false, shelf: 'private', chat: 'nobody' },
  isAdult: false,
  ageConfirmed: false,
  birthYear: null as number | null,
};

export const meNew = {
  ...meVerified,
  username: null,
  verified: false,
  films: 0,
  zip: { films: 0, importedAt: null },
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

// ---------- Ruang Ganti + profil publik (B5/B6) ----------

type SeedRow = [slug: string, kind: string, rarity: string, source: string, extra?: { socket?: string; unlock?: [string, number]; frame?: boolean; premium?: boolean }];
/** Sama dengan supabase/migrations/20261209000001_items_seed.sql (+ satu item premium contoh buat B6). */
const SEED: SeedRow[] = [
  ['default', 'hair', 'common', 'starter'], ['bob', 'hair', 'common', 'starter'], ['curly', 'hair', 'common', 'starter'],
  ['buzz', 'hair', 'common', 'starter'], ['long', 'hair', 'common', 'starter'], ['bun', 'hair', 'common', 'starter'],
  ['default-outfit', 'outfit', 'common', 'starter'], ['hoodie', 'outfit', 'common', 'starter'], ['cardigan', 'outfit', 'common', 'starter'],
  ['denim-jacket', 'outfit', 'common', 'starter'], ['turtleneck', 'outfit', 'common', 'starter'], ['overalls', 'outfit', 'common', 'starter'],
  ['idle', 'pose', 'common', 'starter'], ['thinker', 'pose', 'common', 'starter'], ['popcorn-hold', 'pose', 'common', 'starter'],
  ['cinema-seats', 'backdrop', 'common', 'starter'], ['drive-in', 'backdrop', 'common', 'starter'],
  ['neon-marquee', 'backdrop', 'common', 'starter'], ['rooftop-screen', 'backdrop', 'common', 'starter'],
  ['film-strip', 'decoration', 'common', 'starter', { frame: true }], ['popcorn-spill', 'decoration', 'common', 'starter', { frame: true }],
  ['marquee-lights', 'decoration', 'common', 'starter', { frame: true }], ['projector-glow', 'decoration', 'common', 'starter', { frame: true }],
  ['horror-gremlin-hoodie', 'outfit', 'rare', 'taste', { unlock: ['genre:27:watched', 50] }],
  ['critic-eye-glasses', 'accessory', 'rare', 'taste', { socket: 'face', unlock: ['rating4plus:count', 100] }],
  ['marathoner-eyes', 'accessory', 'epic', 'taste', { socket: 'face', unlock: ['week:watched:max', 10] }],
  ['time-traveler-hourglass', 'accessory', 'rare', 'taste', { socket: 'handR', unlock: ['decades:distinct', 5] }],
  ['animator-sketchbook', 'accessory', 'rare', 'taste', { socket: 'handL', unlock: ['genre:16:watched', 30] }],
  ['rose-petals', 'aura', 'rare', 'taste', { unlock: ['genre:10749:watched', 30] }],
  ['torn-ticket', 'decoration', 'epic', 'duo', { frame: true }],
  ['velvet-curtain', 'decoration', 'epic', 'premium', { premium: true }],
];

const itemId = (i: number) => `00000000-0000-4000-9000-${String(i + 1).padStart(12, '0')}`;

type FilmRow = [slug: string, kind: string, rarity: string, socket: string, priceCoins: number, film: string, tmdbId: number];
/** Sama dengan supabase/migrations/20261216000001_film_costumes.sql (tes ngecek). */
export const FILM_SEED: FilmRow[] = [
  ['tyler-durden-fight-club', 'outfit', 'epic', 'outfit', 200, 'fight-club', 550],
  ['the-narrator-fight-club', 'outfit', 'rare', 'outfit', 120, 'fight-club', 550],
  ['marla-singer-fight-club', 'outfit', 'rare', 'outfit', 120, 'fight-club', 550],
  ['soap-bar-fight-club', 'accessory', 'common', 'handR', 80, 'fight-club', 550],
  ['olive-hoover-little-miss-sunshine', 'outfit', 'epic', 'outfit', 200, 'little-miss-sunshine', 773],
  ['olive-glasses-little-miss-sunshine', 'accessory', 'common', 'face', 80, 'little-miss-sunshine', 773],
  ['dwayne-hoover-little-miss-sunshine', 'outfit', 'rare', 'outfit', 120, 'little-miss-sunshine', 773],
  ['hoover-bus-little-miss-sunshine', 'backdrop', 'epic', 'backdrop', 200, 'little-miss-sunshine', 773],
  ['superman-justice-league', 'outfit', 'epic', 'outfit', 200, 'justice-league', 141052],
  ['batman-justice-league', 'outfit', 'legendary', 'outfit', 300, 'justice-league', 141052],
  ['wonder-woman-justice-league', 'outfit', 'epic', 'outfit', 200, 'justice-league', 141052],
  ['wonder-tiara-justice-league', 'accessory', 'rare', 'head', 120, 'justice-league', 141052],
  ['the-flash-justice-league', 'outfit', 'epic', 'outfit', 200, 'justice-league', 141052],
  ['aquaman-justice-league', 'outfit', 'rare', 'outfit', 120, 'justice-league', 141052],
  ['cyborg-justice-league', 'outfit', 'epic', 'outfit', 200, 'justice-league', 141052],
  ['miles-morales-into-the-spider-verse', 'outfit', 'epic', 'outfit', 200, 'into-the-spider-verse', 324857],
  ['arthur-fleck-joker', 'outfit', 'epic', 'outfit', 200, 'joker', 475557],
  ['iron-man-avengers', 'outfit', 'legendary', 'outfit', 300, 'avengers', 24428],
  ['thor-hammer-avengers', 'accessory', 'epic', 'handR', 200, 'avengers', 24428],
  ['black-panther-black-panther', 'outfit', 'epic', 'outfit', 200, 'black-panther', 284054],
  ['the-dude-the-big-lebowski', 'outfit', 'rare', 'outfit', 120, 'the-big-lebowski', 115],
  ['mia-wallace-pulp-fiction', 'outfit', 'epic', 'outfit', 200, 'pulp-fiction', 680],
  ['vincent-vega-pulp-fiction', 'outfit', 'rare', 'outfit', 120, 'pulp-fiction', 680],
  ['travis-bickle-taxi-driver', 'outfit', 'rare', 'outfit', 120, 'taxi-driver', 103],
  ['alex-delarge-a-clockwork-orange', 'outfit', 'epic', 'outfit', 200, 'a-clockwork-orange', 185],
  ['alex-bowler-a-clockwork-orange', 'accessory', 'common', 'head', 80, 'a-clockwork-orange', 185],
  ['margot-tenenbaum-the-royal-tenenbaums', 'outfit', 'rare', 'outfit', 120, 'the-royal-tenenbaums', 9428],
  ['steve-zissou-the-life-aquatic', 'outfit', 'rare', 'outfit', 120, 'the-life-aquatic', 421],
  ['zissou-beanie-the-life-aquatic', 'accessory', 'common', 'head', 80, 'the-life-aquatic', 421],
  ['holly-golightly-breakfast-at-tiffanys', 'outfit', 'epic', 'outfit', 200, 'breakfast-at-tiffanys', 164],
  ['holly-sunglasses-breakfast-at-tiffanys', 'accessory', 'common', 'face', 80, 'breakfast-at-tiffanys', 164],
  ['driver-drive', 'outfit', 'rare', 'outfit', 120, 'drive', 64690],
  ['neo-the-matrix', 'outfit', 'epic', 'outfit', 200, 'the-matrix', 603],
  ['neo-sunglasses-the-matrix', 'accessory', 'common', 'face', 80, 'the-matrix', 603],
  ['beatrix-kiddo-kill-bill', 'outfit', 'epic', 'outfit', 200, 'kill-bill', 24],
  ['beatrix-katana-kill-bill', 'accessory', 'rare', 'back', 120, 'kill-bill', 24],
  ['ellen-ripley-alien', 'outfit', 'rare', 'outfit', 120, 'alien', 348],
  ['mia-dolan-la-la-land', 'outfit', 'rare', 'outfit', 120, 'la-la-land', 313369],
  ['chihiro-spirited-away', 'outfit', 'epic', 'outfit', 200, 'spirited-away', 129],
  ['jack-torrance-the-shining', 'outfit', 'rare', 'outfit', 120, 'the-shining', 694],
  ['jack-axe-the-shining', 'accessory', 'rare', 'handR', 120, 'the-shining', 694],
];
const filmItemId = (i: number) => `00000000-0000-4000-9100-${String(i + 1).padStart(12, '0')}`;

/** Kostum film contoh: `owned` = slug yang udah dibeli; `trialActive` = masih trial (semua bisa dipakai). */
export function filmRaw(owned: readonly string[], trialActive: boolean): RawWardrobeItem[] {
  return FILM_SEED.map(([slug, kind, rarity, socket, priceCoins, film, tmdbId], i) => {
    const has = owned.includes(slug);
    return {
      id: filmItemId(i),
      slug,
      kind,
      rarity,
      source: 'shop',
      premium: false,
      frame2d: null,
      rig2d: { socket, value: slug },
      unlock: null,
      owned: has,
      wearable: has || trialActive,
      acquiredAt: has ? iso(-3) : null,
      progress: null,
      priceCoins,
      collection: 'film',
      film,
      tmdbId,
    };
  });
}

/** Katalog contoh: `owned` = slug item selera/duo/premium yang udah dimiliki, `progress` = [sekarang] per slug. */
export function wardrobeRaw(owned: readonly string[], progress: Record<string, number>): RawWardrobeItem[] {
  return SEED.map(([slug, kind, rarity, source, extra = {}], i) => {
    const has = source === 'starter' || owned.includes(slug);
    const target = extra.unlock?.[1];
    const current = progress[slug] ?? 0;
    return {
      id: itemId(i),
      slug,
      kind,
      rarity,
      source: source === 'premium' ? 'shop' : source,
      premium: Boolean(extra.premium),
      frame2d: extra.frame ? { animated: `/items/frames/${slug}.webp`, still: `/items/frames/${slug}-still.webp` } : null,
      rig2d: { socket: extra.socket ?? kind, value: slug },
      unlock: extra.unlock ? { rule: extra.unlock[0], target: extra.unlock[1] } : null,
      owned: has,
      acquiredAt: has && source !== 'starter' ? iso(-12) : null,
      progress: target ? { current: has ? Math.max(current, target) : current, target, remaining: has ? 0 : Math.max(0, target - current) } : null,
    };
  });
}

export const wardrobeLoadout: PublicLoadout = {
  ...loadoutA,
  decoration: 'film-strip',
  equipped: { face: 'critic-eye-glasses', aura: 'rose-petals' },
};

export const wardrobeItems = toWardrobeItems(
  wardrobeRaw(['critic-eye-glasses', 'rose-petals'], { 'horror-gremlin-hoodie': 38, 'marathoner-eyes': 6, 'time-traveler-hourglass': 4, 'animator-sketchbook': 9 }),
  [{ sku: 'velvet-curtain', itemId: itemId(SEED.findIndex((s) => s[0] === 'velvet-curtain')), priceCents: 299, currency: 'USD' }],
);

export const wardrobeItemsNew = toWardrobeItems([...wardrobeRaw([], {}), ...filmRaw([], true)]);

// ---------- Kostum film: trial + koin ----------

export const coinPacksFixture: CoinPack[] = [
  { sku: 'coins-300', coins: 300, priceCents: 499, currency: 'USD' },
  { sku: 'coins-650', coins: 650, priceCents: 999, currency: 'USD' },
  { sku: 'coins-1400', coins: 1400, priceCents: 1999, currency: 'USD' },
];

const wardrobeBase = wardrobeRaw(['critic-eye-glasses', 'rose-petals'], { 'horror-gremlin-hoodie': 38, 'marathoner-eyes': 6 });

/** Trial jalan (hari ke-5 dari 14), belum beli apa-apa, lagi make Superman. */
export const filmTrial = {
  items: toWardrobeItems([...wardrobeBase, ...filmRaw([], true)]),
  loadout: { ...wardrobeLoadout, outfit: 'superman-justice-league', equipped: {} } satisfies PublicLoadout,
  coins: 350,
  trial: costumeTrial(iso(9.5)),
};

/** Trial habis: Tyler + sabun udah dibeli, saldo tinggal 80. */
export const filmEnded = {
  items: toWardrobeItems([...wardrobeBase, ...filmRaw(['tyler-durden-fight-club', 'soap-bar-fight-club'], false)]),
  loadout: { ...wardrobeLoadout, outfit: 'tyler-durden-fight-club', equipped: { handR: 'soap-bar-fight-club' } } satisfies PublicLoadout,
  coins: 80,
  trial: costumeTrial(iso(-6)),
};

export const profileFixture = {
  username: 'popcornpilot',
  verified: true,
  signatureColor: '#ED7524',
  loadout: { ...wardrobeLoadout, pose: 'popcorn-hold' },
  persona: 'ghibliGuardian' as const,
  top4: [
    { tmdbId: 9001, title: 'Lanterns Over the Harbor', year: 2023, letterboxdTitle: 'Lanterns Over the Harbor', posterPath: '/mb-fixture-9001.jpg' },
    { tmdbId: 9002, title: 'The Quiet Projectionist', year: 2021, letterboxdTitle: 'The Quiet Projectionist', posterPath: '/mb-fixture-9002.jpg' },
    { tmdbId: 9003, title: 'Kites for the Lighthouse', year: 2022, letterboxdTitle: 'Kites for the Lighthouse', posterPath: '/mb-fixture-9003.jpg' },
    { tmdbId: 9004, title: 'Afterglow Motel', year: 2019, letterboxdTitle: 'Afterglow Motel', posterPath: '/mb-fixture-9004.jpg' },
  ],
};

export const profileBadges = [
  { slug: 'critic-eye-glasses', rarity: 'rare' as const, source: 'taste' as const },
  { slug: 'rose-petals', rarity: 'rare' as const, source: 'taste' as const },
];

// ---------------------------------------------------------------------------
// Film Saya + Juga nonton. Poster sengaja null (kotak judul): fixture nggak pakai poster TMDB asli.
const DIARY_TITLES = [
  'Lanterns Over the Harbor',
  'The Quiet Projectionist',
  'Kites for the Lighthouse',
  'Afterglow Motel',
  'Monsoon Matinee',
  'A Ticket for Two',
  'Static on Channel Nine',
  'The Last Drive-In',
  'Paper Moons',
  'Ferris Wheel at Dawn',
];

export const diaryFixture: DiaryFilm[] = Array.from({ length: 96 }, (_, i) => ({
  tmdbId: 9100 + i,
  title: `${DIARY_TITLES[i % DIARY_TITLES.length]}${i >= DIARY_TITLES.length ? ` ${Math.floor(i / DIARY_TITLES.length) + 1}` : ''}`,
  year: 1980 + ((i * 7) % 46),
  posterPath: null,
  rating: i % 6 === 5 ? null : (((i * 3) % 10) + 1) / 2,
  liked: i % 3 === 0,
  watchedOn: i % 9 === 8 ? null : iso(-i * 3).slice(0, 10),
  watchCount: i % 7 === 0 ? 2 : 1,
  addedAt: iso(-i),
}));

export const neighborsFixture: TasteNeighbor[] = [
  { username: 'reelrosa', signatureColor: '#198294', loadout: loadoutB, shared: 42, films: [] },
  { username: 'ghibligeek', signatureColor: '#A12A7B', loadout: loadoutA, shared: 17, films: [] },
  { username: 'nightowl_noir', signatureColor: null, loadout: DEFAULT_LOADOUT, shared: 3, films: [] },
];

export const filmDetailFixture: FilmDetail = {
  tmdbId: 9001,
  title: 'Lanterns Over the Harbor',
  originalTitle: 'Lentera di Pelabuhan',
  originalLanguage: 'id',
  year: 2023,
  posterPath: null,
  genreIds: [18, 10749],
  directors: ['Sari Wulandari', 'Kenji Mori'],
  countries: ['ID', 'JP'],
  runtime: 112,
  voteAverage: 7.6,
  voteCount: 1834,
  overview:
    'A night-shift projectionist and a harbor ferry pilot keep missing each other by one reel, until a power cut leaves the whole town watching the same film by lantern light.',
  watch: { rating: 4.5, liked: true, watchedOn: '2026-11-28', watchCount: 2 },
};

export const alsoFixture = {
  people: neighborsFixture.map((n) => ({ username: n.username, signatureColor: n.signatureColor, loadout: n.loadout })),
  total: 5,
};
