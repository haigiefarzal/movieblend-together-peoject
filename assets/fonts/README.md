# Font buat kartu share (`next/og`)

File `.woff` di sini dipakai `lib/share/render/` (Satori nggak bisa baca woff2 / next/font).
Diambil dari paket npm Fontsource versi 5.3.0, nggak diubah:

| File | Font | Lisensi |
| --- | --- | --- |
| `geist-sans-latin-400-normal.woff`, `geist-sans-latin-600-normal.woff` | Geist (`@fontsource/geist-sans`) | SIL Open Font License 1.1 |
| `unbounded-latin-800-normal.woff`, `unbounded-latin-900-normal.woff` | Unbounded (`@fontsource/unbounded`) | SIL Open Font License 1.1 (`OFL-unbounded.txt`) |
| `jersey-10-latin-400-normal.woff` | Jersey 10 (`@fontsource/jersey-10`) | SIL Open Font License 1.1 (`OFL-jersey-10.txt`) |

Teks lisensi lengkap: https://openfontlicense.org (OFL 1.1). Geist juga dipakai halaman lewat `next/font` (B1).
Peran tiap font di kartu share: `lib/share/render/fonts.ts`. Unbounded = font display sementara sampai font kiriman owner lolos cek lisensi.
