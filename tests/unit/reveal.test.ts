import { describe, expect, it } from 'vitest';
import { ARM_POSES, ARMS, GRID_H, GRID_W, POSES } from '@/components/character/pixel/art';
import { CLIPS, composeAvatar } from '@/components/character/pixel/compose';
import { DUO_MOMENTS } from '@/components/character/rive-contract';
import {
  CENTER,
  FX_KINDS,
  FX_MS,
  GAP,
  MOMENT_MS,
  OFFSTAGE,
  STAGE,
  activeFx,
  entranceBeats,
  finalBeat,
  fxTimes,
  liveFx,
  marks,
  momentBeats,
  moveMs,
  stageScript,
  type Beat,
} from '@/components/reveal/choreography';
import { LEADER, LEADER_SLICES, leaderCells } from '@/components/reveal/leader';
import { MOMENT_TABLE, momentFor, type MomentCell } from '@/components/reveal/moments';
import { digitStrip } from '@/components/reveal/Odometer';
import { FX_PALETTE, HEART, KERNEL, SEAT, SPARK, TICKET, spriteOrigin, spriteRects, zapCells } from '@/components/reveal/sprites';
import { COUNT_MS, PHASES, PHASE_AT, REVEAL_MS, reached, revealAt, revealEvents } from '@/components/reveal/timeline';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import type { Relationship, Tier } from '@/lib/types';

const TIERS: Tier[] = ['cinephile', 'popcorn-buddies', 'movie-pals', 'wrong-theater', 'walkout'];
const RELS: Relationship[] = ['bestie', 'partner', 'rival', 'family'];
const CELLS = TIERS.flatMap((t) => RELS.map((r) => `${t}.${r}` as MomentCell));
/** Satu skor contoh per tier. */
const SCORE: Record<Tier, number> = { cinephile: 95, 'popcorn-buddies': 82, 'movie-pals': 64, 'wrong-theater': 45, walkout: 20 };

const lookup = (tree: unknown, key: string) => key.split('.').reduce<unknown>((node, k) => (node as Record<string, unknown> | undefined)?.[k], tree);

describe('reveal: momen (docs/moments.md)', () => {
  it('20 sel, semuanya klip v1 yang ada di artboard Duo', () => {
    expect(Object.keys(MOMENT_TABLE).sort()).toEqual([...CELLS].sort());
    for (const m of Object.values(MOMENT_TABLE)) expect(DUO_MOMENTS).toContain(m);
  });

  it('cheek-kiss cuma kalau dua pihak milih partner', () => {
    for (const t of TIERS) {
      for (const r of RELS) {
        const pick = momentFor(SCORE[t], r);
        if (pick.moment === 'cheek-kiss') expect(r).toBe('partner');
      }
    }
    expect(momentFor(95, 'partner').moment).toBe('cheek-kiss');
    expect(momentFor(95, 'bestie').moment).not.toBe('cheek-kiss');
  });

  it('tier dari skor yang dibulatkan (sama dengan angka yang tampil)', () => {
    expect(momentFor(89.5, 'bestie').tier).toBe('cinephile');
    expect(momentFor(89.4, 'bestie').tier).toBe('popcorn-buddies');
    expect(momentFor(34.5, 'rival').tier).toBe('wrong-theater');
    expect(momentFor(0, 'family').cell).toBe('walkout.family');
  });

  it('caption tiap sel ada di en & id', () => {
    for (const t of TIERS) {
      for (const r of RELS) {
        const { caption } = momentFor(SCORE[t], r);
        expect(typeof lookup(en, caption), caption).toBe('string');
        expect(typeof lookup(id, caption), caption).toBe('string');
      }
    }
  });
});

describe('reveal: timeline 12 detik', () => {
  it('fase berurutan & total 12 detik', () => {
    const times = PHASES.map((p) => PHASE_AT[p]);
    expect([...times].sort((a, b) => a - b)).toEqual(times);
    expect(REVEAL_MS).toBe(12000);
  });

  it('fase di tiap batas', () => {
    expect(revealAt(0).phase).toBe('dim');
    expect(revealAt(PHASE_AT.countdown - 1).phase).toBe('dim');
    for (const p of PHASES) expect(revealAt(PHASE_AT[p]).phase).toBe(p);
    expect(revealAt(REVEAL_MS + 5000)).toEqual({ phase: 'done', progress: 1, count: null });
  });

  it('nilai aneh nggak bikin crash', () => {
    expect(revealAt(-50).phase).toBe('dim');
    expect(revealAt(Number.NaN).phase).toBe('done');
  });

  it('hitung mundur 3-2-1, satu angka per detik', () => {
    expect(revealAt(PHASE_AT.countdown).count).toBe(3);
    expect(revealAt(PHASE_AT.countdown + COUNT_MS).count).toBe(2);
    expect(revealAt(PHASE_AT.countdown + 2 * COUNT_MS + 999).count).toBe(1);
    expect(revealAt(PHASE_AT.enter).count).toBeNull();
    expect(PHASE_AT.enter - PHASE_AT.countdown).toBe(3 * COUNT_MS);
  });

  it('progress 0..1 di dalam fase', () => {
    const mid = (PHASE_AT.score + PHASE_AT.tier) / 2;
    expect(revealAt(mid).progress).toBeCloseTo(0.5);
  });

  it('reached: elemen yang udah muncul tetap ada', () => {
    expect(reached('moment', 'score')).toBe(true);
    expect(reached('enter', 'score')).toBe(false);
    expect(reached('done', 'done')).toBe(true);
  });

  it('jadwal event: unik, urut, termasuk tiap angka hitung mundur', () => {
    const ev = revealEvents();
    expect(new Set(ev).size).toBe(ev.length);
    expect([...ev].sort((a, b) => a - b)).toEqual(ev);
    expect(ev).toContain(PHASE_AT.countdown + COUNT_MS);
    expect(ev).toContain(PHASE_AT.countdown + 2 * COUNT_MS);
    expect(ev.at(-1)).toBe(REVEAL_MS);
  });
});

describe('reveal: koreografi avatar pixel', () => {
  const checkBeat = (beat: Beat, where: string) => {
    for (const who of ['a', 'b'] as const) {
      const actor = beat[who];
      expect(Number.isInteger(actor.x), `${where} ${who}.x=${actor.x}`).toBe(true);
      expect(ARM_POSES, where).toContain(actor.arms);
      expect(CLIPS, where).toContain(actor.clip);
      expect(actor.lean ?? 0, where).toBeGreaterThanOrEqual(0);
      expect(actor.lean ?? 0, where).toBeLessThanOrEqual(2);
      if (actor.pose) expect(POSES[actor.pose], where).toBeDefined();
    }
    for (const f of beat.fx ?? []) {
      expect(FX_KINDS, where).toContain(f.kind);
      expect(f.y, where).toBeGreaterThanOrEqual(0);
      expect(f.y, where).toBeLessThanOrEqual(STAGE.h);
    }
  };

  it('jarak: posisi bulat, simetris di tengah, celah badan = gap', () => {
    for (const gap of Object.values(GAP)) {
      const m = marks(gap);
      expect(Number.isInteger(m.a) && Number.isInteger(m.b)).toBe(true);
      // Tepi badan A di kolom 16 grid-nya, tepi badan B (dicermin) di kolom 5: selisihnya = gap.
      expect(m.b + 5 - (m.a + 16)).toBe(gap);
      expect((m.a + m.b + 22) / 2).toBeCloseTo(CENTER + 0.5, 0);
    }
  });

  it.each(CELLS)('%s: beat urut, di dalam durasi momen, data valid', (cell) => {
    const beats = momentBeats(cell);
    expect(beats.length).toBeGreaterThan(1);
    expect(beats.map((b) => b.at)).toEqual([...beats.map((b) => b.at)].sort((a, b) => a - b));
    expect(beats[0]!.at).toBeGreaterThanOrEqual(0);
    expect(beats.at(-1)!.at).toBeLessThan(MOMENT_MS);
    beats.forEach((b, i) => checkBeat(b, `${cell}#${i}`));
  });

  it.each(CELLS)('%s: key efek unik di tiap beat (play) dan di pose akhir', (cell) => {
    const script = stageScript(cell);
    for (let i = 0; i < script.length; i++) {
      const keys = liveFx(script, i).map((f) => f.key);
      expect(new Set(keys).size, `${cell} beat ${i}`).toBe(keys.length);
    }
    const fin = finalBeat(cell);
    const ids = (fin.fx ?? []).map((f) => f.id ?? `${f.kind}-${f.x}-${f.y}`);
    expect(new Set(ids).size).toBe(ids.length);
    expect((fin.fx ?? []).every((f) => f.persist)).toBe(true);
  });

  it('jalan masuk dari luar panggung ke titik tengah, lalu loncat pas tier dicap', () => {
    const [first, second, , last] = entranceBeats();
    expect(first!.a.x).toBe(OFFSTAGE.a);
    expect(first!.b.x).toBe(OFFSTAGE.b);
    expect(second!.a.clip).toBe('walk');
    expect(last!.at).toBeGreaterThan(PHASE_AT.tier - PHASE_AT.enter);
    expect(last!.a.hop).toBe(1);
  });

  it('skrip panggung: momen digeser ke fase moment', () => {
    const script = stageScript('movie-pals.rival');
    const firstMoment = script[entranceBeats().length]!;
    expect(firstMoment.at).toBe(PHASE_AT.moment - PHASE_AT.enter);
  });

  it('jalan masuk muat sebelum beat berikutnya (langkah 42 ms per sel)', () => {
    const [, walk, stop] = entranceBeats();
    const dur = moveMs(OFFSTAGE.a, walk!.a.x, stop!.at - walk!.at);
    expect(dur).toBeLessThanOrEqual(stop!.at - walk!.at);
    expect(moveMs(5, 5, 100)).toBe(0);
    expect(moveMs(0, 1, 1000)).toBe(42);
    expect(moveMs(0, 1, 10)).toBe(40);
  });

  it('pose akhir: efek persist yang tersisa sesuai cerita', () => {
    const kinds = (cell: MomentCell) => (finalBeat(cell).fx ?? []).map((f) => f.kind).sort();
    expect(kinds('walkout.partner')).toEqual(['heart']); // remote dilepas, lalu pelukan
    expect(kinds('walkout.family')).toEqual(['remote']);
    expect(kinds('movie-pals.partner')).toEqual(['seats']);
    expect(kinds('wrong-theater.partner')).toEqual(['earbuds', 'notes']);
    expect(kinds('walkout.rival')).toEqual(['zap']);
    expect(kinds('walkout.bestie')).toEqual(['litter']);
    expect(finalBeat('cinephile.partner').b.lean).toBe(1);
  });

  it('hujan tiket cuma di sel cinephile.partner', () => {
    for (const cell of CELLS) expect(fxTimes(cell, 'tickets').length > 0, cell).toBe(cell === 'cinephile.partner');
  });

  it('activeFx: efek ber-id bisa pindah & dihapus', () => {
    const beats = momentBeats('walkout.partner');
    const before = activeFx(beats, 1200).filter((f) => f.kind === 'remote' && f.persist);
    expect(before).toHaveLength(1);
    const after = activeFx(beats, 1300).filter((f) => f.kind === 'remote' && f.persist);
    expect(after).toHaveLength(0);
  });

  it('semua efek sekali-main punya durasi tampil', () => {
    for (const k of FX_KINDS) expect(FX_MS[k]).toBeGreaterThanOrEqual(0);
  });
});

describe('reveal: lengan momen di avatar', () => {
  it('semua op lengan di dalam grid', () => {
    for (const [name, ops] of Object.entries(ARMS)) {
      for (const [x, y] of ops) {
        expect(x, name).toBeGreaterThanOrEqual(0);
        expect(x, name).toBeLessThan(GRID_W);
        expect(y, name).toBeGreaterThanOrEqual(0);
        expect(y, name).toBeLessThan(GRID_H);
      }
    }
  });

  it('pose lengan & kepala miring ngubah gambar, `down` nggak', () => {
    const look = { hair: 'bob', outfit: 'hoodie' };
    const base = composeAvatar(look, 'idle', 0);
    expect(composeAvatar(look, 'idle', 0, { arms: 'down' })).toEqual(base);
    for (const arms of ARM_POSES.filter((a) => a !== 'down')) expect(composeAvatar(look, 'idle', 0, { arms }), arms).not.toEqual(base);
    expect(composeAvatar(look, 'idle', 0, { lean: 1 })).not.toEqual(base);
  });

  it('nilai di luar batas dijinakin', () => {
    const look = { hair: 'bob' };
    expect(composeAvatar(look, 'idle', 0, { lean: 9 })).toEqual(composeAvatar(look, 'idle', 0, { lean: 2 }));
    expect(composeAvatar(look, 'idle', 0, { arms: 'nope' as never })).toEqual(composeAvatar(look, 'idle', 0));
  });
});

describe('reveal: sprite efek & pita film', () => {
  it('semua huruf sprite punya warna', () => {
    for (const rows of [SPARK, KERNEL, SEAT]) for (const r of spriteRects(rows)) expect(r.fill).toBeTruthy();
    expect(spriteRects(HEART, { h: '#E9462E' }).some((r) => r.fill === '#E9462E')).toBe(true);
    expect(spriteRects(TICKET, { x: '#198294' }).some((r) => r.fill === '#198294')).toBe(true);
    for (const rows of [SPARK, KERNEL, SEAT]) for (const line of rows) for (const ch of line) if (ch !== '.') expect(FX_PALETTE[ch], ch).toBeDefined();
  });

  it('origin sprite dibulatkan ke sel', () => {
    expect(spriteOrigin(SPARK, 36.5, 30)).toEqual({ x: 33, y: 27, w: 7, h: 7 });
  });

  it('zig-zag zap sepanjang jarak, naik-turun 1 sel', () => {
    const cells = zapCells(10, 1);
    expect(cells).toHaveLength(10);
    expect(new Set(cells.map((c) => c.y))).toEqual(new Set([-1, 0, 1]));
  });

  it('pita pembuka: cincin, garis bidik, 12 potong sapuan yang nutup lingkaran tanpa tumpang tindih', () => {
    const { rings, cross, slices } = leaderCells();
    expect(slices).toHaveLength(LEADER_SLICES);
    const seen = new Set<string>();
    for (const run of [...rings, ...cross, ...slices.flat()]) {
      for (let x = run.x; x < run.x + run.w; x++) {
        const k = `${x},${run.y}`;
        expect(seen.has(k), k).toBe(false);
        seen.add(k);
        expect(x).toBeLessThan(LEADER);
      }
    }
    for (const s of slices) expect(s.length).toBeGreaterThan(0);
    const sizes = slices.map((s) => s.reduce((n, r) => n + r.w, 0));
    // Potongan kira-kira sama besar (sapuan jarum rata).
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThan(Math.max(...sizes) * 0.35);
  });

  it('odometer: putaran penuh lalu berhenti di digit tujuan', () => {
    expect(digitStrip(7, 3)).toHaveLength(38);
    expect(digitStrip(7, 3).at(-1)).toBe(7);
    expect(digitStrip(0, 1)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 0]);
  });
});

describe('reveal: penjaga partner dari pilihan per anggota (review B-1)', () => {
  it('partner cuma kalau dua pilihan partner; data nggak konsisten jatuh ke bestie', async () => {
    const { verifiedRelationship } = await import('@/components/reveal/moments');
    expect(verifiedRelationship('partner', 'partner', 'partner')).toBe('partner');
    expect(verifiedRelationship('partner', 'partner', 'bestie')).toBe('bestie');
    expect(verifiedRelationship('partner', 'rival', 'partner')).toBe('bestie');
    expect(verifiedRelationship('partner', 'partner', null)).toBe('bestie');
    expect(verifiedRelationship('rival', 'rival', 'rival')).toBe('rival');
    expect(verifiedRelationship('bestie', 'partner', 'family')).toBe('bestie');
    // Hasilnya nggak pernah kasih cium pipi kalau salah satu nggak milih partner.
    expect(momentFor(95, verifiedRelationship('partner', 'partner', 'family')).moment).not.toBe('cheek-kiss');
  });
});
