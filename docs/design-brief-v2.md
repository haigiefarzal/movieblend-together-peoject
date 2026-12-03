# Brief desain v2 — "Midnight Pixel" (dari owner, 4 Des 2026)

Buat **Orang B**. Owner minta UI/UX naik kelas: elegan, estetik, "cooler 10000x". Dua referensi dari owner, dua-duanya **dipasang di atas warna arang logo** (`#212830`, docs/brand.md), bukan latar putih/hitam mereka.

| Referensi | Dari mana | Dipakai buat |
| --- | --- | --- |
| **Pastoral pixel futurism** (situs General Intelligence Company) | refero.design/styles/5a899c5e-5f5a-47bf-8bda-817d243e6d69 (file DESIGN.md lengkap ada di owner) | **Dunia & UI harian**: landing, login, onboarding, halaman hasil, Ruang Ganti, Lobi |
| **Spotify Wrapped** (rekaman layar owner) | Video owner (jangan di-commit, ada notifikasi pribadi) | **Momen blend**: reveal (B3), slide cerita hasil, kartu share (A, hari 12–14) |

Status: **usulan, nunggu B coba**. Arah resmi tetap `docs/design.md` sampai B bikin pembanding di `/styleguide` dan owner setuju. Aturan logo, gradasi, dan CLAUDE.md tetap menang.

## Ide besarnya

> **Kota bioskop di malam hari, digambar pixel.** Langit malam = arang logo. Lampu neon bioskop = gradasi logo
> (oranye → merah → magenta → ungu → biru → teal). Pas dua orang nge-Blend, lampunya nyala jadi cahaya ala Wrapped.

- **Sehari-hari tenang:** arang + gading + satu aksen. Warna penuh cuma hidup di **ilustrasi** (kayak referensi: "color belongs to worlds, not to the prose").
- **Momen blend meledak:** layar penuh, cahaya blur warna selera dua orang (fallback gradasi logo), grain, angka raksasa, kalimat pendek dengan kata kunci tebal.
- **Satu benang merah:** objek pixel (tiket, popcorn, gulungan film, kursi bioskop) muncul di dunia **dan** di momen. Gantinya objek 3D chrome Wrapped, jadi tetap punya identitas sendiri.

## Bahasa visual 1 — Dunia (pixel, versi malam)

### Warna: terjemahan dari referensi terang ke arang

| Di referensi (terang) | Di MovieBlend (malam) | Token usulan |
| --- | --- | --- |
| Kanvas gading `#fefffc`, polos | Arang `#212830`, **polos** (grain pindah ke ilustrasi & momen) | `--mb-bg` |
| Tinta judul `#2c2c2c` | Gading `#F0EFED` | `--mb-text` |
| Teks pendukung `#646464` | Abu wordmark `#B7BBC2` | `--mb-muted` |
| Label figur `#b4b8b4` | `#8A9099` | `--mb-subtle` |
| Garis bingkai `#dee2de` | Gading 10% | `--mb-line` |
| Panel biru produk `#0081c0` | Adegan pixel malam dengan neon gradasi logo | (aset) |
| Garis horizon mint (6 px, celah putih 2 px) | **Garis gradasi logo**: 6 garis 6 px (oranye, merah, magenta, ungu, biru, teal), celah arang 2 px | `mb-stripes` |

### Huruf

| Peran | Usulan | Catatan |
| --- | --- | --- |
| Judul & identitas (suara "buku cerita digital") | **Serif berpiksel**. Referensi pakai PP Mondwest (Pangram Pangram, **cek lisensi komersial**). Alternatif OFL: Jacquard 12 | Gantiin Instrument Serif. 48/1.1, weight 500, tracking −0.02em (mobile 28–32) |
| Angka & kalimat momen (Wrapped) | **Grotesk lebar & tebal**: font kiriman owner kalau lisensinya boleh web + embed. Sementara A pakai font OFL di kartu share (`lib/share/render/fonts.ts`) | Cuma di momen blend & kartu share, bukan UI harian |
| Teks & UI | Geist (udah ada), 15/1.4, weight 500, tracking −0.01em | Paragraf maks ±360 px |
| Data ala tiket | Geist Mono | Aturan CLAUDE.md: mono cuma skor kecil, kursi, tanggal, kode |

Jangan pakai font Spotify (Spotify Mix eksklusif) atau font referensi tanpa lisensi.

### Permukaan & komponen (versi gelap)

| Komponen | Spesifikasi usulan |
| --- | --- |
| **Panel kaca** (di atas ilustrasi) | `background: linear-gradient(to right, rgb(22 27 33 / .45), rgb(22 27 33 / .30))`, border gading 14%, `backdrop-filter: blur(15px)`, radius 16, padding 32 (mobile 20), bayangan `0 2px 6px rgb(0 0 0 / .35)`. Maks lebar 500 px, di kiri bawah adegan. **Blur cuma di atas gambar**, jangan di atas kanvas polos |
| **Tombol "keycap"** | Tinggi visual 36–40 px, **area sentuh tetap ≥ 44 px** (a11y menang). Radius 8. Isi `--mb-surface-2` + kilau `linear-gradient(90deg, transparent, rgb(240 239 237 / .10))`, border gading 16%. Label + **kapsul chevron** kecil 12×16 px (radius penuh, border gading 24%). Hover: opacity .9, 150 ms |
| **CTA utama "Ajak Blend"** | Tetap gradasi blend (`variant="blend"`), bentuk keycap + kapsul chevron |
| **Navigasi melayang** | Pulau kaca selebar isinya (bukan header penuh), radius 12, blur 9 px; mobile boleh penuh |
| **Bingkai ganda** (buat diagram tipis) | Luar: gading 4%, border gading 10%, radius 24, padding 16. Dalam: `--mb-surface`, radius 12, bayangan pendek `0 1px 1px rgb(0 0 0/.3), 0 4px 5px rgb(0 0 0/.25)`. Isi: SVG garis 1 px abu, tanpa isi, banyak ruang kosong |
| **Kartu poster / jendela editorial** | Radius 16, caption tembus pandang di dalam bingkai (bukan kartu penuh) |
| **Garis horizon** | Penutup tiap halaman: `mb-stripes` lalu adegan pixel penutup (tepi gelap → tengah terang) di bawah footer ringkas |

Radius: 8 kontrol & input · 12 navigasi, chip, caption · 16 kaca, poster, media · 24 bingkai luar & adegan.

### Ilustrasi pixel (aset baru)

- **Adegan pembuka** (landing): kota malam kecil, bioskop dengan marquee neon, pohon, orang kecil antri, langit bintang. Sisakan langit kosong di atas tengah + area tenang di kiri bawah buat panel kaca.
- **Adegan penutup**: jalan menuju bioskop, pohon gelap di kedua sisi, titik terang di tengah.
- **Sprite** (60×90 sel): tiket, popcorn, gulungan film, kursi bioskop, kamera, buat "specimen" di samping teks, empty state, dan momen.
- Bikin kecil (±480 px lebar), simpan PNG/WebP, tampil diperbesar 3–4× pakai `image-rendering: pixelated`. File kecil, enteng di HP kelas menengah (60 fps).
- **Wajib original**: jangan jiplak ilustrasi, landmark, atau tata letak referensi.
- Karakter Rive 2D: cek apakah gaya karakter nyambung sama dunia pixel (tepi tegas, palet terbatas). Kalau Rive nge-blur gambar raster yang diperbesar, gambar pakai vektor kotak-kotak.

## Bahasa visual 2 — Momen blend (ala Wrapped)

Dipakai di **reveal (B3)**, **slide cerita hasil (B4)**, dan **kartu share** (A).

- **Bentuk cerita:** slide layar penuh, progress bar bersegmen, tap kanan/kiri, tombol pill "Bagikan cerita ini" di bawah. Contoh urutan: hitung mundur → skor → tier → 3 alasan → film paling kompak / paling berantem → rak "Tonton Bareng" → kartu ringkasan.
- **Latar cahaya:** blob/cincin blur dari warna selera A & B (fallback gradasi logo) di atas arang + grain. Satu warna teks per slide, senada dengan cahayanya (mis. lavender di cahaya ungu). Gerak pelan "bernapas", cuma `transform`/`opacity`, `prefers-reduced-motion` → diam.
- **Tipografi:** angka raksasa (skor) pakai grotesk lebar; judul slide pendek di atasnya; paragraf kecil di bawah dengan **kata kunci tebal**.
- **Slide daftar:** nomor + judul besar per baris (mis. genre yang sama-sama disukai, film paling kompak), garis rambut di antaranya.
- **Kartu ringkasan:** poster bareng + 2 kolom daftar + angka besar + logo kiri bawah + domain situs (huruf besar, dari `NEXT_PUBLIC_SITE_URL`) kanan bawah.
- Tier **tetap dari `tierLabelKey()`**, momen karakter dari `safeMoment()`. Kartu share **nggak bawa rating detail**.

## Yang nggak boleh

- Logo: tetap aturan docs/brand.md. Selalu di atas arang, **jangan dikasih glow/efek**, jangan diketik ulang.
- Gradasi penuh & cahaya cuma di momen blend dan ilustrasi. Tombol, teks, dan border sehari-hari tetap tenang.
- Jangan pakai font, logo, objek 3D, atau tata letak persis dari Spotify / GIC. Ambil rasanya, bukan barangnya.
- Jangan blur di atas kanvas polos. Jangan bayangan berwarna besar.
- Jangan hardcode teks (semua lewat `messages/`).

## Tugas B (usulan urutan)

1. Tambah arah ketiga `[data-direction='pixel']` di `app/globals.css` + `components/ui/direction.ts`, bandingkan dengan Premiere di `/en/styleguide`, lalu minta owner pilih.
2. Komponen baru: `GlassPanel`, keycap `Button` + `ChevronCapsule`, `DoubleFrame`, `Stripes`, `AuroraBackdrop` (warna A/B), `StoryShell` (slide + progress + tap).
3. Aset: 1 adegan pembuka, 1 adegan penutup, 5 sprite (lihat atas). Simpan di `public/art/` (sumber `.aseprite`/`.png` asli boleh di luar repo).
4. Pakai di halaman depan + login dulu (paling keliatan), lalu B3 reveal pakai bahasa "momen".
5. Kalau disetujui: pindahin isi file ini ke `docs/design.md` (arah resmi) dan hapus status "usulan".

**Kartu share udah jadi (A, 3 Des): template "Marquee"** (`lib/share/templates/marquee.tsx`, detail di `docs/share.md`). Isinya bisa jadi
acuan bahasa "momen" buat B3/B4: lampu dua warna yang dipecah jadi pixel + dither Bayer (`lib/share/render/light.ts`, fungsi murni,
bisa dipakai ulang buat latar reveal sebagai gambar statis), angka raksasa Unbounded 900, ember popcorn pixel bergaris warna A/B,
garis horizon 6 warna logo, nomor poster pakai font pixel Jersey 10. Font display di halaman sebaiknya sama dengan kartu
(sementara Unbounded, OFL) biar reveal → kartu share nyambung.
