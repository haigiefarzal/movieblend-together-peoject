import { Geist, Geist_Mono, Instrument_Serif } from 'next/font/google';
import localFont from 'next/font/local';

/*
 * Semua font halaman di satu tempat (docs/design.md › Huruf). Peran → CSS variable → Tailwind (`font-*`) di app/globals.css.
 * Arah Pixel: judul Pixelify Sans, momen Unbounded, nomor Jersey 10, UI Geist, data tiket Geist Mono.
 * Arah Premiere (pembanding): judul Instrument Serif.
 */
export const geist = Geist({ subsets: ['latin', 'latin-ext'], variable: '--font-geist', display: 'swap' });
export const geistMono = Geist_Mono({ subsets: ['latin', 'latin-ext'], variable: '--font-geist-mono', display: 'swap' });
export const instrumentSerif = Instrument_Serif({
  weight: '400',
  style: ['normal', 'italic'],
  subsets: ['latin', 'latin-ext'],
  variable: '--font-instrument-serif',
  display: 'swap',
});

export const pixelify = localFont({
  src: [
    { path: './fonts/pixelify-sans-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/pixelify-sans-latin-600-normal.woff2', weight: '600' },
  ],
  variable: '--font-pixelify',
  display: 'swap',
});

export const unbounded = localFont({
  src: [
    { path: '../assets/fonts/unbounded-latin-800-normal.woff', weight: '800' },
    { path: '../assets/fonts/unbounded-latin-900-normal.woff', weight: '900' },
  ],
  variable: '--font-unbounded',
  display: 'swap',
});

export const jersey = localFont({
  src: '../assets/fonts/jersey-10-latin-400-normal.woff',
  weight: '400',
  variable: '--font-jersey',
  display: 'swap',
});

export const fontVariables = [geist, geistMono, instrumentSerif, pixelify, unbounded, jersey].map((f) => f.variable).join(' ');
