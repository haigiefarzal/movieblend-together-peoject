# Design — "Midnight Premiere"

> **4 Des 2026, dari owner:** UI mau dinaikkan ke arah "Midnight Pixel" (pastoral pixel futurism versi malam + momen ala Wrapped). Usulan lengkap buat B: [design-brief-v2.md](design-brief-v2.md). Sampai B nyoba dan owner setuju, file ini tetap arah resmi.

Sumber resmi arah visual MovieBlend (dibikin di B1). Warna & aturan logo tetap dari `docs/brand.md`; file ini nentuin cara pakainya di UI. Semua yang ada di sini bisa dilihat hidup di `/en/styleguide`.

## Dua arah visual

Token dan komponen sama persis; yang beda cuma nilai token di `[data-direction]`. Ganti arah = ganti satu atribut di `<html>` (`app/[locale]/layout.tsx`), nggak ada komponen yang perlu diubah.

| | **A · Premiere** (dipakai) | **B · Box Office** (disimpan) |
| --- | --- | --- |
| Rasa | Gelap, tenang, kayak lampu studio udah redup | Loket tiket: kertas gading dicetak di atas arang |
| Permukaan | Arang bertingkat, garis rambut gading 10% | Arang lebih rata, elemen tiket = kertas gading |
| Sudut | Bulat lembut (14 px kartu, 999 px chip) | Tegas (4 px kartu, 4 px chip) |
| Gradasi | Cuma di momen blend (skor, tiket, reveal) | Plus garis tipis 2 px di atas kartu tiket |
| Label | Sans kecil | Mono huruf besar, renggang |

Keputusan 2 Des 2026 (Orang B): **pakai A · Premiere**. Box Office **disimpan dulu, jangan dihapus**: bloknya tetap ada di `app/globals.css` dan bisa dicoba lewat tombol ganti arah di `/en/styleguide`. Halaman baru didesain dan dicek pakai Premiere aja. Kalau Box Office resmi nggak dipakai, hapus blok `[data-direction='boxoffice']` + nilai `boxoffice` di `components/ui/direction.ts`.

## Token

Semua token ada di `app/globals.css` sebagai CSS variable `--mb-*`, lalu dipetakan ke Tailwind (`bg-surface`, `text-muted`, `font-display`, dst.). Komponen **nggak boleh** pakai hex langsung.

| Token | Nilai | Dipakai buat |
| --- | --- | --- |
| `--mb-bg` | `#212830` arang (= latar logo) | Latar halaman |
| `--mb-ink` | `#161b21` | Letterbox reveal, bayangan |
| `--mb-surface` / `--mb-surface-2` | arang +1 / +2 tingkat | Kartu, sheet |
| `--mb-line` | gading 10% | Garis rambut, border |
| `--mb-text` | `#F0EFED` gading | Teks utama |
| `--mb-muted` | `#B7BBC2` abu wordmark | Teks sekunder |
| `--mb-subtle` | `#8A9099` | Teks tersier, placeholder (kontras ≥ 4.5:1 di arang) |
| `--mb-a` / `--mb-b` | default oranye `#ED7524` / teal `#198294` | **Aksen per orang** (warna selera A dan B) |
| `--mb-blend` | gradasi A → magenta → ungu → B | Momen blend aja |

### Aksen per orang

Tiap orang punya `signatureColor` (lib/types.ts `Profile`). Pasang di pembungkus pakai `accentStyle(colorA, colorB)` dari `components/ui/accent.ts`. Gradasi tengahnya dihitung `color-mix(in oklch, …)`, jadi warna apa pun tetap nyambung. Tanpa warna = gradasi logo (oranye → teal).

Aturan: UI sehari-hari tetap arang + gading + **satu** aksen. Gradasi penuh cuma di skor, tiket, kartu share, dan reveal.

## Huruf

| Peran | Font | Class |
| --- | --- | --- |
| Display: judul, angka besar (skor) | Instrument Serif | `font-display` |
| Teks & UI | Geist | `font-sans` (default) |
| Data ala tiket: skor kecil, kursi, tanggal, kode | Geist Mono | `font-mono` |

Mono **cuma** buat elemen ala tiket (CLAUDE.md). Jangan pakai mono buat paragraf atau tombol.

Skala: `text-display-xl` (skor reveal), `text-display-lg` (skor kartu), `text-display-md` (judul halaman), lalu skala Tailwind biasa buat UI.

## Tekstur & gerak

- **Grain:** class `mb-grain` di `<body>`: noise SVG statis 5%, `pointer-events: none`. Nggak dianimasi (hemat baterai).
- **Letterbox & kedip proyektor:** utility `mb-letterbox` dan `mb-flicker` disiapin buat reveal (B3). Mati otomatis di `prefers-reduced-motion`.
- **Gerak:** pelan dan berat kayak kamera dolly. Easing `--mb-ease-dolly` (`cubic-bezier(0.65, 0, 0.35, 1)`), durasi `--mb-dur-1` 240 ms (hover), `--mb-dur-2` 480 ms (sheet), `--mb-dur-3` 1200 ms (dial skor). Nggak ada spring/bounce.
- `prefers-reduced-motion: reduce` → semua transisi & animasi jadi instan; dial skor langsung di nilai akhir.

## Komponen (`components/ui/`)

| Komponen | Isi | Catatan |
| --- | --- | --- |
| `Logo` | Logo/monogram dari `public/brand/derived/` | Hasil `pnpm brand:assets` (crop kotak logo). Jangan pakai file asli langsung |
| `Chip` | Label pil: netral, aksen A/B, blend | `as="button"` buat filter; `selected` buat status aktif |
| `PosterCard` | Poster 2:3 + judul + tahun + slot meta/alasan | Tanpa poster = skeleton berbentuk poster |
| `TicketStub` | Tiket bioskop: nama berdua, kursi = skor, tanggal | Sobekan via CSS mask, jadi jalan di latar apa pun |
| `ScoreDial` | Cincin gradasi + angka serif + nama tier | Label tier dari `tierLabelKey(score, relationship)`, skor via `normalizeScore` |
| `Sheet` | Bottom sheet (HP) / dialog tengah (desktop) | `<dialog>` native: fokus, Esc, dan backdrop gratis |
| `Button` | Primer (gading), sekunder (garis), blend | Target sentuh ≥ 44 px |

Semua teks komponen lewat `messages/<locale>.json`. Tanggal lewat `useFormatter()` next-intl (format ikut locale, nggak di-hardcode).

## Aset brand

`pnpm brand:assets` (`scripts/brand-assets.ts`) nurunin dari `public/brand/*.png` asli: `app/icon.png`, `app/apple-icon.png`, `public/icons/icon-{192,512,maskable-512}.png`, `public/brand/derived/{logo,mark}.webp`, `public/og/movieblend-og.png`. Cuma crop ke kotak logo + resize + kanvas arang. File asli nggak pernah ditulis.

## Aksesibilitas

- Kontras teks ≥ 4.5:1 di `--mb-bg` (gading 12.9:1, abu 7.7:1, subtle 4.6:1). Teal `--mb-b` cuma buat elemen besar/dekoratif, bukan teks kecil.
- Fokus keliatan: `outline 2px` gading + offset 2 px di semua elemen interaktif.
- Target sentuh ≥ 44 × 44 px.
