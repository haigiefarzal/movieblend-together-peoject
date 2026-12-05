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

## Kontrak template (buat B4)

`lib/share/render/data.ts` nyiapin `ShareCardData` (semua teks udah diterjemahin dari `messages/`, skor udah dibulatkan,
tier dari `tierLabelKey`). Template = komponen `({ data, logoSrc }) => JSX` yang didukung Satori (flexbox, tanpa grid,
`<img>` biasa). Contoh sementara: `lib/share/templates/basic.tsx`.

- Font yang tersedia: `Instrument Serif` (400), `Geist` (400, 600) dari `assets/fonts/`. Mau font lain: taruh `.woff`/`.ttf` di sana
  dan daftarin di `lib/share/render/render.server.tsx`.
- Logo: `logoSrc` = mark asli (`public/icons/icon-192.png`). Wordmark jangan diketik ulang (docs/brand.md).
- Pose karakter (snapshot Rive, B3/B4): tambahin field gambar di `ShareCardData` + upload snapshot-nya dulu (belum ada endpoint).
- Data streaming di kartu → tulis "Streaming data: JustWatch"; atribusi TMDB kecil selalu ada.
