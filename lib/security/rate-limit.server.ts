import 'server-only';
import { serverEnv } from '@/lib/env.server';
import { logError } from '@/lib/ops/log.server';
import { createAdminClient } from '@/lib/supabase/admin';
import { hashSubject } from './ip';
import { LIMITS, type LimitName } from './limits';

export interface LimitVerdict {
  allowed: boolean;
  remaining: number;
  resetAt: Date;
}

/** Tempat nyimpen hitungan. Produksi: Postgres (`rate_limit_hit`, atomik). Tes: memori. */
export interface RateLimitStore {
  hit(key: string, max: number, windowSec: number): Promise<LimitVerdict>;
  /** Cek tanpa nambah hitungan. */
  peek(key: string, max: number, windowSec: number): Promise<LimitVerdict>;
}

export function postgresRateLimitStore(): RateLimitStore {
  return {
    hit: (key, max, windowSec) => call('rate_limit_hit', key, max, windowSec),
    peek: (key, max, windowSec) => call('rate_limit_peek', key, max, windowSec),
  };
}

async function call(fn: 'rate_limit_hit' | 'rate_limit_peek', key: string, max: number, windowSec: number): Promise<LimitVerdict> {
  const { data, error } = await createAdminClient().rpc(fn, { p_key: key, p_limit: max, p_window_seconds: windowSec });
  if (error) throw error;
  const row = Array.isArray(data) ? data[0] : data;
  if (!row) throw new Error(`${fn}: kosong`);
  return { allowed: row.allowed, remaining: row.remaining, resetAt: new Date(row.reset_at) };
}

/** Jendela tetap di memori. Buat tes dan skrip lokal, bukan produksi (tiap instance punya hitungan sendiri). */
export function memoryRateLimitStore(now: () => number = Date.now): RateLimitStore {
  const counts = new Map<string, number>();
  const verdict = (key: string, max: number, windowSec: number, add: number): LimitVerdict => {
    const start = Math.floor(now() / 1000 / windowSec) * windowSec;
    const k = `${key}@${start}`;
    const count = (counts.get(k) ?? 0) + add;
    if (add) counts.set(k, count);
    // peek: "masih boleh satu lagi?" (sama dengan yang bakal dijawab hit berikutnya).
    const effective = add ? count : count + 1;
    return { allowed: effective <= max, remaining: Math.max(max - effective, 0), resetAt: new Date((start + windowSec) * 1000) };
  };
  return {
    hit: async (key, max, windowSec) => verdict(key, max, windowSec, 1),
    peek: async (key, max, windowSec) => verdict(key, max, windowSec, 0),
  };
}

let store: RateLimitStore | null = null;

/** Buat tes: ganti store (null = balik ke Postgres). */
export function setRateLimitStore(next: RateLimitStore | null) {
  store = next;
}

/**
 * Catat satu hit buat aturan `name` dan subjek-nya (id user, IP, atau kunci lain).
 * Subjek selalu di-HMAC dulu. Kalau store-nya gagal (database lagi gangguan): lolos tapi dicatat,
 * biar gangguan limiter nggak bikin seluruh aplikasi mati.
 */
export function hitLimit(name: LimitName, subject: string): Promise<LimitVerdict> {
  return apply('hit', name, subject);
}

/** Masih di bawah batas? Nggak nambah hitungan (pasangannya: hitLimit setelah aksinya beneran kejadian). */
export function peekLimit(name: LimitName, subject: string): Promise<LimitVerdict> {
  return apply('peek', name, subject);
}

async function apply(op: 'hit' | 'peek', name: LimitName, subject: string): Promise<LimitVerdict> {
  const rule = LIMITS[name];
  const key = `${name}:${hashSubject(subject, serverEnv('SUPABASE_SECRET_KEY'))}`;
  try {
    return await (store ?? postgresRateLimitStore())[op](key, rule.max, rule.windowSec);
  } catch (error) {
    logError('rate-limit', error);
    return { allowed: true, remaining: rule.max, resetAt: new Date(Date.now() + rule.windowSec * 1000) };
  }
}

export function retryAfterSeconds(verdict: LimitVerdict, now = Date.now()): number {
  return Math.max(1, Math.ceil((verdict.resetAt.getTime() - now) / 1000));
}
