import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCESSORIES, ARMS, BODY, GRID_H, GRID_W, HAIR, OUTFITS, POSES, WAVE, type Layer } from '@/components/character/pixel/art';
import { CLIPS, CLIP_TIMING, composeAvatar, headshotGrid, HEADSHOT, resolveLook, runs } from '@/components/character/pixel/compose';
import { avatarPalette, DEFAULT_SIGNATURE } from '@/components/character/pixel/palette';

const root = join(import.meta.dirname, '..', '..');

/** Katalog item dari migration (sumber slug resmi; sama dengan enum character.riv). */
function catalog(): { slug: string; kind: string; frame2d: boolean }[] {
  const sql = readFileSync(join(root, 'supabase', 'migrations', '20261209000001_items_seed.sql'), 'utf8');
  return [...sql.matchAll(/\('([a-z0-9-]+)', 'item\.[A-Za-z]+', '([a-z]+)', '[a-z]+', '[a-z]+', (?:true|false), (null|jsonb_build_object\('animated')/g)].map((m) => ({
    slug: m[1]!,
    kind: m[2]!,
    frame2d: m[3] !== 'null',
  }));
}

function layers(): [string, Layer, number][] {
  const out: [string, Layer, number][] = [['body', BODY, 0]];
  for (const [k, l] of Object.entries(HAIR)) out.push([`hair:${k}`, l, 0]);
  for (const [k, o] of Object.entries(OUTFITS)) {
    out.push([`outfit:${k}`, o.body, 0]);
    if (o.hood) out.push([`hood:${k}`, o.hood, 0]);
  }
  for (const [k, a] of Object.entries(ACCESSORIES)) {
    out.push([`acc:${k}`, a.layer, a.x0 ?? 0]);
    if (a.alt) out.push([`acc-alt:${k}`, a.alt, a.x0 ?? 0]);
  }
  return out;
}

describe('avatar pixel: gambar', () => {
  it('katalog kebaca dari migration', () => expect(catalog().length).toBe(30));

  it.each(layers())('%s muat di grid 22 × 28', (_name, layer, x0) => {
    expect(layer.y0).toBeGreaterThanOrEqual(0);
    expect(layer.y0 + layer.rows.length).toBeLessThanOrEqual(GRID_H);
    for (const row of layer.rows) {
      if (x0 === 0) expect(row.length).toBe(GRID_W);
      else expect(x0 + row.length).toBeLessThanOrEqual(GRID_W);
    }
  });

  it('semua huruf di gambar ada di palet', () => {
    const pal = avatarPalette();
    const keys = new Set<string>();
    for (const [, l] of layers()) for (const row of l.rows) for (const ch of row) if (ch !== '.') keys.add(ch);
    for (const ops of [...Object.values(POSES), ...WAVE, ...Object.values(ARMS)]) for (const [, , k] of ops) if (!['x', 'v', 't'].includes(k)) keys.add(k);
    for (const k of keys) expect(pal[k], k).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('tiap item punya wujud: rambut/outfit/pose/aksesori/aura di avatar, latar di public/art, dekorasi di public/items/frames', () => {
    for (const item of catalog()) {
      if (item.kind === 'hair') expect(HAIR[item.slug], item.slug).toBeDefined();
      else if (item.kind === 'outfit') expect(OUTFITS[item.slug], item.slug).toBeDefined();
      else if (item.kind === 'pose') expect(POSES[item.slug], item.slug).toBeDefined();
      else if (item.kind === 'accessory' || item.kind === 'aura') expect(ACCESSORIES[item.slug], item.slug).toBeDefined();
      else if (item.kind === 'backdrop') expect(existsSync(join(root, 'public', 'art', 'backdrops', `${item.slug}.png`)), item.slug).toBe(true);
      else if (item.kind === 'decoration') {
        expect(item.frame2d).toBe(true);
        for (const f of [`${item.slug}.webp`, `${item.slug}-still.webp`])
          expect(existsSync(join(root, 'public', 'items', 'frames', f)), f).toBe(true);
      } else throw new Error(`jenis item baru: ${item.kind}`);
    }
  });
});

describe('avatar pixel: susun', () => {
  const look = { hair: 'bob', outfit: 'hoodie' };

  it('ukuran grid tetap + ada garis luar', () => {
    for (const clip of CLIPS)
      for (let f = 0; f < CLIP_TIMING[clip].frames; f++) {
        const g = composeAvatar(look, clip, f);
        expect(g).toHaveLength(GRID_H);
        for (const row of g) expect(row).toHaveLength(GRID_W);
        expect(g.flat()).toContain('outline');
      }
  });

  it('deterministik', () => expect(composeAvatar(look, 'walk', 1)).toEqual(composeAvatar(look, 'walk', 1)));

  it('slug nggak dikenal → default (kayak pickEnumValue di Rive)', () => {
    expect(resolveLook({ hair: 'mohawk', outfit: 'cape', pose: 'dab', equipped: { face: 'laser-eyes' } })).toEqual({
      hair: 'default',
      outfit: 'default-outfit',
      pose: 'idle',
      accessories: [],
    });
    expect(composeAvatar({ hair: 'mohawk' })).toEqual(composeAvatar({}));
  });

  it('warna selera & kulit dari data, cuma hex valid', () => {
    expect(avatarPalette({ signatureColor: '#123456' }).g).toBe('#123456');
    expect(avatarPalette({ signatureColor: 'red; background:url(x)' }).g).toBe(DEFAULT_SIGNATURE);
    expect(avatarPalette({ skinTone: '#ABCDEF' }).s).toBe('#ABCDEF');
  });

  it('outfit pakai warna selera (bagian g)', () => {
    expect(composeAvatar({ outfit: 'turtleneck' }).flat()).toContain('g');
  });

  it('tudung gremlin nutup rambut', () => {
    const g = composeAvatar({ hair: 'long', outfit: 'horror-gremlin-hoodie' }).flat();
    expect(g).not.toContain('h');
    expect(g).toContain('q');
  });

  it('aksesori tangan disembunyikan kalau tangannya lagi dipakai', () => {
    const book = { equipped: { handL: 'animator-sketchbook' } };
    expect(composeAvatar(book).flat()).toContain('b');
    expect(composeAvatar(book, 'wave', 0).flat()).not.toContain('b');
    expect(composeAvatar({ ...book, pose: 'popcorn-hold' }).flat()).not.toContain('b');
    const hourglass = { equipped: { handR: 'time-traveler-hourglass' } };
    expect(composeAvatar(hourglass).flat()).toContain('Y');
    expect(composeAvatar({ ...hourglass, pose: 'thinker' }).flat()).not.toContain('Y');
  });

  it('frame klip beda-beda (kalau nggak, animasinya diam)', () => {
    // walk: 0 & 2 sama-sama posisi netral, 1 & 3 kaki kiri/kanan diangkat → 3 pose.
    const expected = { idle: 2, sit: 2, wave: 2, walk: 3 } as const;
    for (const clip of CLIPS) {
      const frames = Array.from({ length: CLIP_TIMING[clip].frames }, (_, f) => JSON.stringify(composeAvatar(look, clip, f)));
      expect(new Set(frames).size, clip).toBe(expected[clip]);
    }
  });

  it('headshot 16 × 16 berisi kepala', () => {
    const h = headshotGrid(composeAvatar(look));
    expect(h).toHaveLength(HEADSHOT.size);
    for (const row of h) expect(row).toHaveLength(HEADSHOT.size);
    expect(h.flat()).toContain('e');
  });

  it('runs nggak ngilangin sel', () => {
    const g = composeAvatar(look);
    const filled = g.flat().filter(Boolean).length;
    expect(runs(g).reduce((n, r) => n + r.w, 0)).toBe(filled);
  });
});

describe('itemKey', () => {
  it('slug -> key nama item sama persis dengan name_key di seed, dan semuanya ada di messages', async () => {
    const { itemKey } = await import('@/components/identity/item-key');
    const sql = readFileSync(join(root, 'supabase', 'migrations', '20261209000001_items_seed.sql'), 'utf8');
    const pairs = [...sql.matchAll(/\('([a-z0-9-]+)', '(item\.[A-Za-z]+)'/g)].map((m) => [m[1]!, m[2]!] as const);
    expect(pairs.length).toBeGreaterThanOrEqual(30);
    const en = JSON.parse(readFileSync(join(root, 'messages', 'en.json'), 'utf8')) as { item: Record<string, string> };
    for (const [slug, key] of pairs) {
      expect(itemKey(slug)).toBe(key);
      expect(en.item[key.slice('item.'.length)]).toBeTruthy();
    }
  });
});
