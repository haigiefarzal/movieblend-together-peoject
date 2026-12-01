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
  region: string | null;
  locale: string | null;
  time_zone: string | null;
  is_adult: boolean;
  signature_color: string | null;
  privacy: Json;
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
  status: 'matched' | 'needs_review';
  score: number | null;
  updated_at: string;
};

export type Database = {
  public: {
    Tables: {
      profiles: Table<
        ProfileRow,
        Partial<ProfileRow> & { id: string },
        Partial<Omit<ProfileRow, 'id' | 'is_adult' | 'verified' | 'created_at'>>
      >;
      films: Table<FilmRow, Omit<FilmRow, 'updated_at' | 'genre_ids'> & Partial<Pick<FilmRow, 'updated_at' | 'genre_ids'>>>;
      watches: Table<
        WatchRow,
        Omit<WatchRow, 'updated_at' | 'liked' | 'watch_count'> & Partial<Pick<WatchRow, 'updated_at' | 'liked' | 'watch_count'>>
      >;
      film_matches: Table<FilmMatchRow, Omit<FilmMatchRow, 'updated_at'> & Partial<Pick<FilmMatchRow, 'updated_at'>>>;
    };
    Views: Record<never, never>;
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};
