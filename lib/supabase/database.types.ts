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
  active: boolean;
  created_at: string;
};

export type InventoryRow = {
  user_id: string;
  item_id: string;
  acquired_at: string;
  duo_partner_id: string | null;
};

export type ProductRow = {
  sku: string;
  polar_product_id: string | null;
  item_id: string;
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

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Partial<ProfileRow> & { id: string },
        Partial<Omit<ProfileRow, 'id' | 'is_adult' | 'verified' | 'verified_at' | 'username' | 'created_at' | 'loadout'>> & { loadout?: Json }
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
      products: Table<ProductRow, Pick<ProductRow, 'sku' | 'item_id'> & Partial<ProductRow>>;
      entitlements: Table<EntitlementRow, never>;
      letterboxd_claims: Table<LetterboxdClaimRow, Pick<LetterboxdClaimRow, 'user_id' | 'username' | 'code' | 'expires_at'> & Partial<LetterboxdClaimRow>>;
      billing_refunded_orders: Table<BillingRefundedOrderRow, never>;
      ops_events: Table<OpsEventRow, Pick<OpsEventRow, 'level' | 'source'> & Partial<Omit<OpsEventRow, 'id'>>>;
      events: Table<EventRow, Pick<EventRow, 'name'> & Partial<Omit<EventRow, 'id'>>>;
    };
    Views: Record<never, never>;
    Functions: {
      equip_item: { Args: { p_slot: string; p_item_id: string | null }; Returns: Json };
      set_skin_tone: { Args: { p_tone: string }; Returns: Json };
      billing_grant: { Args: { p_event_id: string; p_type: string; p_user: string; p_polar_product: string; p_order: string }; Returns: string };
      billing_revoke: { Args: { p_event_id: string; p_type: string; p_order: string; p_status?: string }; Returns: string };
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
    };
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
