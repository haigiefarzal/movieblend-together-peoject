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
 *   public/brand/derived/logo.webp, mark.webp     logo terpotong buat tampil di web (ringan)
 *   public/brand/derived/logo-email.png           logo buat email login (PNG, 2× dari 128 px; supabase/templates/)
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
  await out('app/icon.png', await onCanvas('mark', 64, 64, 60));
  await out('app/apple-icon.png', await onCanvas('mark', 180, 180, 150));
  await out('public/icons/icon-192.png', await onCanvas('mark', 192, 192, 168));
  await out('public/icons/icon-512.png', await onCanvas('mark', 512, 512, 448));
  // Maskable: launcher bisa motong jadi lingkaran; isi harus di dalam 80% tengah.
  await out('public/icons/icon-maskable-512.png', await onCanvas('mark', 512, 512, 320));

  // Logo buat web: lebar 2× tampilan terbesar (~400 px) biar tajam di layar retina.
  await out('public/brand/derived/logo.webp', cropped('logo').resize({ width: 800 }).webp({ quality: 90 }));
  await out('public/brand/derived/mark.webp', cropped('mark').resize({ width: 480 }).webp({ quality: 90 }));
  // Logo buat email: PNG (WebP belum aman di semua klien email), 2× dari lebar tampil 128 px. Latarnya arang asli,
  // jadi di kartu email berlatar #212830 logonya nyatu tanpa kotak.
  await out('public/brand/derived/logo-email.png', croppedWithMargin('logo', 16).resize({ width: 256 }).png({ compressionLevel: 9 }));

  // OG default: logo lengkap di tengah kanvas arang 1200×630.
  await out('public/og/movieblend-og.png', await onCanvas('logo', 1200, 630, 440));
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
