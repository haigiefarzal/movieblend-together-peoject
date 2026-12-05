import { timingSafeEqual } from 'node:crypto';

/** Cek `Authorization: Bearer <secret>` dengan perbandingan waktu-konstan. Secret kosong = selalu tolak. */
export function hasBearer(headers: Headers, secret: string | undefined): boolean {
  if (!secret || secret.length < 16) return false;
  const got = Buffer.from(headers.get('authorization') ?? '');
  const want = Buffer.from(`Bearer ${secret}`);
  return got.length === want.length && timingSafeEqual(got, want);
}
