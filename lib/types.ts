// Kontrak data MovieBlend. Diubah cuma lewat PR yang disetujui dua orang.
// Nama tier & teks UI TIDAK ditulis di sini: lihat lib/engine/tier.ts dan messages/<locale>.json.

/* ---------- Dasar ---------- */

export type Source = 'rss' | 'zip';
export type Relationship = 'bestie' | 'partner' | 'rival' | 'family';

/** Tier skor. Label tampilannya dari tierLabelKey(score, relationship). */
export type Tier = 'cinephile' | 'popcorn-buddies' | 'movie-pals' | 'wrong-theater' | 'walkout';

export interface FilmRef {
  tmdbId: number;
  title: string;
  year: number;
  letterboxdTitle?: string;
  posterPath?: string;
}

export interface Watch {
  film: FilmRef;
  rating?: number; // 0.5 - 5
  liked?: boolean;
  watchedOn?: string; // ISO date
}

export interface Privacy {
  showInLobby: boolean; // default false; di bawah 18 tahun dipaksa emote-only
  shelf: 'public' | 'mutuals' | 'private'; // Rak Film
  chat: 'mutuals' | 'requests' | 'nobody';
}

export interface Profile {
  id: string;
  username: string;
  source: Source;
  verified: boolean;
  region: string; // ISO 3166-1, mis. 'US', 'BR', 'ID'
  locale: string; // BCP 47, mis. 'en-US', 'pt-BR', 'id-ID'
  timeZone: string; // IANA, mis. 'America/New_York'
  isAdult: boolean; // dari tahun lahir saat daftar; dipakai aturan Lobi
  watches: Watch[];
  signatureColor: string;
  privacy: Privacy;
  loadout: Loadout;
  inventory: InventoryEntry[];
}

/* ---------- Blend ---------- */

export interface SubScores {
  R: number;
  O: number;
  D: number;
  V?: number; // 0..1, nyusul setelah launch
}

/** Teks UI yang dihitung server = key i18n + parameter (teksnya di messages/<locale>.json). */
export interface I18nRef<K extends string = string> {
  key: K;
  params?: Record<string, string | number>;
}

export type MatchReason = 'reason.match.bothLoved' | 'reason.match.sharedDirector' | 'reason.match.sharedGenre';
export type DifferReason = 'reason.differ.biggestFight' | 'reason.differ.genreSplit' | 'reason.differ.fewShared';
export type FunReason = 'reason.fun.telepathy' | 'reason.fun.rareOverlap' | 'reason.fun.sharedCount';

/** Persona per orang -> messages: persona.<key>. Copywriting = tugas bareng. */
export type PersonaKey = 'a24Devotee' | 'ghibliGuardian' | 'horrorGremlin' | 'eclectic';
/** Persona duo -> messages: duoPersona.<key>. 'same' = persona a dan b sama. */
export type DuoPersonaKey = 'festivalDuo' | 'same' | 'eclectic';

export interface BlendResult {
  score: number; // 0..100 setelah kalibrasi; tampilkan Math.round(score)
  confidence: 'high' | 'medium' | 'low';
  sub: SubScores;
  tier: Tier; // = tierFor(score); label UI = tierLabelKey(score, relationship)
  relationship: Relationship; // hasil kesepakatan, default 'bestie'
  reasons: { match: I18nRef<MatchReason>; differ: I18nRef<DifferReason>; fun: I18nRef<FunReason> };
  personas: { a: PersonaKey; b: PersonaKey; duo: DuoPersonaKey };
  shelves: Shelves;
}

/* ---------- Rekomendasi berdasarkan Blend (spesifikasi: docs/recs.md) ---------- */

export type ShelfKey = 'watchTogether' | 'oneHasSeen' | 'comingSoon' | 'seenTogether';

export interface Shelves {
  watchTogether: Rec[]; // belum ditonton dua-duanya, urut togetherScore
  oneHasSeen: Rec[]; // satu udah kasih >= 4 bintang, satunya belum nonton
  comingSoon: Rec[]; // rilis setelah hari ini di region masing-masing
  seenTogether: SharedWatch[]; // irisan yang udah ditonton berdua
}

export interface RegionInfo {
  region: string; // ISO 3166-1
  releaseDate?: string; // ISO date, rilis di region ini
  providers?: string[]; // platform streaming di region ini; label sumber: JustWatch
}

/** Alasan rekomendasi = key i18n + parameter, bukan kalimat jadi (biar bisa diterjemahin). */
export type RecReason =
  | 'sharedGenre'
  | 'sharedDirector'
  | 'sharedFavorite'
  | 'oneLoved'
  | 'similarTo'
  | 'safePick'
  | 'releaseIn';

export interface RecWhy {
  key: RecReason; // -> messages: recWhy.<key>
  params?: Record<string, string | number>;
}

export interface Rec {
  film: FilmRef & { posterPath: string }; // wajib ada poster; tanpa poster -> dibuang
  synopsis: string; // locale pengguna, fallback en-US
  runtime?: number; // menit
  director?: string;
  genreIds?: number[]; // TMDB genre id (Movie Night + sprite kartu share); cache rak lama belum punya
  forA: number; // 0..1 prediksi suka buat A
  forB: number; // 0..1 prediksi suka buat B
  together: number; // 0..1 = togetherScore(forA, forB) dari lib/recs/together.ts
  why: RecWhy;
  recommendedTo?: 'a' | 'b'; // cuma di rak oneHasSeen: siapa yang belum nonton
  letterboxdUrl: string; // https://letterboxd.com/tmdb/<tmdbId>
  byRegion: RegionInfo[]; // satu entri per region A dan B (bisa sama)
}

/** Movie Night (v1.1): saring rak watchTogether jadi 3 pilihan buat malam ini. */
export interface MovieNightQuery {
  blendId: string;
  maxRuntime?: number; // menit
  genreIds?: number[]; // TMDB genre id
  streamingOnly: boolean; // true = cuma platform yang ada di region A DAN B
}

export interface SharedWatch {
  film: FilmRef;
  ratingA?: number;
  ratingB?: number;
  badge?: 'in-sync' | 'biggest-fight' | 'telepathy';
}

/* ---------- Identitas ---------- */

export type Socket = 'head' | 'face' | 'back' | 'handL' | 'handR' | 'feet' | 'aura';
export type ItemKind = 'hair' | 'outfit' | 'accessory' | 'aura' | 'pose' | 'backdrop' | 'decoration';

export interface Item {
  id: string;
  slug: string;
  name: string; // key i18n, mis. 'item.filmStrip'
  kind: ItemKind;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  source: 'starter' | 'taste' | 'duo' | 'seasonal' | 'shop';
  premium: boolean; // true = cuma lewat entitlement dari webhook pembayaran
  frame2d?: { animated: string; still: string }; // wujud 2D: bingkai PFP
  /** Wujud di karakter 2D Rive (docs/characters.md): value = nilai enum di soket/properti .riv (= slug item). */
  rig2d?: { socket: Socket | 'hair' | 'outfit' | 'pose' | 'backdrop'; value: string };
  unlock?: { rule: string; target: number }; // mis. { rule: 'genre:horror:watched', target: 50 }
}

export interface InventoryEntry {
  itemId: string;
  acquiredAt: string;
  duoPartnerId?: string;
}

export interface Loadout {
  pfp: { kind: 'upload' | 'headshot'; url: string };
  decorationId?: string; // satu item, dipakai di PFP dan sebagai aura
  backdropId: string;
  poseId: string;
  hair: string;
  outfit: string;
  skinTone: string;
  equipped: Partial<Record<Socket, string>>; // itemId per soket
}

/* ---------- Lobi (fitur sampingan) ---------- */

export type RoomKind = 'main' | 'trailer' | 'genre' | 'duo';

export interface LobbyPresence {
  userId: string;
  roomId: string;
  instance: number; // satu ruang dipecah jadi instance, maks ~30 orang
  x: number;
  y: number;
  facing: 'n' | 'e' | 's' | 'w';
  emote?: 'wave' | 'high-five' | 'popcorn' | 'sit';
}

export interface MiniProfileCard {
  userId: string;
  username: string;
  loadout: Pick<Loadout, 'pfp' | 'decorationId'>;
  persona: string;
  top4: FilmRef[];
  estimatedMatch?: number; // dari data publik saja; angka asli cuma lewat Blend
  follow: 'none' | 'following' | 'mutual';
  canChat: boolean;
  shelfVisible: boolean;
}

export interface ChatRequest {
  id: string;
  from: string;
  to: string;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  createdAt: string;
}

/* ---------- Pembayaran (server-only) ---------- */

/** Ditulis HANYA oleh handler webhook yang tanda tangannya sudah diverifikasi. */
export interface Entitlement {
  userId: string;
  sku: string;
  provider: 'paddle' | 'polar';
  providerEventId: string; // buat idempotensi; event yang sama ditolak
  status: 'active' | 'refunded' | 'revoked';
  grantedAt: string;
}
