import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Tes struktural (serang diri): semua route API wajib lewat route() (auth, Origin, rate limit, validasi, log).
 * Pengecualian cuma route yang dicek pakai tanda tangan/secret, bukan sesi.
 */
const root = join(import.meta.dirname, '..', '..');
const EXEMPT = new Set(['app/api/billing/webhook/route.ts', 'app/api/ops/summary/route.ts', 'app/api/cron/cleanup/route.ts']);

function routeFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return routeFiles(path);
    // Pemisah path disamain ke `/` biar tes ini juga lolos di Windows.
    return /^route\.tsx?$/.test(name) ? [relative(root, path).split(sep).join('/')] : [];
  });
}

const files = routeFiles(join(root, 'app', 'api'));

describe('route API', () => {
  it('ketemu semua file route', () => {
    expect(files.length).toBeGreaterThanOrEqual(20);
  });

  it.each(files.filter((f) => !EXEMPT.has(f)))('%s lewat route() + punya rate limit', (file) => {
    const src = readFileSync(join(root, file), 'utf8');
    expect(src, 'handler wajib `export const METHOD = route(...)`').not.toMatch(/export\s+(async\s+)?function\s+(GET|POST|PUT|PATCH|DELETE)/);
    const handlers = src.match(/export const (GET|POST|PUT|PATCH|DELETE) = route\(/g) ?? [];
    expect(handlers.length).toBeGreaterThan(0);
    const limits = src.match(/\blimit:\s*['[]/g) ?? [];
    expect(limits.length, 'tiap route() wajib punya limit').toBe(handlers.length);
  });

  it.each([...EXEMPT])('%s (pengecualian) ngecek tanda tangan / secret', (file) => {
    const src = readFileSync(join(root, file), 'utf8');
    expect(src).toMatch(/verifyWebhook|hasBearer/);
  });

  it('pengaman yang diwajibkan checklist kepasang di route-nya', () => {
    // CRLF (checkout Windows) disamain ke LF: beberapa regex di bawah nyocokin baris kosong (`\n\n`).
    const src = (f: string) => readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n');
    // Rate limit + Turnstile di undangan (CLAUDE.md); kill switch di bikin & terima undangan (docs/launch.md).
    expect(src('app/api/blends/route.ts')).toMatch(/turnstile: 'invite'/);
    expect(src('app/api/blends/route.ts')).toMatch(/pause: 'invites'/);
    expect(src('app/api/invites/[token]/accept/route.ts')).toMatch(/pause: 'invites'/);
    // Unduh data nggak boleh dipicu situs lain; ekspor & hapus akun punya kuota sendiri-sendiri.
    expect(src('app/api/me/export/route.ts')).toMatch(/sameSiteOnly: true/);
    expect(src('app/api/me/export/route.ts')).toMatch(/limit: 'accountExport'/);
    expect(src('app/api/me/route.ts')).toMatch(/limit: 'accountDelete'/);
    // Lobi (A7): Turnstile di minta chat, lapor, dan Ajak Blend dari Lobi; kirim pesan punya batas per menit + per hari.
    expect(src('app/api/lobby/chat/requests/route.ts')).toMatch(/turnstile: 'chat'/);
    expect(src('app/api/lobby/report/route.ts')).toMatch(/turnstile: 'report'/);
    expect(src('app/api/lobby/invite/[userId]/route.ts')).toMatch(/turnstile: 'invite'/);
    expect(src('app/api/lobby/invite/[userId]/route.ts')).toMatch(/pause: 'invites'/);
    expect(src('app/api/lobby/chat/[id]/messages/route.ts')).toMatch(/limit: \['chatSend', 'chatSendDaily'\]/);
    // Beli cuma 18+ (syarat Polar, docs/polar.md): cek umur sebelum checkout Polar dibikin.
    const checkout = src('app/api/billing/checkout/route.ts');
    expect(checkout).toMatch(/purchaseAgeError\(/);
    expect(checkout.indexOf('purchaseAgeError(')).toBeLessThan(checkout.indexOf('createCheckout('));
    // Review B tiruan (5 Des): profil publik di-cache CDN per URL -> query / beda huruf ditolak sebelum kerja berat.
    const u = src('app/api/u/[username]/route.ts');
    expect(u).toMatch(/searchParams\.size > 0\) throw new HttpError\('not_found', 404\)/);
    expect(u).toContain('publicProfile(username, { exactCase: true })');
    expect(src('lib/profile/public.server.ts')).toMatch(/opts\.exactCase && profile\.username !== username\) return null;\n\n  const watches/);
    // Import: yang dilengkapi dari TMDB cuma film yang tersimpan (ID acak di body nggak bikin server manggil TMDB).
    const watches = src('app/api/import/watches/route.ts');
    expect(watches).toContain('const unknown = new Set(result.unknownFilms);');
    expect(watches).toContain('enrichLater(body.watches.map((w) => w.tmdbId).filter((id) => !unknown.has(id)));');
  });

  it('semua route Lobi di belakang LOBBY_ENABLED (assertLobby di tiap handler)', () => {
    const lobby = files.filter((f) => f.startsWith('app/api/lobby/'));
    expect(lobby.length).toBeGreaterThanOrEqual(16);
    for (const file of lobby) {
      const src = readFileSync(join(root, file), 'utf8');
      const handlers = src.match(/export const (GET|POST|PUT|PATCH|DELETE) = route\(/g) ?? [];
      const guards = src.match(/^\s+assertLobby\(\);/gm) ?? [];
      expect(guards.length, file).toBe(handlers.length);
    }
  });

  it('nggak ada route yang pakai service role buat baca data user tanpa cek login', () => {
    for (const file of files.filter((f) => !EXEMPT.has(f))) {
      const src = readFileSync(join(root, file), 'utf8');
      if (/auth: 'public'/.test(src)) {
        // Route publik cuma boleh: undangan (tanpa data film), profil publik, kartu share (dicek share.public / anggota), health.
        expect(['app/api/invites/[token]/route.ts', 'app/api/u/[username]/route.ts', 'app/api/share/[blendId]/[format]/route.tsx', 'app/api/health/route.ts']).toContain(file);
      }
    }
  });
});
