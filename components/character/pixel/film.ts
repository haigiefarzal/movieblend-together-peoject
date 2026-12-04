/**
 * Koleksi kostum film buat avatar pixel (Orang B tiruan/haigie, permintaan owner 4 Des). Rencana + daftar: docs/film-costumes.md.
 *
 * Nama item = "Karakter – Film" (key `item.<slug>`), slug `<karakter>-<film>`, mis. `tyler-durden-fight-club`. Tiap kostum
 * boleh punya warna sendiri: angka `0`–`9` di gambar = `colors[angka]` (jadi kunci `<slug>:<angka>` di palet), huruf = palet
 * avatar biasa (kulit `s/S`, warna selera `g/G`, dst).
 *
 * File ini cuma boleh `import type` dari art.ts (art.ts yang ngimpor file ini, jadi impor nilai bakal muter).
 *
 * WIP: masih kosong. Isinya nyusul (Fight Club, Little Miss Sunshine, Justice League dulu).
 */
import type { Accessory, Outfit } from './art';

export const FILM_OUTFITS: Readonly<Record<string, Outfit>> = {};

export const FILM_ACCESSORIES: Readonly<Record<string, Accessory>> = {};
