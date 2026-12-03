# Share — kartu share & preview link

Pipeline: Orang A (`lib/share/render/`, `app/api/share/`). Tampilan kartu: Orang B (`lib/share/templates/`).

## Endpoint

`GET /api/share/<blendId>/<format>?locale=en|id&scale=1|2` → PNG (`next/og`).

| Format | Ukuran (scale 1) | Dipakai buat |
| --- | --- | --- |
| `story` | 1080 × 1920 | Story IG |
| `post` | 1080 × 1350 | Feed |
| `x` | 1200 × 675 | Post X (+ link) |
| `og` | 1200 × 630 | Preview link WA / X / dll. (`openGraph.images` di halaman blend publik) |

`scale=2` = resolusi 2× buat tombol download. Blend Reel (video) nyusul v1.1.

## Siapa boleh lihat

- `blends.share.public = false` (default): cuma dua anggota (sesi login). Orang lain dapet 404.
- `public = true`: siapa pun yang punya link (dipakai preview link). Diatur anggota lewat `POST /api/blends/<id>/share`
  `{ public, hideRatings, hideUsernames }`.
- Kartu **nggak pernah** bawa rating detail (alasan "Paling Berantem" yang berisi bintang nggak dipakai). `hideUsernames` → nama nggak tampil.

## Desain kartu: "Marquee" (A, hari 12–14; B review)

Bahasa "momen blend" dari `docs/design-brief-v2.md` (Wrapped × Midnight Pixel), di atas arang logo. Template: `lib/share/templates/marquee.tsx`.

| Bagian | Isi |
| --- | --- |
| Lampu | Dua cahaya (warna selera A di kiri, B di kanan; fallback gradasi logo lewat magenta & ungu) yang ketemu di tengah. Dipecah jadi kotak pixel 12 px, 7 tingkat terang, dither Bayer 4×4 (`lib/share/render/light.ts`), di-encode PNG palet pakai sharp + cache (`light.server.ts`). Area footer selalu arang polos (logo nggak boleh di atas cahaya) |
| Angka | Skor raksasa (display 900), `%` kecil di atas kayak harga tiket. Warna gading yang sedikit kecampur warna tengah blend. Skor 100 otomatis 0,8× |
| Tier | Dari `data.tierLabel` (`tierLabelKey`), display 800, rata kiri, leading rapat |
| Sprite | Ember popcorn pixel (digambar pakai kode, `sprites.ts`): garis-garis embernya warna A & B = "bagi popcorn". Nanti bisa diganti/ditemenin snapshot karakter Rive |
| Garis horizon | 6 warna logo (6 px, celah 2 px), selalu warna brand |
| Rak | 3 poster "Tonton Bareng" urut `togetherScore`, nomor pixel di tab arang (urutan memang berarti). Kalau rak belum jadi: ember pindah ke bawah, besar |
| Footer | Mark asli kiri bawah, domain (`NEXT_PUBLIC_SITE_URL`) kanan bawah, "Poster dari TMDB" kalau ada poster |

Tata letak per format (`LAYOUTS` di template): story = nama + ember di atas, angka, tier, persona, kalimat fun, horizon, poster;
post = ember di sebelah angka, tanpa kalimat fun; x/og = teks di kiri, lampu + ember di kanan, horizon di tepi bawah, tanpa poster.

Cek tampilan tanpa database/TMDB: `pnpm share:preview <folder> [--scale 2]` (3 varian: en default, id skor 100 warna sendiri tanpa nama,
en skor 23 rival tanpa poster). Waktu render (lokal, hangat): story ±0,4 dtk, og ±0,15 dtk; scale 2 story ±2–3 dtk.

## Kontrak template

`lib/share/render/data.ts` nyiapin `ShareCardData` (semua teks udah diterjemahin dari `messages/`, skor udah dibulatkan,
tier dari `tierLabelKey`, judul rak, kredit poster, domain). Template = komponen `({ data, logoSrc, lightSrc }) => JSX` yang didukung
Satori (flexbox, tanpa grid, `<img>` biasa, `<svg>` inline). Spesifikasi lampu dari `marqueeLight(data)`.

- Font lewat **peran**, bukan nama: `SHARE_FONT.display` (Unbounded 800/900), `.body` (Geist 400/600), `.pixel` (Jersey 10).
  Daftarnya di `lib/share/render/fonts.ts`. Ganti font display (mis. font kiriman owner setelah lisensi web + embed dicek):
  taruh `.woff`/`.ttf`/`.otf` statis per ketebalan di `assets/fonts/`, ubah `DISPLAY` di fonts.ts. Satori nggak bisa WOFF2 / variable font.
- Font Spotify (Spotify Mix) **nggak boleh** dipakai: eksklusif Spotify.
- Logo: `logoSrc` = mark asli yang udah dipotong (`public/brand/derived/mark.webp`, diubah ke PNG di memori). Wordmark jangan diketik ulang (docs/brand.md).
- Warna selera: dari `profiles.signature_color` (cuma hex valid), kalau kosong gradasi logo per sisi.
- Pose karakter (snapshot Rive, B3/B4): tambahin field gambar di `ShareCardData` + upload snapshot-nya dulu (belum ada endpoint).
- Data streaming di kartu → tulis "Streaming data: JustWatch"; atribusi TMDB kecil selalu ada.
