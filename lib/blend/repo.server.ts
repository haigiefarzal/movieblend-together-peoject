import 'server-only';
import type { BlendScore } from '@/lib/engine/blend';
import type { EngineWatch } from '@/lib/engine/types';
import type { BlendRow, Json } from '@/lib/supabase/database.types';
import { createAdminClient } from '@/lib/supabase/admin';
import type { Relationship, Shelves } from '@/lib/types';
import { DEFAULT_SHARE, effectiveShare, type BlendRepo, type ShareChoices, type ShareSettings, type StoredBlend, type StoredResult } from './types';

/**
 * Repo blend pakai service role. Semua pengecekan "siapa boleh apa" ada di service.ts SEBELUM fungsi ini dipanggil;
 * RLS tetap nolak client yang nyoba baca/tulis langsung.
 */
const COLUMNS =
  'id, inviter_id, invitee_id, expires_at, inviter_relationship, invitee_relationship, relationship, status, score, confidence, sub, reasons, personas, share';

type Row = Pick<
  BlendRow,
  | 'id'
  | 'inviter_id'
  | 'invitee_id'
  | 'expires_at'
  | 'inviter_relationship'
  | 'invitee_relationship'
  | 'relationship'
  | 'status'
  | 'score'
  | 'confidence'
  | 'sub'
  | 'reasons'
  | 'personas'
  | 'share'
>;

/** blends.share = { a, b }. Bentuk lama (satu objek datar) dibaca sebagai "belum ada yang setuju publik". */
export function toShareChoices(raw: unknown): ShareChoices {
  const side = (v: unknown, legacy: boolean): ShareSettings => {
    const s = { ...DEFAULT_SHARE, ...((v && typeof v === 'object' ? v : {}) as Partial<ShareSettings>) };
    return legacy ? { ...s, public: false } : s;
  };
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  if (!('a' in obj) || !('b' in obj)) return { a: side(obj, true), b: side(obj, true) };
  return { a: side(obj.a, false), b: side(obj.b, false) };
}

export function toStored(row: Row): StoredBlend {
  const shareChoices = toShareChoices(row.share);
  const result: StoredResult | null =
    row.score !== null && row.confidence && row.relationship
      ? {
          score: Number(row.score),
          confidence: row.confidence,
          sub: row.sub as unknown as BlendScore['sub'],
          relationship: row.relationship,
          reasons: row.reasons as unknown as BlendScore['reasons'],
          personas: row.personas as unknown as BlendScore['personas'],
        }
      : null;
  return {
    id: row.id,
    inviterId: row.inviter_id,
    inviteeId: row.invitee_id,
    expiresAt: row.expires_at,
    inviterRelationship: row.inviter_relationship,
    inviteeRelationship: row.invitee_relationship,
    relationship: row.relationship,
    status: row.status,
    result,
    share: effectiveShare(shareChoices),
    shareChoices,
  };
}

export function supabaseBlendRepo(): BlendRepo {
  const db = createAdminClient();
  return {
    async countPendingInvites(inviterId, now) {
      const { count, error } = await db
        .from('blends')
        .select('id', { count: 'exact', head: true })
        .eq('inviter_id', inviterId)
        .eq('status', 'pending')
        .gt('expires_at', now.toISOString());
      if (error) throw error;
      return count ?? 0;
    },
    async insertInvite({ inviterId, tokenHash, expiresAt, relationship }) {
      const { data, error } = await db
        .from('blends')
        .insert({ inviter_id: inviterId, token_hash: tokenHash, expires_at: expiresAt, inviter_relationship: relationship })
        .select('id')
        .single();
      if (error) throw error;
      return data.id;
    },
    async findByTokenHash(tokenHash) {
      const { data, error } = await db.from('blends').select(COLUMNS).eq('token_hash', tokenHash).maybeSingle();
      if (error) throw error;
      return data ? toStored(data) : null;
    },
    async findById(id) {
      if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
      const { data, error } = await db.from('blends').select(COLUMNS).eq('id', id).maybeSingle();
      if (error) throw error;
      return data ? toStored(data) : null;
    },
    async markAccepted(id, { inviteeId, inviteeRelationship, relationship, result }) {
      const { data, error } = await db
        .from('blends')
        .update({
          invitee_id: inviteeId,
          invitee_relationship: inviteeRelationship,
          relationship,
          status: 'accepted',
          accepted_at: new Date().toISOString(),
          score: result.score,
          confidence: result.confidence,
          sub: result.sub as unknown as Json,
          reasons: result.reasons as unknown as Json,
          personas: result.personas as unknown as Json,
          computed_at: new Date().toISOString(),
        })
        .eq('id', id)
        .eq('status', 'pending')
        .select('id');
      if (error) throw error;
      return (data ?? []).length === 1;
    },
    async markDeclined(id) {
      const { data, error } = await db.from('blends').update({ status: 'declined' }).eq('id', id).eq('status', 'pending').select('id');
      if (error) throw error;
      return (data ?? []).length === 1;
    },
    async deleteBlend(id) {
      const { error } = await db.from('blends').delete().eq('id', id);
      if (error) throw error;
    },
    async updateShare(id, side, choice) {
      // RPC atomik (jsonb_set satu sisi): dua anggota ngubah barengan nggak saling nimpa.
      const { data, error } = await db.rpc('set_share_choice', { p_blend: id, p_side: side, p_choice: choice as unknown as Json });
      if (error) throw error;
      return data ? toShareChoices(data) : null;
    },
    async saveShelves(id, shelves) {
      const { error } = await db
        .from('blend_shelves')
        .upsert({ blend_id: id, shelves: shelves as unknown as Json, computed_at: new Date().toISOString() }, { onConflict: 'blend_id' });
      if (error) throw error;
    },
    async getShelves(id) {
      const { data, error } = await db.from('blend_shelves').select('shelves, computed_at').eq('blend_id', id).maybeSingle();
      if (error) throw error;
      return data ? { shelves: data.shelves as unknown as Shelves, computedAt: data.computed_at } : null;
    },
    async identity(userId) {
      const { data, error } = await db.from('profiles').select('username, verified, signature_color').eq('id', userId).maybeSingle();
      if (error) throw error;
      return data ? { username: data.username, verified: data.verified, signatureColor: data.signature_color } : null;
    },
    async member(userId) {
      const { data: profile, error } = await db.from('profiles').select('id, username, verified, region, locale, source').eq('id', userId).maybeSingle();
      if (error) throw error;
      if (!profile) return null;
      const watches: EngineWatch[] = [];
      for (let from = 0; ; from += 1000) {
        const { data, error: wErr } = await db
          .from('watches')
          .select('tmdb_id, rating, liked, watched_on, letterboxd_title')
          .eq('user_id', userId)
          // Urutan wajib stabil: tanpa ORDER BY, halaman PostgREST bisa dobel/kelewat.
          .order('tmdb_id')
          .range(from, from + 999);
        if (wErr) throw wErr;
        for (const w of data ?? []) {
          watches.push({
            tmdbId: w.tmdb_id,
            rating: w.rating === null ? undefined : Number(w.rating),
            liked: w.liked,
            watchedOn: w.watched_on ?? undefined,
            title: w.letterboxd_title ?? undefined,
          });
        }
        if ((data ?? []).length < 1000) break;
      }
      return {
        id: profile.id,
        username: profile.username,
        verified: profile.verified,
        region: profile.region,
        locale: profile.locale,
        profile: { watches, source: profile.source ?? undefined },
      };
    },
  };
}

export type { Relationship };
