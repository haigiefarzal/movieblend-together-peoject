import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import sharp from 'sharp';
import { MarqueeTemplate, marqueeLight } from '@/lib/share/templates/marquee';
import type { ShareCardData } from './data';
import { SHARE_FONT_FILES } from './fonts';
import { lightImage } from './light.server';

/**
 * Font & logo dibaca dari repo (assets/fonts, public/brand/derived); ikut ke Vercel lewat outputFileTracingIncludes.
 * Logo = mark asli yang udah dipotong ke kotak logonya (docs/brand.md). Satori nggak baca WebP, jadi diubah ke PNG
 * di memori (file aslinya nggak disentuh).
 */
type Font = { name: string; data: Buffer; weight: 400 | 600 | 800 | 900; style: 'normal' };
let assets: Promise<{ fonts: Font[]; logo: string }> | null = null;

function loadAssets() {
  assets ??= (async () => {
    const root = process.cwd();
    const [fonts, logo] = await Promise.all([
      Promise.all(SHARE_FONT_FILES.map(async (f) => ({ name: f.name, weight: f.weight, style: 'normal' as const, data: await readFile(join(root, 'assets/fonts', f.file)) }))),
      // Mark web sekarang HD (960 px): kecilin dulu biar data URL di kartu tetap ringan.
      sharp(join(root, 'public/brand/derived/mark-clear.webp')).resize({ width: 480 }).png().toBuffer(),
    ]);
    return { fonts, logo: `data:image/png;base64,${logo.toString('base64')}` };
  })();
  assets.catch(() => {
    assets = null;
  });
  return assets;
}

export async function renderShareCard(data: ShareCardData, headers: Record<string, string>) {
  const [{ fonts, logo }, light] = await Promise.all([loadAssets(), lightImage(marqueeLight(data), data.scale)]);
  return new ImageResponse(<MarqueeTemplate data={data} logoSrc={logo} lightSrc={light} />, {
    width: data.width * data.scale,
    height: data.height * data.scale,
    fonts,
    headers,
  });
}
