import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import { BasicTemplate } from '@/lib/share/templates/basic';
import type { ShareCardData } from './data';

/** Font & logo dibaca dari repo (assets/fonts, public/icons); ikut ke Vercel lewat outputFileTracingIncludes. */
let assets: Promise<{ fonts: { name: string; data: Buffer; weight: 400 | 600; style: 'normal' }[]; logo: string }> | null = null;

function loadAssets() {
  assets ??= (async () => {
    const root = process.cwd();
    const [serif, sans, sansBold, logo] = await Promise.all([
      readFile(join(root, 'assets/fonts/instrument-serif-latin-400-normal.woff')),
      readFile(join(root, 'assets/fonts/geist-sans-latin-400-normal.woff')),
      readFile(join(root, 'assets/fonts/geist-sans-latin-600-normal.woff')),
      readFile(join(root, 'public/icons/icon-192.png')),
    ]);
    return {
      fonts: [
        { name: 'Instrument Serif', data: serif, weight: 400, style: 'normal' },
        { name: 'Geist', data: sans, weight: 400, style: 'normal' },
        { name: 'Geist', data: sansBold, weight: 600, style: 'normal' },
      ],
      logo: `data:image/png;base64,${logo.toString('base64')}`,
    };
  })();
  return assets;
}

export async function renderShareCard(data: ShareCardData, headers: Record<string, string>) {
  const { fonts, logo } = await loadAssets();
  return new ImageResponse(<BasicTemplate data={data} logoSrc={logo} />, {
    width: data.width * data.scale,
    height: data.height * data.scale,
    fonts,
    headers,
  });
}
