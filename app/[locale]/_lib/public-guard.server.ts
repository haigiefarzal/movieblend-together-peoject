import 'server-only';
import { headers } from 'next/headers';
import { cache } from 'react';
import { clientIp } from '@/lib/security/ip';
import { hitLimit } from '@/lib/security/rate-limit.server';
import { loadPublicBlend, type PublicBlendData } from './blend.server';
import { loadProfile, type ProfilePageData } from './profile.server';

/**
 * Halaman publik yang dibatasi per IP (Orang B tiruan/haigie, review B-2). `generateMetadata` dan halaman jalan barengan,
 * jadi batasnya harus dicek SEBELUM loader yang mahal di dua-duanya. `cache` = satu hit + satu loader per request, siapa
 * pun yang manggil duluan. Kena batas = `'limited'`: metadata umum (tanpa data profil/blend) + halaman 404.
 */
export type Guarded<T> = T | null | 'limited';

export const guardedProfile = cache(async (username: string): Promise<Guarded<ProfilePageData>> => {
  const verdict = await hitLimit('publicProfile', clientIp(await headers()));
  if (!verdict.allowed) return 'limited';
  return loadProfile(username);
});

/** Kartu Blend publik (bucket halaman publik yang sama dengan halaman undangan). */
export const guardedPublicBlend = cache(async (id: string, viewerId: string | null): Promise<Guarded<PublicBlendData>> => {
  const verdict = await hitLimit('inviteView', clientIp(await headers()));
  if (!verdict.allowed) return 'limited';
  return loadPublicBlend(id, viewerId);
});

/** Data aman dipakai (bukan null / kena batas)? */
export const usable = <T,>(v: Guarded<T>): v is T => v !== null && v !== 'limited';
