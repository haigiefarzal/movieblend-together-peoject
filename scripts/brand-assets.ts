/**
 * Turunan aset brand dari logo ASLI di public/brand/ (docs/brand.md).
 * Cuma crop ke kotak logo + resize (+ kanvas arang buat ikon/OG). File asli nggak pernah ditulis.
 *
 *   pnpm brand:assets
 *
 * Hasil (di-commit, jangan diedit tangan — jalankan ulang script ini kalau logo asli berubah):
 *   app/icon.png, app/apple-icon.png             favicon & apple-touch-icon (konvensi file Next)
 *   public/icons/icon-192.png, icon-512.png       ikon PWA
 *   public/icons/icon-maskable-512.png            ikon PWA maskable (zona aman 80%)
 *   public/brand/derived/logo-clear.webp,         logo terpotong buat tampil di web (transparan, HD; nama baru 5 Des
 *     mark-clear.webp                             biar cache browser/CDN versi berlatar arang nggak kepakai lagi)
 *   public/brand/derived/logo-email.png           logo buat email login (PNG transparan, 2× dari 128 px; supabase/templates/)
 *   public/og/movieblend-og.png                   OG image default 1200×630
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp, { type Sharp } from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const CHARCOAL = '#212830';

/** Kotak logo dari docs/brand.md (x1, y1 → x2, y2). Tanda bintang Gemini ada di luar kotak ini. */
export const LOGO_BOX = {
  logo: { file: 'public/brand/movieblend-logo.png', x1: 247, y1: 649, x2: 1555, y2: 1641 },
  mark: { file: 'public/brand/movieblend-mark.png', x1: 287, y1: 673, x2: 1503, y2: 1644 },
} as const;

type BoxName = keyof typeof LOGO_BOX;

function cropped(name: BoxName) {
  const b = LOGO_BOX[name];
  return sharp(path.join(ROOT, b.file)).extract({
    left: b.x1,
    top: b.y1,
    width: b.x2 - b.x1,
    height: b.y2 - b.y1,
  });
}

/**
 * Kotak logo + `pad` px latar arang ASLI di tiap sisi (bukan digambar). Kotak di docs/brand.md mepet ke huruf
 * (wordmark nyentuh tepi bawah), jadi buat gambar yang berdiri sendiri (email) dikasih napas dikit.
 */
function croppedWithMargin(name: BoxName, pad: number) {
  const b = LOGO_BOX[name];
  return sharp(path.join(ROOT, b.file)).extract({
    left: b.x1 - pad,
    top: b.y1 - pad,
    width: b.x2 - b.x1 + pad * 2,
    height: b.y2 - b.y1 + pad * 2,
  });
}

/** Selisih maksimal per kanal (0–255) yang masih dianggap latar arang: noise dither di gambar asli sampai ±4. */
const BG_NOISE = 5;
/** Alpha "color to alpha" di atas ini dianggap warna logo penuh (biru/ungu gelap logo ±0.44–0.5 → tetap pekat). */
const SOLID_ALPHA = 0.35;

/**
 * Buang latar arang (#212830) jadi transparan, tanpa ngubah gambar logonya: tiap piksel dipisah jadi warna depan + alpha
 * ("color to alpha"), jadi kalau ditumpuk lagi di atas arang hasilnya sama persis dengan gambar asli. Noise dither latar
 * jadi bening penuh, warna logo yang jelas jadi pekat penuh. Dipakai buat email: kalau klien email ngubah warna latar
 * kartu (dark mode), logonya nggak bawa kotak.
 */
async function withoutCharcoal(img: Sharp) {
  const { data, info } = await img.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const bg = [0x21, 0x28, 0x30] as const;
  const out = Buffer.alloc(info.width * info.height * 4);
  for (let p = 0, q = 0; p < data.length; p += 3, q += 4) {
    let dist = 0;
    let minAlpha = 0;
    for (let c = 0; c < 3; c++) {
      const v = data[p + c] ?? 0;
      const b = bg[c] ?? 0;
      dist = Math.max(dist, Math.abs(v - b));
      minAlpha = Math.max(minAlpha, v > b ? (v - b) / (255 - b) : (b - v) / b);
    }
    const alpha = dist <= BG_NOISE ? 0 : Math.min(1, minAlpha / SOLID_ALPHA);
    for (let c = 0; c < 3; c++) {
      const v = data[p + c] ?? 0;
      const b = bg[c] ?? 0;
      out[q + c] = alpha === 0 ? 0 : Math.round(Math.min(255, Math.max(0, b + (v - b) / alpha)));
    }
    out[q + 3] = Math.round(alpha * 255);
  }
  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } });
}

/** Logo terpotong, di-fit ke `inner` px, ditaruh di tengah kanvas arang `w×h`. */
async function onCanvas(name: BoxName, w: number, h: number, inner: number) {
  const art = await cropped(name)
    .resize({ width: inner, height: inner, fit: 'contain', background: CHARCOAL })
    .png()
    .toBuffer();
  return sharp({ create: { width: w, height: h, channels: 3, background: CHARCOAL } })
    .composite([{ input: art, gravity: 'center' }])
    .png({ compressionLevel: 9 });
}

async function out(rel: string, img: Sharp) {
  const file = path.join(ROOT, rel);
  await mkdir(path.dirname(file), { recursive: true });
  const info = await img.toFile(file);
  console.log(`${rel.padEnd(40)} ${info.width}×${info.height}  ${(info.size / 1024).toFixed(1)} KB`);
}

async function main() {
  // Favicon: 16–32 px cukup bentuk segitiganya (docs/brand.md). Monogram mepet tepi biar kebaca.
  // Ukuran wajib kelipatan 48 px: Google Search nolak favicon lain (64 px dulu = ikon globe di hasil pencarian).
  await out('app/icon.png', await onCanvas('mark', 96, 96, 90));
  await out('app/apple-icon.png', await onCanvas('mark', 180, 180, 150));
  await out('public/icons/icon-192.png', await onCanvas('mark', 192, 192, 168));
  await out('public/icons/icon-512.png', await onCanvas('mark', 512, 512, 448));
  // Maskable: launcher bisa motong jadi lingkaran; isi harus di dalam 80% tengah.
  await out('public/icons/icon-maskable-512.png', await onCanvas('mark', 512, 512, 320));

  // Logo buat web: latar arang dibuang (transparan, permintaan owner 5 Des) biar nggak keliatan kotak di atas latar
  // adegan / layar HP & PC mana pun; di atas arang tampil sama persis dengan aslinya (color-to-alpha). HD: hampir
  // resolusi kotak asli (logo 1308 px, mark 1216 px), next/image yang ngecilin sesuai layar.
  const webLogo = await (await withoutCharcoal(cropped('logo'))).png().toBuffer();
  const webMark = await (await withoutCharcoal(cropped('mark'))).png().toBuffer();
  await out('public/brand/derived/logo-clear.webp', sharp(webLogo).resize({ width: 1200 }).webp({ quality: 92, alphaQuality: 100 }));
  await out('public/brand/derived/mark-clear.webp', sharp(webMark).resize({ width: 960 }).webp({ quality: 92, alphaQuality: 100 }));
  // Logo buat email: PNG (WebP belum aman di semua klien email), 2× dari lebar tampil 128 px. Latar arang dibuang
  // (transparan, permintaan owner 4 Des): di kartu #212830 tampil sama persis, di latar lain nggak ada kotak.
  // Latar dibuang di resolusi asli dulu, baru di-resize (sharp nge-resize dengan alpha premultiplied).
  const emailLogo = await (await withoutCharcoal(croppedWithMargin('logo', 16))).png().toBuffer();
  await out('public/brand/derived/logo-email.png', sharp(emailLogo).resize({ width: 256 }).png({ compressionLevel: 9 }));

  // OG default: logo lengkap di tengah kanvas arang 1200×630.
  await out('public/og/movieblend-og.png', await onCanvas('logo', 1200, 630, 440));
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
