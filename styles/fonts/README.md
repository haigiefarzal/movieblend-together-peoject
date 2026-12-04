# Font halaman (next/font/local)

Dipakai `styles/fonts.ts` (arah visual Midnight Pixel, docs/design.md). Semua di-host sendiri, jadi aman buat CSP `font-src 'self'`.

| File | Font | Peran | Lisensi |
| --- | --- | --- | --- |
| `pixelify-sans-latin-{500,600}-normal.woff2` | Pixelify Sans (`@fontsource/pixelify-sans` 5.3.0, nggak diubah) | Judul berpiksel (`font-display` di arah Pixel) | SIL OFL 1.1 (`OFL-pixelify-sans.txt`) |
| `../../assets/fonts/unbounded-latin-{800,900}-normal.woff` | Unbounded | Angka & kalimat momen blend (`font-moment`), sama dengan kartu share | SIL OFL 1.1 |
| `../../assets/fonts/jersey-10-latin-400-normal.woff` | Jersey 10 | Nomor pixel (`font-pixel`): urutan poster, kursi | SIL OFL 1.1 |

Kenapa bukan serif berpiksel kayak di brief: PP Mondwest (referensi) belum jelas lisensinya, dan alternatif OFL yang dicoba
(Jacquard 12) ternyata blackletter, susah dibaca buat judul panjang. Pixelify Sans kebaca jelas di 28–64 px.
Kalau owner dapet lisensi font serif pixel, cukup ganti file + `pixelify` di `styles/fonts.ts`.
