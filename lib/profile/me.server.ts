import 'server-only';
import { createAdminClient } from '@/lib/supabase/admin';
import { createClient } from '@/lib/supabase/server';
import { pfpPrefix } from './public.server';
import { sanitizeLoadout } from './public';
import { removeFolder } from './storage.server';

/**
 * Data diri sendiri buat onboarding & pengaturan. Dibaca pakai sesi user (RLS), jadi walau ada bug
 * di pemanggil, yang kebaca cuma baris milik dia.
 */
export async function ownProfile(userId: string) {
  const supabase = await createClient();
  const [{ data: profile, error }, { count: films, error: filmsError }, { data: claim, error: claimError }, zipRows] = await Promise.all([
    supabase
      .from('profiles')
      .select('username, verified, verified_at, region, locale, time_zone, signature_color, privacy, loadout, is_adult, birth_year, age_confirmed_at, created_at')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('watches').select('tmdb_id', { count: 'exact', head: true }).eq('user_id', userId),
    supabase.from('letterboxd_claims').select('username, code, expires_at').eq('user_id', userId).maybeSingle(),
    // Riwayat dari export ZIP yang udah kesimpan (tontonan ber-source `zip`): jumlah + kapan terakhir diimpor.
    // RSS nggak pernah nimpa baris ZIP, jadi `updated_at` terbaru = import ZIP terakhir.
    supabase
      .from('watches')
      .select('updated_at', { count: 'exact' })
      .eq('user_id', userId)
      .eq('source', 'zip')
      .order('updated_at', { ascending: false })
      .limit(1),
  ]);
  // Jangan diam-diam balik "0 film" / "belum ada klaim" kalau sebenarnya database lagi gangguan.
  if (error ?? filmsError ?? claimError ?? zipRows.error) throw error ?? filmsError ?? claimError ?? zipRows.error;
  if (!profile) return null;
  const pendingClaim = claim && new Date(claim.expires_at) > new Date() ? { username: claim.username, code: claim.code, expiresAt: claim.expires_at } : null;
  return {
    username: profile.username,
    verified: profile.verified,
    verifiedAt: profile.verified_at,
    region: profile.region,
    locale: profile.locale,
    timeZone: profile.time_zone,
    signatureColor: profile.signature_color,
    privacy: profile.privacy,
    loadout: sanitizeLoadout(profile.loadout, pfpPrefix()),
    isAdult: profile.is_adult,
    // A7: tahun lahir udah dijawab (sekali). ageConfirmed && birthYear === null = di bawah 13 (Lobi tertutup).
    ageConfirmed: profile.age_confirmed_at !== null,
    birthYear: profile.birth_year,
    films: films ?? 0,
    zip: { films: zipRows.count ?? 0, importedAt: zipRows.data?.[0]?.updated_at ?? null },
    claim: pendingClaim,
    createdAt: profile.created_at,
  };
}

/**
 * Ekspor data milik sendiri (hak akses data). Isi blend cuma username partner + hasil gabungan,
 * bukan tontonan partner.
 */
export async function exportData(userId: string) {
  const supabase = await createClient();
  const db = createAdminClient();
  const watches: unknown[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from('watches')
      .select('tmdb_id, rating, liked, watched_on, watch_count, letterboxd_title, source, updated_at')
      .eq('user_id', userId)
      .order('tmdb_id')
      .range(from, from + 999);
    if (error) throw error;
    watches.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  const [profile, blends, inventory, entitlements, wallet, ledger] = await Promise.all([
    supabase
      .from('profiles')
      .select('username, verified, verified_at, region, locale, time_zone, signature_color, privacy, loadout, birth_year, age_confirmed_at, created_at')
      .eq('id', userId)
      .maybeSingle(),
    supabase.from('blends').select('id, inviter_id, invitee_id, status, relationship, score, confidence, reasons, personas, share, created_at, accepted_at'),
    supabase.from('inventory').select('acquired_at, items(slug)').eq('user_id', userId),
    supabase.from('entitlements').select('sku, status, granted_at'),
    // Kostum film: saldo + buku besar koin (RLS: punya sendiri).
    supabase.from('coin_wallets').select('balance, updated_at').maybeSingle(),
    supabase.from('coin_ledger').select('delta, reason, balance_after, created_at, items(slug)').order('id'),
  ]);
  for (const r of [profile, blends, inventory, entitlements, wallet, ledger]) if (r.error) throw r.error;

  const partnerIds = [...new Set((blends.data ?? []).flatMap((b) => [b.inviter_id, b.invitee_id]).filter((id): id is string => Boolean(id) && id !== userId))];
  const { data: partners, error: pError } = partnerIds.length
    ? await db.from('profiles').select('id, username').in('id', partnerIds)
    : { data: [], error: null };
  if (pError) throw pError;
  const nameOf = new Map((partners ?? []).map((p) => [p.id, p.username]));

  return {
    exportedAt: new Date().toISOString(),
    profile: profile.data,
    watches,
    blends: (blends.data ?? []).map(({ inviter_id, invitee_id, ...b }) => ({
      ...b,
      role: inviter_id === userId ? 'inviter' : 'invitee',
      partner: nameOf.get((inviter_id === userId ? invitee_id : inviter_id) ?? '') ?? null,
    })),
    items: (inventory.data ?? []).map((i) => ({ slug: (i.items as unknown as { slug: string } | null)?.slug ?? null, acquiredAt: i.acquired_at })),
    purchases: entitlements.data ?? [],
    coins: {
      balance: wallet.data?.balance ?? 0,
      // `ref` (id order Polar / id internal) sengaja nggak ikut: nggak berguna buat pemiliknya.
      ledger: (ledger.data ?? []).map((l) => ({
        delta: l.delta,
        reason: l.reason,
        balanceAfter: l.balance_after,
        item: (l.items as unknown as { slug: string } | null)?.slug ?? null,
        at: l.created_at,
      })),
    },
    lobby: await exportLobby(userId),
  };
}

/**
 * Data Lobi milik sendiri (A7): follow, blokiran, obrolan, pesan yang DIKIRIM sendiri (pesan orang lain = data mereka),
 * laporan yang dibikin sendiri (tanpa salinan pesan orang yang dilaporin), status mute.
 */
async function exportLobby(userId: string) {
  const db = createAdminClient();
  const [following, followers, blocks, chats, sent, reports, mute] = await Promise.all([
    db.from('follows').select('followee_id, created_at').eq('follower_id', userId),
    db.from('follows').select('follower_id, created_at').eq('followee_id', userId),
    db.from('blocks').select('blocked_id, created_at').eq('blocker_id', userId),
    db.from('chat_requests').select('id, from_id, to_id, status, created_at, responded_at').or(`from_id.eq.${userId},to_id.eq.${userId}`).neq('status', 'blocked'),
    db.from('chat_messages').select('request_id, body, flagged, created_at').eq('sender_id', userId).order('created_at').limit(20000),
    db.from('reports').select('target_id, context, reason, note, status, created_at').eq('reporter_id', userId),
    db.from('lobby_mutes').select('muted_until, strikes').eq('user_id', userId).maybeSingle(),
  ]);
  for (const r of [following, followers, blocks, chats, sent, reports, mute]) if (r.error) throw r.error;

  const ids = new Set<string>([
    ...(following.data ?? []).map((f) => f.followee_id),
    ...(followers.data ?? []).map((f) => f.follower_id),
    ...(blocks.data ?? []).map((b) => b.blocked_id),
    ...(chats.data ?? []).map((c) => (c.from_id === userId ? c.to_id : c.from_id)),
    ...(reports.data ?? []).map((r) => r.target_id),
  ]);
  const { data: people, error } = ids.size ? await db.from('profiles').select('id, username').in('id', [...ids]) : { data: [], error: null };
  if (error) throw error;
  const nameOf = new Map((people ?? []).map((p) => [p.id, p.username]));
  const name = (id: string) => nameOf.get(id) ?? null;
  const chatWith = new Map((chats.data ?? []).map((c) => [c.id, name(c.from_id === userId ? c.to_id : c.from_id)]));

  return {
    following: (following.data ?? []).map((f) => ({ username: name(f.followee_id), since: f.created_at })),
    followers: (followers.data ?? []).map((f) => ({ username: name(f.follower_id), since: f.created_at })),
    blocked: (blocks.data ?? []).map((b) => ({ username: name(b.blocked_id), since: b.created_at })),
    chats: (chats.data ?? []).map((c) => ({
      with: name(c.from_id === userId ? c.to_id : c.from_id),
      role: c.from_id === userId ? 'requester' : 'recipient',
      status: c.status,
      createdAt: c.created_at,
      respondedAt: c.responded_at,
    })),
    messagesSent: (sent.data ?? []).map((m) => ({ to: chatWith.get(m.request_id) ?? null, body: m.body, filtered: m.flagged, sentAt: m.created_at })),
    reportsFiled: (reports.data ?? []).map((r) => ({ about: name(r.target_id), context: r.context, reason: r.reason, note: r.note, status: r.status, createdAt: r.created_at })),
    mute: mute.data ? { mutedUntil: mute.data.muted_until, strikes: mute.data.strikes } : null,
  };
}

/**
 * Hapus akun + semua data: foto profil di Storage dulu, lalu user Auth (cascade ke profil, tontonan,
 * blend dua arah, inventori, entitlement, klaim; event analitik jadi anonim).
 */
export async function deleteAccount(userId: string) {
  const db = createAdminClient();
  await removeFolder(db, 'pfp', userId);
  const { error } = await db.auth.admin.deleteUser(userId);
  if (error) throw error;
}
