import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import { tierLabelKey } from '@/lib/engine/tier';
import { TMDB_GENRES } from '@/lib/tmdb/genres';

/**
 * Teks UI cuma lewat messages/<locale>.json (CLAUDE.md). Tes ini mastiin:
 * 1. en dan id punya key yang sama persis, dengan parameter {..} yang sama.
 * 2. Semua key yang dihasilkan kode (tier, rak, alasan, persona, genre, item, badge, kode error API) ada.
 */
const root = join(import.meta.dirname, '..', '..');

type Tree = { [key: string]: string | Tree };

function flatten(tree: Tree, prefix = ''): Map<string, string> {
  const out = new Map<string, string>();
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out.set(path, value);
    else for (const [k, v] of flatten(value, path)) out.set(k, v);
  }
  return out;
}

/** Nama parameter ICU tingkat atas: {name}, {count, plural, ...}. */
function params(message: string): string[] {
  const names = new Set<string>();
  let depth = 0;
  for (let i = 0; i < message.length; i++) {
    const ch = message[i];
    if (ch === '{') {
      if (depth === 0) {
        const match = /^\{\s*([A-Za-z0-9_]+)/.exec(message.slice(i));
        if (match?.[1]) names.add(match[1]);
      }
      depth++;
    } else if (ch === '}') depth = Math.max(0, depth - 1);
  }
  return [...names].sort();
}

const EN = flatten(en as unknown as Tree);
const ID = flatten(id as unknown as Tree);

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name.startsWith('.')) continue;
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sourceFiles(path, out);
    else if (/\.(ts|tsx)$/.test(name) && !/\.test\.tsx?$/.test(name)) out.push(path);
  }
  return out;
}

const read = (rel: string) => readFileSync(join(root, rel), 'utf8');
const unionValues = (source: string, typeName: string) => {
  const body = new RegExp(`export type ${typeName} =([^;]+);`).exec(source)?.[1] ?? '';
  return [...body.matchAll(/'([^']+)'/g)].map((m) => m[1] as string);
};

describe('messages en = id', () => {
  it('key-nya sama persis', () => {
    expect([...ID.keys()].sort()).toEqual([...EN.keys()].sort());
  });

  it('parameter {..} tiap key sama', () => {
    const mismatched = [...EN].filter(([key, value]) => ID.has(key) && params(value).join() !== params(ID.get(key) ?? '').join());
    expect(mismatched.map(([key]) => key)).toEqual([]);
  });

  it('nggak ada teks kosong', () => {
    expect([...EN, ...ID].filter(([, v]) => !v.trim()).map(([k]) => k)).toEqual([]);
  });
});

describe('key yang dihasilkan kode ada di messages', () => {
  const types = read('lib/types.ts');

  const expected: Record<string, string[]> = {
    tier: (['bestie', 'partner', 'rival', 'family'] as const).flatMap((rel) =>
      Array.from({ length: 101 }, (_, score) => tierLabelKey(score, rel)),
    ),
    shelf: ['watchTogether', 'oneHasSeen', 'comingSoon', 'seenTogether'].map((k) => `shelf.${k}`),
    recWhy: unionValues(types, 'RecReason').map((k) => `recWhy.${k}`),
    reason: [...types.matchAll(/'(reason\.[A-Za-z.]+)'/g)].map((m) => m[1] as string),
    persona: unionValues(types, 'PersonaKey').map((k) => `persona.${k}`),
    duoPersona: unionValues(types, 'DuoPersonaKey').map((k) => `duoPersona.${k}`),
    genre: Object.values(TMDB_GENRES).map((slug) => `genre.${slug}`),
    item: [...read('supabase/migrations/20261209000001_items_seed.sql').matchAll(/'(item\.[A-Za-z0-9]+)'/g)].map((m) => m[1] as string),
    badge: ['inSync', 'biggestFight', 'telepathy'].map((k) => `badge.${k}`),
    relationship: ['bestie', 'partner', 'rival', 'family'].map((k) => `relationship.${k}`),
  };

  it.each(Object.entries(expected))('%s', (_, keys) => {
    expect(keys.length).toBeGreaterThan(0);
    expect([...new Set(keys)].filter((k) => !EN.has(k))).toEqual([]);
  });

  it('semua kode error API punya teks error.<kode>', () => {
    const codes = new Set<string>([
      // Kode yang dirangkai dari variabel (feed RSS, captcha, mapping RPC loadout, BlendErrorCode).
      'invalid_username', 'not_found', 'unavailable', 'too_large',
      'captcha_missing', 'captcha_failed', 'captcha_unconfigured',
      'not_owned', 'item_not_found', 'wrong_slot', 'not_member',
    ]);
    const pattern = /(?:HttpError|BlendError|PfpError)\('([a-z_]+)'|fail\('([a-z_]+)'/g;
    for (const file of [...sourceFiles(join(root, 'app', 'api')), ...sourceFiles(join(root, 'lib'))]) {
      for (const m of readFileSync(file, 'utf8').matchAll(pattern)) codes.add((m[1] ?? m[2]) as string);
    }
    expect(codes.size).toBeGreaterThan(20);
    expect([...codes].filter((code) => !EN.has(`error.${code}`)).sort()).toEqual([]);
  });
});
