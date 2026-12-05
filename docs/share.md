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
- `public = true`: siapa pun yang punya link (dipakai preview link). Diatur **tiap anggota** lewat `POST /api/blends/<id>/share`
  `{ public, hideRatings, hideUsernames }`; publik baru berlaku kalau dua-duanya `public` (hari 13), sembunyi nama cukup salah satu.
- Kartu **nggak pernah** bawa rating detail (alasan "Paling Berantem" yang berisi bintang nggak dipakai). `hideUsernames` → nama nggak tampil.

## Halaman publik `/b/<id>` + panel share (B4, B tiruan haigie)

- `/[locale]/b/<id>`: yang dibuka orang dari link yang dibagikan. Isinya cuma kartu format `post` + skor + tier (`tierLabelKey`)
  + ajakan "Bikin Blend kalian sendiri". Rak, rating, dan alasan tetap privat.
- Diputusin di server (`loadPublicBlend` di `app/[locale]/_lib/blend.server.ts`): blend harus `accepted` + share efektif publik
  (dua anggota setuju). Privat / belum diterima / nggak ada = **404 yang sama persis**. Anggota yang buka di-redirect ke `/blend/<id>`.
  `hideUsernames` → nama nggak dibaca sama sekali ("Dua penonton"). Rate limit bucket `inviteView` per IP (lewat batas = 404).
- Metadata: `og:image` + `twitter:image` = `/api/share/<id>/og`, `robots: noindex, follow`.
- Panel share di `/blend/<id>` (`components/blend/SharePanel.tsx`): pilih format (story/post/x/og) → preview `scale=1` diambil
  sebagai blob, jadi tombol **Bagikan** langsung `navigator.share({ files })` di dalam gesture (fallback: download).
  **Unduh** ambil `scale=2`. Toggle publik + sembunyi nama per anggota, status "nunggu partner" dari `partnerPublic`,
  "Salin link" (`/<locale>/b/<id>`) cuma muncul kalau publik beneran.

## Desain kartu: "Marquee" (A, hari 12–14; B review)

Bahasa "momen blend" dari `docs/design-brief-v2.md` (Wrapped × Midnight Pixel), di atas arang logo. Template: `lib/share/templates/marquee.tsx`.

| Bagian | Isi |
| --- | --- |
| Lampu | Dua cahaya (warna selera A di kiri, B di kanan; fallback gradasi logo lewat magenta & ungu) yang ketemu di tengah. Dipecah jadi kotak pixel 12 px, 7 tingkat terang, dither Bayer 4×4 (`lib/share/render/light.ts`), di-encode PNG palet pakai sharp + cache (`light.server.ts`). Area footer selalu arang polos (logo nggak boleh di atas cahaya) |
| Angka | Skor raksasa (display 900), `%` kecil di atas kayak harga tiket. Warna gading yang sedikit kecampur warna tengah blend. Skor 100 otomatis 0,8× |
| Tier | Dari `data.tierLabel` (`tierLabelKey`), display 800, rata kiri, leading rapat |
| Sprite | Satu objek pixel yang **ikut genre film #1 "Tonton Bareng"** (poster paling depan), digambar pakai kode (`sprites.ts`). Bagian berwarnanya selalu dibagi A (kiri) & B (kanan). Tabel motif di bawah. Nanti bisa ditemenin snapshot karakter Rive |
| Garis horizon | 6 warna logo (6 px, celah 2 px), selalu warna brand |
| Rak | 3 poster "Tonton Bareng" urut `togetherScore`, nomor pixel di tab arang (urutan memang berarti). Kalau rak belum jadi: sprite pindah ke bawah, besar |
| Footer | Mark asli kiri bawah, domain (`NEXT_PUBLIC_SITE_URL`) kanan bawah, "Poster dari TMDB" kalau ada poster |

Tata letak per format (`LAYOUTS` di template): story = nama + sprite di atas, angka, tier, persona, kalimat fun, horizon, poster;
post = sprite di sebelah angka, tanpa kalimat fun; x/og = teks di kiri, lampu + sprite di kanan, horizon di tepi bawah, tanpa poster.

### Sprite per genre

Motif = genre film #1 di rak "Tonton Bareng" (`Rec.genreIds`), dipilih `motifFor()` di `lib/share/templates/sprites.ts`.
Kalau film punya beberapa genre, yang paling khas menang (urutan tabel): horor-komedi = hantu, sci-fi aksi = piring terbang.
Semua desain original. Sengaja **per genre, bukan per judul**: objek khas judul tertentu = niru properti film (CLAUDE.md), dan judul nggak terbatas.

| Genre (urut prioritas) | Motif | Bagian A / B |
| --- | --- | --- |
| Horror | `ghost` hantu kain | mata kiri / mata kanan |
| Science Fiction | `ufo` piring terbang | badan / kubah |
| Western | `cactus` kaktus di pasir | bunga / batang |
| Music | `note` dua not balok | batang / kepala not |
| Romance | `heart` hati | separuh kiri / kanan |
| Documentary | `camera` kamera film 2 gulungan | badan / lensa |
| History | `hourglass` jam pasir | pasir atas / bawah |
| Animation, Fantasy | `wand` tongkat bintang | belang batang |
| Mystery, Crime, Thriller | `magnifier` kaca pembesar | gagang / lensa |
| Comedy | `glasses` kacamata hidung-kumis | lensa kiri / kanan |
| War, Action, Adventure | `bolt` petir | atas / bawah |
| Drama | `rain` awan hujan | tetesan gantian |
| Family, TV Movie, lainnya | `popcorn` ember popcorn | garis ember |

Urutan cadangan: film #1 tanpa genre (cache rak lama sebelum `genreIds` ada, atau rak kosong) → genre di alasan skor
`reason.match.sharedGenre` → persona (Horror Gremlin = hantu, Ghibli Guardian = tongkat, A24/Festival = kamera) → popcorn.
Semua motif digambar di kotak yang sama dengan ember popcorn (20 × 22 sel layout, `SPRITE_BOX`), sel dibulatkan biar pixel tetap tajam,
nempel bawah-tengah kotak. Motif baru: tambah gambar ASCII di `ART` (huruf = kunci palet, garis luar otomatis) + baris di `GENRE_MOTIF`;
tes di `sprites.test.ts` ngecek ukuran, garis luar, dan warna A + B.

Cek tampilan tanpa database/TMDB: `pnpm share:preview <folder> [--scale 2]` (3 varian: en default film komedi, id skor 100
warna sendiri tanpa nama film romance, en skor 23 rival tanpa poster genre horor; plus `motifs.png` = lembar kontak semua sprite). Waktu render (lokal, hangat): story ±0,4 dtk, og ±0,15 dtk; scale 2 story ±2–3 dtk.

## Kontrak template

`lib/share/render/data.ts` nyiapin `ShareCardData` (semua teks udah diterjemahin dari `messages/`, skor udah dibulatkan,
tier dari `tierLabelKey`, judul rak, kredit poster, domain, `motif`). Template = komponen `({ data, logoSrc, lightSrc }) => JSX` yang didukung
Satori (flexbox, tanpa grid, `<img>` biasa, `<svg>` inline). Spesifikasi lampu dari `marqueeLight(data)`.

- Font lewat **peran**, bukan nama: `SHARE_FONT.display` (Unbounded 800/900), `.body` (Geist 400/600), `.pixel` (Jersey 10).
  Daftarnya di `lib/share/render/fonts.ts`. Ganti font display (mis. font kiriman owner setelah lisensi web + embed dicek):
  taruh `.woff`/`.ttf`/`.otf` statis per ketebalan di `assets/fonts/`, ubah `DISPLAY` di fonts.ts. Satori nggak bisa WOFF2 / variable font.
- Font Spotify (Spotify Mix) **nggak boleh** dipakai: eksklusif Spotify.
- Logo: `logoSrc` = mark asli yang udah dipotong (`public/brand/derived/mark-clear.webp`, diubah ke PNG di memori). Wordmark jangan diketik ulang (docs/brand.md).
- Warna selera: dari `profiles.signature_color` (cuma hex valid), kalau kosong gradasi logo per sisi.
- Pose karakter (snapshot Rive, B3/B4): tambahin field gambar di `ShareCardData` + upload snapshot-nya dulu (belum ada endpoint).
- Data streaming di kartu → tulis "Streaming data: JustWatch"; atribusi TMDB kecil selalu ada.
