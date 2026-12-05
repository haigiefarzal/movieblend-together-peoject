/**
 * Kontak developer (permintaan owner 5 Des). Data, bukan teks UI: label "Developer 1/2", "GitHub", "TikTok" tetap dari messages.
 *
 * TikTok pakai link https biasa ke profil: di HP yang ada aplikasinya, iOS (universal link) dan Android (app link
 * terverifikasi) langsung buka aplikasi TikTok di profil itu; kalau nggak ada aplikasinya, kebuka di browser.
 * Sengaja bukan skema `tiktok://` / `intent://`: nama paket TikTok beda per region (Indonesia sering `trill`), jadi
 * paksaan ke satu paket malah gagal di sebagian HP.
 */
export type ContactPlatform = 'github' | 'tiktok';

export interface Developer {
  /** Nomor tampilan: `contact.developer` → "Developer {n}". */
  n: 1 | 2;
  links: { platform: ContactPlatform; handle: string; href: string }[];
}

const github = (user: string) => ({ platform: 'github' as const, handle: user, href: `https://github.com/${user}` });
const tiktok = (user: string) => ({ platform: 'tiktok' as const, handle: `@${user}`, href: `https://www.tiktok.com/@${user}` });

export const DEVELOPERS: readonly Developer[] = [
  { n: 1, links: [github('haigiefarzal'), tiktok('haigiefarzald')] },
  { n: 2, links: [github('mom0xing'), tiktok('plsholdmyhand')] },
];
