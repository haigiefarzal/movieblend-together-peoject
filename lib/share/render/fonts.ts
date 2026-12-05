/**
 * Font kartu share. Satori (`next/og`) butuh file statis TTF/OTF/WOFF per ketebalan (bukan WOFF2 / variable).
 * File ada di assets/fonts/ (lisensi di README di sana).
 *
 * Ganti font display (mis. font kiriman owner, setelah lisensi web + embed dicek): taruh file-nya di assets/fonts/,
 * lalu ubah DISPLAY di bawah. Template cuma kenal nama peran (SHARE_FONT.display, .body, .pixel), bukan nama font.
 */
export const SHARE_FONT = {
  display: 'Display', // angka skor & nama tier
  body: 'Body', // persona, kalimat, footer
  pixel: 'Pixel', // aksen ala tiket: nomor urut poster
} as const;

type Weight = 400 | 600 | 800 | 900;

const DISPLAY: Partial<Record<Weight, string>> = {
  800: 'unbounded-latin-800-normal.woff',
  900: 'unbounded-latin-900-normal.woff',
};
const BODY: Partial<Record<Weight, string>> = {
  400: 'geist-sans-latin-400-normal.woff',
  600: 'geist-sans-latin-600-normal.woff',
};
const PIXEL: Partial<Record<Weight, string>> = {
  400: 'jersey-10-latin-400-normal.woff',
};

export const SHARE_FONT_FILES: { name: string; file: string; weight: Weight }[] = (
  [
    [SHARE_FONT.display, DISPLAY],
    [SHARE_FONT.body, BODY],
    [SHARE_FONT.pixel, PIXEL],
  ] as const
).flatMap(([name, files]) => Object.entries(files).map(([w, file]) => ({ name, file, weight: Number(w) as Weight })));
