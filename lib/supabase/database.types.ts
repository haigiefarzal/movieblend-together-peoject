/**
 * Tipe tabel Supabase, ditulis tangan dari supabase/migrations/.
 * Begitu project Supabase jalan, ganti dengan hasil generate:
 *   pnpm dlx supabase gen types typescript --project-id <ref> > lib/supabase/database.types.ts
 */
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type Table<Row, Insert, Update = Partial<Insert>> = {
  Row: Row;
  Insert: Insert;
  Update: Update;
  Relationships: [];
};

export type ProfileRow = {
  id: string;
  username: string | null;
  source: 'rss' | 'zip' | null;
  verified: boolean;
  verified_at: string | null;
  region: string | null;
  locale: string | null;
  time_zone: string | null;
  is_adult: boolean;
  birth_year: number | null;
  age_confirmed_at: string | null;
  signature_color: string | null;
  privacy: Json;
  loadout: Json;
  created_at: string;
  updated_at: string;
};

export type FilmRow = {
  tmdb_id: number;
  title: string;
  year: number | null;
  original_title: string | null;
  original_language: string | null;
  poster_path: string | null;
  vote_count: number | null;
  genre_ids: number[];
  director_ids: number[];
  director_names: string[];
  country_codes: string[];
  keyword_ids: number[];
  company_ids: number[];
  runtime: number | null;
  vote_average: number | null;
  enriched_at: string | null;
  collection_id: number | null;
  updated_at: string;
};

export type FilmTextRow = {
  tmdb_id: number;
  locale: string;
  title: string;
  overview: string | null;
  updated_at: string;
};

export type WatchRow = {
  user_id: string;
  tmdb_id: number;
  letterboxd_title: string | null;
  rating: number | null;
  liked: boolean;
  watched_on: string | null;
  watch_count: number;
  source: 'rss' | 'zip';
  updated_at: string;
};

export type FilmMatchRow = {
  title_key: string;
  year: number;
  tmdb_id: number | null;
  tv_id: number | null;
  status: 'matched' | 'tv' | 'needs_review';
  score: number | null;
  updated_at: string;
};

type Rel = 'bestie' | 'partner' | 'rival' | 'family';

export type BlendRow = {
  id: string;
  inviter_id: string;
  invitee_id: string | null;
  token_hash: string;
  expires_at: string;
  inviter_relationship: Rel;
  invitee_relationship: Rel | null;
  relationship: Rel | null;
  status: 'pending' | 'accepted' | 'declined';
  accepted_at: string | null;
  score: number | null;
  confidence: 'high' | 'medium' | 'low' | null;
  sub: Json | null;
  reasons: Json | null;
  personas: Json | null;
  computed_at: string | null;
  share: Json;
  created_at: string;
  updated_at: string;
};

export type BlendShelvesRow = {
  blend_id: string;
  shelves: Json;
  computed_at: string;
};

export type ItemRow = {
  id: string;
  slug: string;
  name_key: string;
  kind: 'hair' | 'outfit' | 'accessory' | 'aura' | 'pose' | 'backdrop' | 'decoration';
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  source: 'starter' | 'taste' | 'duo' | 'seasonal' | 'shop';
  premium: boolean;
  frame2d: Json | null;
  rig2d: Json | null;
  unlock_rule: string | null;
  unlock_target: number | null;
  /** Harga koin (item yang bisa dibeli pakai koin, mis. koleksi film). null = nggak dijual pakai koin. */
  price_coins: number | null;
  collection: 'film' | null;
  /** slug film (koleksi film), mis. `fight-club`. */
  film: string | null;
  tmdb_id: number | null;
  active: boolean;
  created_at: string;
};

export type InventoryRow = {
  user_id: string;
  item_id: string;
  acquired_at: string;
  duo_partner_id: string | null;
};

/** Produk Polar: item (item_id) ATAU paket koin (coins), nggak dua-duanya. */
export type ProductRow = {
  sku: string;
  polar_product_id: string | null;
  item_id: string | null;
  coins: number | null;
  price_cents: number | null;
  currency: string | null;
  active: boolean;
  created_at: string;
};

export type EntitlementRow = {
  id: string;
  user_id: string;
  sku: string;
  provider: 'polar' | 'paddle';
  provider_order_id: string;
  provider_event_id: string;
  status: 'active' | 'refunded' | 'revoked';
  granted_at: string;
  updated_at: string;
};

/** Saldo koin (boleh minus setelah refund paket). Client cuma baca punya sendiri; tulis lewat fungsi server. */
export type CoinWalletRow = { user_id: string; balance: number; updated_at: string };

export type CoinLedgerRow = {
  id: number;
  user_id: string;
  delta: number;
  reason: 'topup' | 'purchase' | 'refund' | 'adjust';
  ref: string;
  item_id: string | null;
  balance_after: number;
  created_at: string;
};

export type LetterboxdClaimRow = {
  user_id: string;
  username: string;
  code: string;
  attempts: number;
  expires_at: string;
  created_at: string;
};

export type BillingRefundedOrderRow = {
  provider: 'polar' | 'paddle';
  order_id: string;
  event_id: string;
  created_at: string;
};

export type OpsEventRow = {
  id: number;
  at: string;
  level: 'error' | 'warn';
  source: string;
  status: number | null;
  code: string | null;
  message: string | null;
  digest: string | null;
};

export type EventRow = {
  id: number;
  at: string;
  name: string;
  user_id: string | null;
  props: Json;
};

export type LobbyRoomRow = {
  id: string;
  kind: 'main' | 'trailer' | 'genre' | 'duo';
  genre_id: number | null;
  capacity: number;
  sort: number;
  active: boolean;
};

export type LobbySessionRow = {
  user_id: string;
  room_id: string;
  instance: number;
  topic: string;
  persona: string | null;
  joined_at: string;
  expires_at: string;
};

export type FollowRow = { follower_id: string; followee_id: string; created_at: string };
export type BlockRow = { blocker_id: string; blocked_id: string; created_at: string };

export type ChatRequestRow = {
  id: string;
  from_id: string;
  to_id: string;
  status: 'pending' | 'accepted' | 'declined' | 'blocked';
  created_at: string;
  responded_at: string | null;
  last_message_at: string | null;
  /** Cuma terisi selama status = 'blocked' (20261215000003). */
  status_before_block: 'pending' | 'accepted' | 'declined' | null;
};

export type ChatMessageRow = {
  id: number;
  request_id: string;
  sender_id: string;
  body: string;
  flagged: boolean;
  created_at: string;
};

export type ReportRow = {
  id: string;
  reporter_id: string;
  target_id: string;
  context: 'lobby' | 'chat' | 'profile';
  reason: 'spam' | 'harassment' | 'hate' | 'sexual' | 'minor_safety' | 'impersonation' | 'other';
  message_id: number | null;
  message_snapshot: string | null;
  note: string | null;
  contact: boolean;
  status: 'open' | 'closed';
  created_at: string;
  closed_at: string | null;
};

export type LobbyMuteRow = { user_id: string; muted_until: string; strikes: number; last_strike_at: string };

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Partial<ProfileRow> & { id: string },
        Partial<Omit<ProfileRow, 'id' | 'is_adult' | 'birth_year' | 'age_confirmed_at' | 'verified' | 'verified_at' | 'username' | 'created_at' | 'loadout'>> & { loadout?: Json }
      >;
      films: Table<FilmRow, Pick<FilmRow, 'tmdb_id' | 'title'> & Partial<Omit<FilmRow, 'tmdb_id' | 'title'>>>;
      watches: Table<WatchRow, Pick<WatchRow, 'user_id' | 'tmdb_id' | 'source'> & Partial<Omit<WatchRow, 'user_id' | 'tmdb_id' | 'source'>>>;
      film_matches: Table<FilmMatchRow, Omit<FilmMatchRow, 'updated_at'> & Partial<Pick<FilmMatchRow, 'updated_at'>>>;
      film_texts: Table<FilmTextRow, Omit<FilmTextRow, 'updated_at'> & Partial<Pick<FilmTextRow, 'updated_at'>>>;
      blends: Table<
        BlendRow,
        Pick<BlendRow, 'inviter_id' | 'token_hash' | 'expires_at' | 'inviter_relationship'> & Partial<BlendRow>
      >;
      blend_shelves: Table<BlendShelvesRow, Pick<BlendShelvesRow, 'blend_id' | 'shelves'> & Partial<BlendShelvesRow>>;
      items: Table<ItemRow, Pick<ItemRow, 'slug' | 'name_key' | 'kind' | 'rarity' | 'source'> & Partial<ItemRow>>;
      inventory: Table<InventoryRow, Pick<InventoryRow, 'user_id' | 'item_id'> & Partial<InventoryRow>>;
      products: Table<ProductRow, Pick<ProductRow, 'sku'> & Partial<ProductRow>>;
      coin_wallets: Table<CoinWalletRow, never>;
      coin_ledger: Table<CoinLedgerRow, never>;
      entitlements: Table<EntitlementRow, never>;
      letterboxd_claims: Table<LetterboxdClaimRow, Pick<LetterboxdClaimRow, 'user_id' | 'username' | 'code' | 'expires_at'> & Partial<LetterboxdClaimRow>>;
      billing_refunded_orders: Table<BillingRefundedOrderRow, never>;
      ops_events: Table<OpsEventRow, Pick<OpsEventRow, 'level' | 'source'> & Partial<Omit<OpsEventRow, 'id'>>>;
      events: Table<EventRow, Pick<EventRow, 'name'> & Partial<Omit<EventRow, 'id'>>>;
      // Lobi: semua tulis lewat fungsi di bawah (service role). Update cuma heartbeat sesi.
      lobby_rooms: Table<LobbyRoomRow, never>;
      lobby_sessions: Table<LobbySessionRow, never, Pick<LobbySessionRow, 'expires_at'>>;
      follows: Table<FollowRow, never>;
      blocks: Table<BlockRow, never>;
      chat_requests: Table<ChatRequestRow, never>;
      chat_messages: Table<ChatMessageRow, never>;
      reports: Table<ReportRow, never>;
      lobby_mutes: Table<LobbyMuteRow, never>;
    };
    Views: Record<never, never>;
    Functions: {
      equip_item: { Args: { p_slot: string; p_item_id: string | null }; Returns: Json };
      set_skin_tone: { Args: { p_tone: string }; Returns: Json };
      billing_grant: { Args: { p_event_id: string; p_type: string; p_user: string; p_polar_product: string; p_order: string }; Returns: string };
      billing_revoke: { Args: { p_event_id: string; p_type: string; p_order: string; p_status?: string }; Returns: string };
      billing_partial_refund: { Args: { p_event_id: string; p_type: string; p_order: string; p_refunded: number; p_net: number }; Returns: string };
      /** Service role. Error di pesan: not_for_sale, already_owned, insufficient_coins, no_profile. */
      buy_item_with_coins: { Args: { p_user: string; p_item_id: string }; Returns: { balance: number; itemId: string; slug: string } };
      /** Service role. Lepas kostum film yang belum dibeli kalau trial udah habis; balikin jumlah yang dilepas. */
      release_trial_items: { Args: { p_user: string }; Returns: number };
      /** Service role. Lepas item yang dipasang tapi nggak boleh dipakai lagi (trial habis, bekas admin). Admin = 0. */
      release_unowned_items: { Args: { p_user: string }; Returns: number };
      /** Service role. Admin item (tabel `admins`, diisi lewat SQL Editor): boleh makai semua item aktif. */
      is_admin: { Args: { p_user: string }; Returns: boolean };
      /** Service role. Akhir trial kostum film (daftar + 14 hari), null kalau profil nggak ada. */
      costume_trial_ends: { Args: { p_user: string }; Returns: string | null };
      rate_limit_hit: { Args: { p_key: string; p_limit: number; p_window_seconds: number }; Returns: { allowed: boolean; remaining: number; reset_at: string }[] };
      /** Cuma baca: allowed = hit berikutnya bakal lolos; remaining = sisa hit sebelum hit berikutnya. */
      rate_limit_peek: { Args: { p_key: string; p_limit: number; p_window_seconds: number }; Returns: { allowed: boolean; remaining: number; reset_at: string }[] };
      /** Jumlah percobaan baru, atau null kalau klaim nggak ada / kedaluwarsa / udah p_max. */
      bump_claim_attempts: { Args: { p_user: string; p_max: number }; Returns: number | null };
      /** p_pfp { kind: 'upload' | 'headshot', url } atau null (lepas). Balikin pfp sebelumnya (null kalau belum ada). */
      set_pfp: { Args: { p_user: string; p_pfp: Json | null }; Returns: Json | null };
      /** p_side 'a' (pengundang) | 'b'; p_choice { public, hideRatings, hideUsernames }. Balikin share baru, null kalau blend belum accepted. */
      set_share_choice: { Args: { p_blend: string; p_side: 'a' | 'b'; p_choice: Json }; Returns: Json | null };
      claim_letterboxd_username: { Args: { p_user: string; p_username: string }; Returns: undefined };
      ops_summary: { Args: { p_minutes?: number }; Returns: Json };
      cleanup_expired: { Args: Record<string, never>; Returns: Json };
      /** { status: 'ok' | 'already_set' | 'too_young', isAdult? } */
      set_birth_year: { Args: { p_user: string; p_year: number }; Returns: Json };
      refresh_adults: { Args: Record<string, never>; Returns: number };
      lobby_join: { Args: { p_user: string; p_room: string; p_persona: string | null; p_ttl_seconds?: number }; Returns: Json };
      lobby_room_online: { Args: Record<string, never>; Returns: { room_id: string; online: number }[] };
      social_follow: { Args: { p_follower: string; p_followee: string }; Returns: Json };
      social_block: { Args: { p_blocker: string; p_blocked: string }; Returns: Json };
      social_unblock: { Args: { p_blocker: string; p_blocked: string }; Returns: Json };
      /** Service role. Film Saya: siapa lagi yang nonton (cuma Rak Film publik + 18+ + terverifikasi; penonton < 18 = kosong). */
      film_also_watched: {
        Args: { p_viewer: string; p_tmdb_id: number; p_limit?: number };
        Returns: { user_id: string; username: string; signature_color: string | null; loadout: Json; total: number }[];
      };
      /** Service role. Beranda: orang dengan film sama terbanyak (syarat sama dengan film_also_watched). */
      film_taste_neighbors: {
        Args: { p_viewer: string; p_limit?: number };
        Returns: { user_id: string; username: string; signature_color: string | null; loadout: Json; shared: number; films: number[] }[];
      };
      chat_request_create: { Args: { p_from: string; p_to: string }; Returns: Json };
      chat_request_respond: { Args: { p_user: string; p_id: string; p_accept: boolean }; Returns: Json };
      chat_send: { Args: { p_user: string; p_request: string; p_body: string; p_flagged: boolean }; Returns: Json };
      report_create: {
        Args: { p_reporter: string; p_target: string; p_context: string; p_reason: string; p_message_id: number | null; p_note: string | null };
        Returns: Json;
      };
      is_blocked_pair: { Args: { p_a: string; p_b: string }; Returns: boolean };
      is_muted: { Args: { p_user: string }; Returns: boolean };
      is_mutual: { Args: { p_a: string; p_b: string }; Returns: boolean };
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
