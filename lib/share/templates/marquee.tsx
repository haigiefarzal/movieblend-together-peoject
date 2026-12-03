/* eslint-disable @next/next/no-img-element -- next/og (Satori) cuma ngerti <img> biasa */
import type { ShareCardData } from '@/lib/share/render/data';
import { SHARE_FONT } from '@/lib/share/render/fonts';
import { along, hexToRgb, mix, rgbToHex, type LightSpec, type Rgb } from '@/lib/share/render/light';
import { BRAND_GRADIENT, type ShareFormat } from '@/lib/share/render/formats';
import { fitCell, motifSprite, SPRITE_BOX, spriteRuns, type Motif, type SpriteKey } from './sprites';

/**
 * Kartu share "Marquee" (A, hari 12–14; B review). Bahasa "momen blend" dari docs/design-brief-v2.md:
 * dua lampu (warna selera A & B, fallback gradasi logo) yang ketemu di tengah, dipecah jadi pixel + dither,
 * angka skor raksasa, satu sprite pixel ikut genre film #1 (ember popcorn, hantu, hati, ...) berwarna dua orang,
 * garis horizon 6 warna logo.
 *
 * Kontrak tetap: ({ data, assets }) -> JSX Satori (flexbox, <img> biasa). Tier dari data.tierLabel (tierLabelKey),
 * tanpa rating detail. Logo = gambar mark asli (docs/brand.md), wordmark nggak diketik ulang.
 */

const INK = {
  bg: '#212830', // arang logo
  bgDeep: '#161B21', // garis luar sprite, celah garis horizon
  text: '#F0EFED', // gading
  muted: '#B7BBC2', // abu wordmark
  soft: '#D5D7DB', // teks kedua di atas cahaya (abu wordmark kurang kontras di atas oranye)
} as const;

/** Garis horizon = 6 warna logo, urut (docs/brand.md). Selalu warna brand, bukan warna selera. */
const HORIZON = ['#ED7524', '#E9462E', '#A12A7B', '#663698', '#2C5C8B', '#198294'] as const;

/** Gradasi lampu: kalau dua-duanya warna default, lewat magenta & ungu logo; kalau warna selera sendiri, A -> B langsung. */
function lightStops(colors: ShareCardData['colors']): Rgb[] {
  const brand = colors.a === BRAND_GRADIENT.a && colors.b === BRAND_GRADIENT.b;
  return brand ? ['#ED7524', '#A12A7B', '#663698', '#198294'].map(hexToRgb) : [hexToRgb(colors.a), hexToRgb(colors.b)];
}

interface Layout {
  pad: number;
  landscape: boolean;
  score: number; // ukuran font angka (2 digit)
  tier: number;
  persona: number;
  fun: number | null; // null = nggak tampil di format ini
  names: number;
  poster: { w: number; h: number; gap: number; rank: number; label: number } | null;
  /**
   * Sprite: `cell` = ukuran sel ember popcorn (motif lain diskalain ngisi kotak yang sama, SPRITE_BOX).
   * 'top' = sejajar nama (kanan atas), 'score' = sebelah angka, 'side' = kolom kanan (landscape).
   */
  sprite: { cell: number; slot: 'top' | 'score' | 'side'; x?: number; y?: number };
  light: Pick<LightSpec, 'a' | 'b' | 'cell' | 'stars' | 'calm'>;
  /** Portrait tanpa poster (rak belum jadi): sprite pindah ke bawah, besar, dan lampu B ikut turun. */
  empty?: { cell: number; b: LightSpec['b']; calm: NonNullable<LightSpec['calm']>; stars: NonNullable<LightSpec['stars']> };
  mark: number;
  gap: number; // jarak antar blok utama
}

const LAYOUTS: Record<ShareFormat, Layout> = {
  story: {
    pad: 80,
    landscape: false,
    score: 360,
    tier: 88,
    persona: 34,
    fun: 30,
    names: 34,
    poster: { w: 276, h: 414, gap: 46, rank: 72, label: 30 },
    sprite: { cell: 14, slot: 'top' },
    light: {
      cell: 12,
      a: { x: 320, y: 660, r: 660 },
      b: { x: 850, y: 300, r: 640 },
      stars: [
        { x: 140, y: 330, big: true },
        { x: 560, y: 250 },
        { x: 1006, y: 560, big: true },
      ],
      calm: [{ y0: 1330, y1: 1920, fade: 220 }],
    },
    empty: {
      cell: 22,
      b: { x: 620, y: 1420, r: 720 },
      calm: [{ y0: 1760, y1: 1920, fade: 120 }],
      stars: [
        { x: 930, y: 190, big: true },
        { x: 1000, y: 640 },
        { x: 170, y: 1480, big: true },
        { x: 930, y: 1200 },
      ],
    },
    mark: 76,
    gap: 40,
  },
  post: {
    pad: 72,
    landscape: false,
    score: 260,
    tier: 72,
    persona: 30,
    fun: null,
    names: 30,
    poster: { w: 224, h: 336, gap: 24, rank: 58, label: 26 },
    sprite: { cell: 11, slot: 'score' },
    light: {
      cell: 12,
      a: { x: 420, y: 420, r: 560 },
      b: { x: 900, y: 320, r: 520 },
      stars: [
        { x: 1000, y: 110, big: true },
        { x: 600, y: 150 },
      ],
      calm: [{ y0: 820, y1: 1350, fade: 180 }],
    },
    empty: {
      cell: 16,
      b: { x: 640, y: 960, r: 560 },
      calm: [{ y0: 1220, y1: 1350, fade: 100 }],
      stars: [
        { x: 1000, y: 110, big: true },
        { x: 200, y: 1060 },
      ],
    },
    mark: 64,
    gap: 28,
  },
  x: {
    pad: 64,
    landscape: true,
    score: 200,
    tier: 60,
    persona: 26,
    fun: null,
    names: 26,
    poster: null,
    sprite: { cell: 14, slot: 'side', x: 830, y: 128 },
    light: {
      cell: 12,
      a: { x: 800, y: 300, r: 480 },
      b: { x: 1110, y: 380, r: 460 },
      stars: [
        { x: 1130, y: 96, big: true },
        { x: 720, y: 130 },
      ],
      calm: [{ y0: 600, y1: 675, fade: 60 }],
    },
    mark: 52,
    gap: 20,
  },
  og: {
    pad: 60,
    landscape: true,
    score: 190,
    tier: 56,
    persona: 25,
    fun: null,
    names: 25,
    poster: null,
    sprite: { cell: 13, slot: 'side', x: 840, y: 118 },
    light: {
      cell: 12,
      a: { x: 800, y: 280, r: 460 },
      b: { x: 1110, y: 360, r: 440 },
      stars: [
        { x: 1130, y: 88, big: true },
        { x: 720, y: 116 },
      ],
      calm: [{ y0: 560, y1: 630, fade: 60 }],
    },
    mark: 48,
    gap: 18,
  },
};

/** Spesifikasi lampu buat light.server.ts; dipisah dari JSX biar dihitung sekali & bisa di-cache. */
export function marqueeLight(data: ShareCardData): LightSpec {
  const l = LAYOUTS[data.format];
  const empty = emptyShelf(data, l);
  return {
    width: data.width,
    height: data.height,
    ...l.light,
    ...(empty ? { b: empty.b, calm: empty.calm, stars: empty.stars } : {}),
    stops: lightStops(data.colors),
    background: hexToRgb(INK.bg),
  };
}

/** Portrait yang nggak punya poster buat ditampilkan -> pakai tata letak "rak kosong". */
function emptyShelf(data: ShareCardData, l: Layout): Layout['empty'] | null {
  return !l.landscape && l.empty && (!l.poster || data.posters.length === 0) ? l.empty : null;
}

/**
 * Sprite pahlawan kartu. Digambar di kotak tetap (SPRITE_BOX × cell) dan nempel ke bawah-tengah kotak,
 * jadi ganti motif nggak ngegeser tata letak.
 */
function Sprite({ motif, cell, s, colors }: { motif: Motif; cell: number; s: number; colors: ShareCardData['colors'] }) {
  const a = hexToRgb(colors.a);
  const b = hexToRgb(colors.b);
  const dark: Rgb = [22, 27, 33];
  const palette: Record<SpriteKey, string> = {
    outline: INK.bgDeep,
    light: INK.text,
    lightShade: '#CFC9BE',
    gold: '#F2C96B',
    goldShade: '#D3A44A',
    ink: '#353B45',
    a: colors.a,
    aShade: rgbToHex(mix(a, dark, 0.28)),
    b: colors.b,
    bShade: rgbToHex(mix(b, dark, 0.28)),
  };
  const grid = motifSprite(motif);
  const box = { width: SPRITE_BOX.width * cell, height: SPRITE_BOX.height * cell };
  const px = fitCell(grid, box) * s; // sel bulat di skala 1, baru dikali skala: piksel tetap tajam di @2x
  const w = grid[0]!.length;
  const h = grid.length;
  return (
    <div style={{ display: 'flex', width: box.width * s, height: box.height * s, alignItems: 'flex-end', justifyContent: 'center' }}>
      <svg width={w * px} height={h * px} viewBox={`0 0 ${w} ${h}`} shapeRendering="crispEdges">
        {spriteRuns(grid).map((r) => (
          <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.w} height={1} fill={palette[r.key]} />
        ))}
      </svg>
    </div>
  );
}

function Horizon({ s, width }: { s: number; width?: number }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', width: width ?? '100%' }}>
      {HORIZON.map((c, i) => (
        <div key={c} style={{ display: 'flex', height: 6 * s, marginTop: i === 0 ? 0 : 2 * s, backgroundColor: c }} />
      ))}
    </div>
  );
}

function Score({ value, size, color }: { value: number; size: number; color: string }) {
  // 3 digit (100) dikecilin biar muat; tanda persen kecil di atas, kayak harga tiket.
  const fontSize = value >= 100 ? size * 0.8 : size;
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', marginTop: fontSize * 0.06 }}>
      <div style={{ fontFamily: SHARE_FONT.display, fontWeight: 900, fontSize, lineHeight: 0.84, letterSpacing: -0.045 * fontSize, color }}>{String(value)}</div>
      <div style={{ fontFamily: SHARE_FONT.display, fontWeight: 800, fontSize: fontSize * 0.3, lineHeight: 1, marginLeft: fontSize * 0.05, color }}>%</div>
    </div>
  );
}

function Posters({ data, s, l }: { data: ShareCardData; s: number; l: NonNullable<Layout['poster']> }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', fontFamily: SHARE_FONT.body, fontWeight: 600, fontSize: l.label * s, color: INK.text, marginBottom: l.label * 0.6 * s }}>{data.shelfLabel}</div>
      <div style={{ display: 'flex', gap: l.gap * s }}>
        {data.posters.map((src, i) => (
          <div key={src} style={{ display: 'flex', position: 'relative', width: l.w * s, height: l.h * s }}>
            <img src={src} width={l.w * s} height={l.h * s} style={{ borderRadius: 12 * s, objectFit: 'cover' }} alt="" />
            {/* Nomor urut = urutan togetherScore. Tab arang ala sobekan tiket, angka pixel. */}
            <div
              style={{
                position: 'absolute',
                left: 0,
                top: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: l.rank * s,
                height: l.rank * s,
                backgroundColor: INK.bg,
                borderBottomRightRadius: 12 * s,
                borderTopLeftRadius: 12 * s,
                fontFamily: SHARE_FONT.pixel,
                fontSize: l.rank * 0.86 * s,
                lineHeight: 1,
                color: INK.text,
              }}
            >
              {String(i + 1)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function Names({ data, s, size }: { data: ShareCardData; s: number; size: number }) {
  const both = data.names.a && data.names.b;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', fontFamily: SHARE_FONT.body }}>
      {both ? <div style={{ display: 'flex', fontWeight: 600, fontSize: size * s, color: INK.text }}>{`${data.names.a} × ${data.names.b}`}</div> : null}
      <div style={{ display: 'flex', fontSize: size * 0.82 * s, color: INK.muted, marginTop: both ? 4 * s : 0 }}>{data.relationshipLabel}</div>
    </div>
  );
}

function Mark({ src, size }: { src: string; size: number }) {
  return <img src={src} height={size} width={size * (480 / 383)} alt="" />;
}

function SiteLine({ data, s, l }: { data: ShareCardData; s: number; l: Layout }) {
  const credit = data.posters.length > 0 && l.poster ? data.posterCredit : null;
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', fontFamily: SHARE_FONT.body }}>
      {data.siteHost ? <div style={{ display: 'flex', fontWeight: 600, fontSize: (l.landscape ? 22 : 28) * s, color: INK.text }}>{data.siteHost}</div> : null}
      {credit ? <div style={{ display: 'flex', fontSize: 18 * s, color: INK.muted, marginTop: 6 * s }}>{credit}</div> : null}
    </div>
  );
}

export function MarqueeTemplate({ data, logoSrc, lightSrc }: { data: ShareCardData; logoSrc: string; lightSrc: string }) {
  const s = data.scale;
  const l = LAYOUTS[data.format];
  const stops = lightStops(data.colors);
  // Satu warna teks per kartu, senada dengan lampunya: gading yang sedikit kecampur warna tengah blend.
  const scoreColor = rgbToHex(mix(hexToRgb(INK.text), along(stops, 0.5), 0.14));
  const sprite = <Sprite motif={data.motif} cell={l.sprite.cell} s={s} colors={data.colors} />;
  const textWidth = (l.landscape ? 640 : data.width - l.pad * 2) * s;

  const score = <Score value={data.score} size={l.score * s} color={scoreColor} />;
  const words = (
    <div style={{ display: 'flex', flexDirection: 'column', maxWidth: textWidth }}>
      <div
        style={{
          display: 'flex',
          fontFamily: SHARE_FONT.display,
          fontWeight: 800,
          fontSize: l.tier * s,
          lineHeight: 1.02,
          letterSpacing: -0.02 * l.tier * s,
          color: INK.text,
          marginTop: l.tier * 0.3 * s,
        }}
      >
        {data.tierLabel}
      </div>
      <div style={{ display: 'flex', fontFamily: SHARE_FONT.body, fontSize: l.persona * s, color: INK.soft, marginTop: l.persona * 0.55 * s }}>{data.duoPersona}</div>
      {l.fun && data.funLine ? (
        <div style={{ display: 'flex', fontFamily: SHARE_FONT.body, fontSize: l.fun * s, lineHeight: 1.3, color: INK.text, marginTop: l.fun * 0.45 * s, maxWidth: 820 * s }}>{data.funLine}</div>
      ) : null}
    </div>
  );

  const backdrop = <img src={lightSrc} width={data.width * s} height={data.height * s} style={{ position: 'absolute', left: 0, top: 0 }} alt="" />;

  if (l.landscape) {
    return (
      <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', backgroundColor: INK.bg, color: INK.text }}>
        {backdrop}
        <div style={{ display: 'flex', position: 'absolute', left: (l.sprite.x ?? 0) * s, top: (l.sprite.y ?? 0) * s }}>{sprite}</div>
        {/* Garis horizon nutup kartu di tepi bawah, selebar kartu. */}
        <div style={{ display: 'flex', position: 'absolute', left: 0, right: 0, bottom: 0 }}>
          <Horizon s={s} />
        </div>
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            width: '100%',
            height: '100%',
            padding: `${l.pad * s}px ${l.pad * s}px ${(l.pad * 0.6 + 46) * s}px`,
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <Names data={data} s={s} size={l.names} />
            <div style={{ display: 'flex', marginTop: l.gap * s }}>{score}</div>
            {words}
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
            <Mark src={logoSrc} size={l.mark * s} />
            <SiteLine data={data} s={s} l={l} />
          </div>
        </div>
      </div>
    );
  }

  const showPosters = l.poster && data.posters.length > 0;
  const empty = emptyShelf(data, l);
  return (
    <div style={{ display: 'flex', position: 'relative', width: '100%', height: '100%', backgroundColor: INK.bg, color: INK.text }}>
      {backdrop}
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', width: '100%', height: '100%', padding: l.pad * s }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <Names data={data} s={s} size={l.names} />
            {l.sprite.slot === 'top' && !empty ? sprite : null}
          </div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', marginTop: l.gap * s }}>
            {score}
            {l.sprite.slot === 'score' && !empty ? sprite : null}
          </div>
          {words}
          <div style={{ display: 'flex', marginTop: l.gap * 1.4 * s }}>
            <Horizon s={s} />
          </div>
          {showPosters ? (
            <div style={{ display: 'flex', marginTop: l.gap * s }}>
              <Posters data={data} s={s} l={l.poster!} />
            </div>
          ) : null}
        </div>
        {empty ? (
          <div style={{ display: 'flex', flexGrow: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Sprite motif={data.motif} cell={empty.cell} s={s} colors={data.colors} />
          </div>
        ) : null}
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
          <Mark src={logoSrc} size={l.mark * s} />
          <SiteLine data={data} s={s} l={l} />
        </div>
      </div>
    </div>
  );
}
