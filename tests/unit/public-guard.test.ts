import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Halaman publik yang dibatasi per IP (review B-2, Orang B tiruan/haigie). `generateMetadata` jalan barengan dengan
 * halaman, jadi batas harus dicek SEBELUM loader yang mahal di dua-duanya: kena batas = loader nggak dipanggil sama
 * sekali dan metadata nggak bawa data profil/blend.
 */

const loadProfile = vi.fn(async (u: string) => ({ username: u }));
const loadPublicBlend = vi.fn(async (id: string) => ({ id }));
let ip = '203.0.113.7';

vi.mock('next/headers', () => ({ headers: async () => new Headers({ 'x-forwarded-for': ip }) }));
vi.mock('@/app/[locale]/_lib/profile.server', () => ({ loadProfile: (u: string) => loadProfile(u) }));
vi.mock('@/app/[locale]/_lib/blend.server', () => ({ loadPublicBlend: (id: string) => loadPublicBlend(id) }));

const { guardedProfile, guardedPublicBlend, usable } = await import('@/app/[locale]/_lib/public-guard.server');
const { LIMITS } = await import('@/lib/security/limits');
const { memoryRateLimitStore, setRateLimitStore } = await import('@/lib/security/rate-limit.server');

const root = join(import.meta.dirname, '..', '..');

beforeEach(() => {
  process.env.SUPABASE_SECRET_KEY = 'sb_secret_test';
  setRateLimitStore(memoryRateLimitStore());
  loadProfile.mockClear();
  loadPublicBlend.mockClear();
  ip = '203.0.113.7';
});

afterEach(() => setRateLimitStore(null));

describe('guard halaman publik', () => {
  it('/u/[username]: lewat batas `publicProfile` = "limited" dan loader nggak jalan', async () => {
    for (let i = 0; i < LIMITS.publicProfile.max; i++) expect(usable(await guardedProfile('rosa'))).toBe(true);
    expect(loadProfile).toHaveBeenCalledTimes(LIMITS.publicProfile.max);
    expect(await guardedProfile('rosa')).toBe('limited');
    expect(loadProfile).toHaveBeenCalledTimes(LIMITS.publicProfile.max);
    // IP lain punya jatah sendiri.
    ip = '198.51.100.2';
    expect(usable(await guardedProfile('rosa'))).toBe(true);
  });

  it('/b/[id]: lewat batas `inviteView` = "limited" dan loader nggak jalan', async () => {
    for (let i = 0; i < LIMITS.inviteView.max; i++) await guardedPublicBlend('b1', null);
    expect(await guardedPublicBlend('b1', null)).toBe('limited');
    expect(loadPublicBlend).toHaveBeenCalledTimes(LIMITS.inviteView.max);
  });

  it('usable(): null & limited = nggak bisa dipakai', () => {
    expect([usable(null), usable('limited'), usable({ x: 1 })]).toEqual([false, false, true]);
  });

  it.each([
    ['app/[locale]/u/[username]/page.tsx', 'guardedProfile', /loadProfile\(/],
    ['app/[locale]/b/[id]/page.tsx', 'guardedPublicBlend', /loadPublicBlend\(/],
  ])('%s: metadata & halaman dua-duanya lewat guard, nggak manggil loader langsung', (file, guard, direct) => {
    const src = readFileSync(join(root, file), 'utf8');
    const meta = src.slice(src.indexOf('export async function generateMetadata'), src.indexOf('export default'));
    const page = src.slice(src.indexOf('export default'));
    expect(meta).toContain(`${guard}(`);
    expect(page).toContain(`${guard}(`);
    expect(src).not.toMatch(direct);
    expect(src).not.toMatch(/hitLimit\(/);
  });

  it('/wardrobe: batas baca `userRead` dicek sebelum katalog + inventori dibaca', () => {
    const src = readFileSync(join(root, 'app/[locale]/(app)/wardrobe/page.tsx'), 'utf8');
    const hit = src.indexOf("hitLimit('userRead', user.id)");
    expect(hit).toBeGreaterThan(-1);
    expect(hit).toBeLessThan(src.indexOf('loadWardrobe(user.id)'));
  });
});
