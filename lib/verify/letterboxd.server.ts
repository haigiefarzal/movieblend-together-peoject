import 'server-only';
import { fetchRss } from '@/lib/import/rss.server';
import { createAdminClient } from '@/lib/supabase/admin';
import type { VerifyDeps } from './letterboxd';

/** Dependensi verifikasi pakai service role (klaim & username cuma boleh ditulis server). */
export function supabaseVerifyDeps(): VerifyDeps {
  const db = createAdminClient();
  return {
    async getClaim(userId) {
      const { data, error } = await db.from('letterboxd_claims').select('username, code, attempts, expires_at').eq('user_id', userId).maybeSingle();
      if (error) throw error;
      return data ? { username: data.username, code: data.code, attempts: data.attempts, expiresAt: data.expires_at } : null;
    },
    async saveClaim(userId, claim) {
      const { error } = await db
        .from('letterboxd_claims')
        .upsert(
          { user_id: userId, username: claim.username, code: claim.code, attempts: claim.attempts, expires_at: claim.expiresAt, created_at: new Date().toISOString() },
          { onConflict: 'user_id' },
        );
      if (error) throw error;
    },
    async bumpAttempts(userId) {
      const { data, error } = await db.from('letterboxd_claims').select('attempts').eq('user_id', userId).single();
      if (error) throw error;
      const next = data.attempts + 1;
      const { error: upError } = await db.from('letterboxd_claims').update({ attempts: next }).eq('user_id', userId);
      if (upError) throw upError;
      return next;
    },
    async confirm(userId, username) {
      const { error } = await db.rpc('claim_letterboxd_username', { p_user: userId, p_username: username });
      if (error) throw error;
    },
    fetchFeed: (username, fresh) => fetchRss(username, { fresh }),
  };
}
