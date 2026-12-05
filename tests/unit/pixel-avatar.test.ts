import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ACCESSORIES, ARMS, BODY, colorKey, GRID_H, GRID_W, HAIR, OUTFITS, POSES, WAVE, type Layer } from '@/components/character/pixel/art';
import { CLIPS, CLIP_TIMING, composeAvatar, headshotGrid, HEADSHOT, resolveLook, runs } from '@/components/character/pixel/compose';
import { avatarPalette, DEFAULT_SIGNATURE } from '@/components/character/pixel/palette';

const root = join(import.meta.dirname, '..', '..');

/** Migration yang berisi baris katalog item: seed v1 + koleksi kostum film (docs/film-costumes.md). */
const ITEM_MIGRATIONS = ['20261209000001_items_seed.sql', '20261216000001_film_costumes.sql'] as const;
const migration = (file: string) => readFileSync(join(root, 'supabase', 'migrations', file), 'utf8');

/** Katalog item dari migration (sumber slug resmi; sama dengan enum character.riv). */
function catalog(files: readonly string[] = ITEM_MIGRATIONS): { slug: string; kind: string; frame2d: boolean }[] {
  return files.flatMap((file) =>
    [...migration(file).matchAll(/\('([a-z0-9-]+)', 'item\.[A-Za-z]+', '([a-z]+)', '[a-z]+', '[a-z]+', (?:true|false), (null|jsonb_build_object\('animated')/g)].map((m) => ({
      slug: m[1]!,
      kind: m[2]!,
      frame2d: m[3] !== 'null',
    })),
  );
}

/** [nama, layer, x0, slug pemilik warna] — angka di gambar dibaca lewat `colors` item itu. */
function layers(): [string, Layer, number, string | null][] {
  const out: [string, Layer, number, string | null][] = [['body', BODY, 0, null]];
  for (const [k, l] of Object.entries(HAIR)) out.push([`hair:${k}`, l, 0, null]);
  for (const [k, o] of Object.entries(OUTFITS)) {
    out.push([`outfit:${k}`, o.body, 0, k]);
    if (o.hood) out.push([`hood:${k}`, o.hood, 0, k]);
    if (o.back) out.push([`back:${k}`, o.back, 0, k]);
  }
  for (const [k, a] of Object.entries(ACCESSORIES)) {
    out.push([`acc:${k}`, a.layer, a.x0 ?? 0, k]);
    if (a.alt) out.push([`acc-alt:${k}`, a.alt, a.x0 ?? 0, k]);
  }
  return out;
}

const FILM_SLUGS = () => catalog(['20261216000001_film_costumes.sql']).map((i) => i.slug);

describe('avatar pixel: gambar', () => {
  it('katalog kebaca dari migration (30 v1 + koleksi film)', () => {
    expect(catalog(['20261209000001_items_seed.sql']).length).toBe(30);
    expect(FILM_SLUGS().length).toBeGreaterThanOrEqual(15);
    const slugs = catalog().map((i) => i.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it.each(layers())('%s muat di grid 22 × 28', (_name, layer, x0) => {
    expect(layer.y0).toBeGreaterThanOrEqual(0);
    expect(layer.y0 + layer.rows.length).toBeLessThanOrEqual(GRID_H);
    for (const row of layer.rows) {
      if (x0 === 0) expect(row.length).toBe(GRID_W);
      else expect(x0 + row.length).toBeLessThanOrEqual(GRID_W);
    }
  });

  it('semua huruf di gambar ada di palet (angka = warna milik item itu sendiri)', () => {
    const pal = avatarPalette();
    const keys = new Set<string>();
    for (const [, l, , owner] of layers())
      for (const row of l.rows) for (const ch of row) if (ch !== '.') keys.add(/[0-9]/.test(ch) && owner ? colorKey(owner, ch) : ch);
    for (const o of Object.values(OUTFITS)) for (const k of [o.sleeve, o.sleeveShade]) if (!/[0-9]/.test(k)) keys.add(k);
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

describe('avatar pixel: kostum film', () => {
  const pal = avatarPalette();

  it('tiap kostum film disusun di semua klip tanpa kunci warna yang hilang', () => {
    for (const slug of FILM_SLUGS()) {
      const outfit = OUTFITS[slug] ? slug : undefined;
      const socket = migration('20261216000001_film_costumes.sql').match(new RegExp(`'socket', '([A-Za-z]+)', 'value', '${slug}'`))?.[1];
      const equipped = ACCESSORIES[slug] && socket ? { [socket]: slug } : undefined;
      for (const clip of CLIPS)
        for (let f = 0; f < CLIP_TIMING[clip].frames; f++)
          for (const k of composeAvatar({ outfit, equipped }, clip, f).flat())
            if (k && k !== 'outline') expect(pal[k], `${slug} ${clip}:${f} ${k}`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('angka warna per item nggak rebutan (Superman 1 ≠ Flash 1)', () => {
    expect(pal[colorKey('superman-justice-league', '1')]).not.toBe(pal[colorKey('the-flash-justice-league', '1')]);
    const g = composeAvatar({ outfit: 'superman-justice-league' }).flat();
    expect(g).toContain(colorKey('superman-justice-league', '1'));
    expect(g.some((k) => k?.startsWith('the-flash-justice-league:'))).toBe(false);
  });

  it('jubah keliatan di luar badan (lapisan back)', () => {
    for (const slug of ['superman-justice-league', 'batman-justice-league']) {
      const g = composeAvatar({ outfit: slug });
      const outside = g.flatMap((row, y) => row.filter((k, x) => k?.startsWith(`${slug}:`) && y >= 13 && (x <= 4 || x >= 17)));
      expect(outside.length, slug).toBeGreaterThan(0);
    }
  });

  it('topeng / cowl nutup rambut', () => {
    for (const slug of ['batman-justice-league', 'the-flash-justice-league']) {
      const g = composeAvatar({ hair: 'long', outfit: slug }).flat();
      expect(g, slug).not.toContain('h');
    }
  });

  it('lengan ikut warna kostum pas dadah', () => {
    const g = composeAvatar({ outfit: 'superman-justice-league' }, 'wave', 0).flat();
    expect(g.filter((k) => k === colorKey('superman-justice-league', '1')).length).toBeGreaterThan(0);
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
    const pairs = ITEM_MIGRATIONS.flatMap((f) => [...migration(f).matchAll(/\('([a-z0-9-]+)', '(item\.[A-Za-z]+)'/g)].map((m) => [m[1]!, m[2]!] as const));
    expect(pairs.length).toBeGreaterThanOrEqual(45);
    for (const locale of ['en', 'id']) {
      const messages = JSON.parse(readFileSync(join(root, 'messages', `${locale}.json`), 'utf8')) as { item: Record<string, string> };
      for (const [slug, key] of pairs) {
        expect(itemKey(slug)).toBe(key);
        expect(messages.item[key.slice('item.'.length)], `${locale} ${key}`).toBeTruthy();
      }
    }
  });
});
