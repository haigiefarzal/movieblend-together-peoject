# PROGRESS — MovieBlend

Log kerja bareng. Claude Code update file ini tiap selesai satu tugas, jadi sesi baru langsung tahu posisi terakhir.

## Status sekarang

- Tanggal: Rab 2 Des 2026. Launch v1: Sen 14 Des 2026. Lobi beta: 15–21 Des 2026.
- Orang A: kode hari 1–3 selesai di branch `a/hari-1-3` (PR #1 ke `main`, nunggu review Orang B).
- Orang B: **B1 + B2 selesai** di branch `b/b1-b2` (ditumpuk di atas `a/hari-1-3`). Karakter **pindah ke 2D Rive** (2 Des), nunggu Orang A setuju karena CLAUDE.md/docs ikut berubah. Arah visual: **A Premiere** (Box Office disimpan). Masih nunggu **file `public/rive/character.riv`** (dibikin di editor Rive). Berikutnya: B3 Reveal.

### Tahap Orang B

| Tahap | Jadwal | Status |
| --- | --- | --- |
| B1 — Design system + aset logo | hari 1 | ✅ Selesai (arah: Premiere) |
| B2 — Pipeline karakter (2D Rive) | hari 1–3 | ✅ Kode selesai, nunggu `character.riv` |
| B3 — Reveal & momen ketemu | hari 4–7 | ▶️ Berikutnya |
| B4 — Halaman hasil & template share | hari 8–11 | ⬜ Belum |
| B5 — Ruang Ganti & profil publik | hari 8–11 | ⬜ Belum |
| B6 — Item premium & halaman beli | hari 10–11 | ⬜ Belum |
| B7 — Lobi tampilan | hari 15–21 | ⬜ Belum |
- Gerbang "Fondasi jalan": **LOLOS**. Live di https://movieblend.vercel.app (Vercel, fungsi di `sin1` Singapore) + Supabase project `movieblend` (ref `kcxkdueulaoiydpcchny`, `ap-southeast-1`). Dideploy dari branch `a/hari-1-3` lewat Vercel CLI.
- Gerbang "Data masuk (≥ 95% film ketemu)": **LOLOS**. Export asli haigie: 102/102 film = 100% (+ 8 serial TV dipisah). Dites juga end-to-end di produksi.

## Selesai

- [x] Ganti nama tier ke Cinephile Duo/Couple, Popcorn Buddies, Movie Pals, Wrong Theater, Walkout (lib/engine/tier.ts)
- [x] Kontrak rekomendasi berdasarkan Blend: Shelves, Rec, RecWhy, MovieNightQuery (lib/types.ts), togetherScore + rankTogether (lib/recs/together.ts), spesifikasi docs/recs.md
- [x] **A · Hari 1 — fondasi**
  - Next.js 16 (App Router, TS strict + `noUncheckedIndexedAccess`), Tailwind v4, ESLint, Vitest, pnpm
  - next-intl: `i18n/routing.ts` (en default + id, prefix wajib), `i18n/request.ts`, `i18n/navigation.ts`, `proxy.ts` (Next 16 ganti nama `middleware` jadi `proxy`)
  - Supabase: `supabase/migrations/20261201000000_init.sql` → `profiles`, `films`, `watches`, `film_matches`, RLS nyala semua, default tolak
  - Auth email magic link: `lib/supabase/{client,server,admin,proxy}.ts`, `app/[locale]/login`, `app/auth/confirm`, `app/auth/signout`
  - Tes RLS/IDOR: `tests/db/` (21 tes, Postgres biasa + shim Supabase)
  - CI: `.github/workflows/ci.yml` (lint, typecheck, tier-check, test, test:db, build)
  - Claude Code: hook cek otomatis tiap edit (`.claude/settings.json`), subagent `reviewer`/`tester`/`security`, skill `/ship` + `/tier-check`
  - CLAUDE.md disamain ke doc rev 122
- [x] **A · Hari 2–3 — A1 import**
  - `lib/import/zip.ts`: parser export ZIP di browser. Dicoba ke export asli haigie: 110 film unik, 93 dirating, 30 like (cocok dengan hitungan manual)
  - `lib/import/rss.ts` + `rss.server.ts`: RSS publik, cache 6 jam
  - `lib/import/verify.ts`: kode `MB-XXXX` + cek list di RSS
  - `lib/tmdb/client.ts` + `match.ts` + `match.server.ts`: cocokin judul+tahun ke TMDB, cache di `film_matches`
  - API: `POST /api/import/match`, `POST /api/import/watches`, `POST /api/import/rss`
  - `lib/import/client.ts` → `importZip(file, { onProgress })` buat dipanggil UI
  - `scripts/match-report.ts` → `pnpm match:report <zip>`
  - 85 unit test (fixture buatan di `tests/fixtures/`, TMDB & fetch di-mock)
- [x] **A · Hari 3 (lanjutan) — gerbang diukur + deploy pertama**
  - Diukur ke TMDB asli: awalnya 103/110 (93,6%) + 2 salah cocok (Mouse 2021 & Monster 2004 nyangkut ke film, padahal serial TV).
    Perbaikan: status `tv` + `film_matches.tv_id` (cek `search/tv` kalau hasil film meragukan) dan cek judul alternatif TMDB
    (The Secret World of Arrietty). Hasil: 102/102 film = 100%, 8 serial TV dipisah. 95 unit test.
  - RSS asli `letterboxd.com/haigiefarzal/rss/` dicek: tag sama persis dengan parser; 42 film, 6 serial TV (`tmdb:tvId`, dilewati), 2 list.
    6 serial TV di RSS = persis yang dideteksi pencocokan dari ZIP.
  - Supabase `movieblend` (Singapore): migration jalan + tercatat di `supabase_migrations.schema_migrations`, RLS nyala di 4 tabel,
    Site URL + Redirect URLs diset.
  - Vercel `movieblend` (tim `movieblend-project`): env diisi (secret & token TMDB tipe sensitive), Node 22, `vercel.json` region `sin1`.
  - Smoke test produksi: halaman en/id 200, API tanpa login 401, open-redirect ditolak, dari luar `watches`/`profiles`/`film_matches` ditolak (42501).
  - End-to-end produksi pakai user tes sementara: import ZIP asli → 102 tersimpan, user cuma baca miliknya, nyoba set `verified` sendiri ditolak 403,
    user tes dihapus (tontonan ikut kehapus).
- [x] **B · B1 — design system Midnight Premiere** (spesifikasi: `docs/design.md`)
  - Token `--mb-*` di `app/globals.css` → Tailwind (`bg-surface`, `text-muted`, `font-display`, `rounded-card`, …). Aksen per orang via `accentStyle(a, b)` (`components/ui/accent.ts`, cuma terima hex)
  - Font: Instrument Serif (display/angka), Geist (UI), Geist Mono (data tiket) via `next/font`. Grain statis `mb-grain` di body; `mb-letterbox` + `mb-flicker` disiapin buat reveal
  - Komponen `components/ui/`: `Logo`, `Chip`/`ChipButton`, `Button`, `PosterCard` (+ skeleton poster), `TicketStub` (sobekan CSS mask), `ScoreDial` (tier dari `tierLabelKey`), `Sheet` (`<dialog>` native)
  - **2 arah visual** sebagai token set `[data-direction]`: A Premiere (default) dan B Box Office. Dibandingin berdampingan di `/en/styleguide`, plus tombol ganti arah buat seluruh halaman
  - Aset brand: `pnpm brand:assets` (`scripts/brand-assets.ts`, sharp, crop kotak logo + resize) → `app/icon.png`, `app/apple-icon.png`, `public/icons/*`, `public/brand/derived/*.webp`, `public/og/movieblend-og.png`. `app/manifest.ts` + OG/metadata di layout
  - Halaman depan & login dirapiin pakai komponen baru (form login tetap manggil `sendMagicLink`)
- [x] **B · B2 (2D) — karakter Rive** (kontrak: `docs/characters.md`)
  - `components/character/rive-contract.ts`: nama artboard/state machine/view model (`Character`, `Duo`), properti (`hair`, `outfit`, `skin`, `signature`, `clip`, `still`, enum per soket), `pickEnumValue`, `hexToRgb`, `safeMoment` (penjaga `cheek-kiss`)
  - `RiveCharacter.tsx` (data binding, instance view model baru per karakter, render berhenti di luar layar, pose diam pas reduced-motion) + `Character2D.tsx` (next/dynamic `ssr:false`, fallback gambar kalau .riv gagal)
  - WASM Rive di-host sendiri: `scripts/copy-rive-wasm.mjs` jalan di `pnpm dev`/`build` → `public/rive/runtime/` (gitignore)
  - Lab `/en/styleguide/character`: pilihan rambut/outfit/klip/aksesori dibaca dari enum di file. **Belum dites pakai file .riv beneran** (belum ada)
  - 8 unit test baru (`tests/unit/character2d.test.ts`) → total 114
- [x] **B · B2 (3D, diarsip 2 Des) — pipeline karakter 3D**
  - `three/contract.ts`: kontrak GLB (rig Mixamo, `hair_<id>`/`outfit_<id>`, `Mat_Outfit*`/`Mat_Skin*`, empty `socket_*`, klip `<klip>__a/__b`) + `checkCharacterContract`
  - `three/Character.tsx`: ganti rambut/outfit via props, `signatureColor` ke outfit, `skinTone`, item 3D ke soket, putar klip by name (loop/once/fade/freeze/paused), clone per instance biar 2 karakter bisa satu scene
  - `three/CharacterCanvas.tsx` (DPR adaptif, tanpa shadow map) + `components/character/CharacterStage.tsx` (next/dynamic `ssr:false`, lazy pas masuk layar, error boundary) + `three/device.ts` (pilih `canvas`/`video`/`still`)
  - `pnpm models:optimize <glb> [--simplify r] [--clips]` (`scripts/optimize-glb.ts`): meshopt + WebP + cek kontrak
  - Lab: `/en/styleguide/character-3d`. Dites pakai model uji lokal `Raka_Character_Rigged.glb`: 2,7 MB → 240 KB, 39.748 → 7.946 segitiga, tampil & napak lantai di browser
- [x] Unit test B: `tests/unit/accent.test.ts`, `character.test.ts` (3D), `character2d.test.ts` (2D). `pnpm build` lolos
- [x] **B · panduan editor Rive**: `docs/rive-panduan.md` (langkah demi langkah bikin `character.riv`, mulai dari versi minimum)

## Keputusan

- Tier dihitung dari score + relationship saat dibaca; label tidak disimpan di database.
- Rak "Tonton Bareng" diurut pakai 0.6 x prediksi terendah + 0.4 x rata-rata, biar nggak ada yang tersiksa.
- Login: email magic link dulu (jalan di semua negara tanpa setup OAuth). Google bisa ditambah nanti.
- Env Supabase pakai nama key baru: `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (aman di browser) dan `SUPABASE_SECRET_KEY` (server-only). Lihat `.env.example`.
- `profiles.is_adult` default `false`: aturan pengguna di bawah 18 berlaku sampai tahun lahir dikonfirmasi server. `verified`, `is_adult`, `source` nggak bisa diubah client (column grant).
- Privasi default: `showInLobby: false`, Rak Film `private`, chat `mutuals`.
- Alur ZIP: browser parse → kirim **judul+tahun aja** ke `/api/import/match` → kirim **tmdbId+rating+tanggal+like** ke `/api/import/watches`. File mentah, review, dan profile.csv nggak pernah keluar dari browser.
- `watches` ditulis pakai sesi user (RLS yang jaga). Service role cuma buat katalog `films` + `film_matches`.
- Import RSS nggak menimpa baris yang udah ada (ZIP lebih lengkap); import ZIP menimpa.
- Pencocokan TMDB: cari pakai `primary_release_year`, lalu `year` (±1), lalu tanpa tahun. Skor ≥ 0.85 = cocok; sisanya `needs_review` ("perlu dicek"), nggak ditebak.
- `year = 0` di `film_matches` dan `FilmRef.year` dari RSS = tahun nggak diketahui.
- Serial TV yang ada di katalog Letterboxd (anime, drama) **nggak dihitung sebagai film** di v1: status `tv`, nggak masuk `watches`,
  ditampilkan terpisah di hasil import. Persen kecocokan dihitung dari film saja. Kalau nanti mau dihitung di Blend, butuh `media_type` di katalog.
- Region: Supabase Singapore (`ap-southeast-1`) + fungsi Vercel `sin1`, biar dekat dengan database.
- Export Letterboxd asli **nggak pernah di-commit** (repo public; isinya review, bio, link). Test pakai data buatan. `.gitignore` juga nolak `letterboxd-*.zip`.
- Tabel blend/undangan nunggu A4 (hari 8). Verifikasi `MB-XXXX` baru fungsi murni; endpoint + tabel kode nyusul.
- (B) Dua arah visual = dua set nilai token, komponen sama. **2 Des: pakai A Premiere**; Box Office disimpan dulu (blok token tetap ada, cuma buat pembanding di `/styleguide`). Halaman baru cukup dicek di Premiere.
- (B) `prefers-reduced-motion` / Save-Data → karakter **pose diam** (`still = true`, render loop di-pause), bukan video (docs/moments.md menang atas prompt B2).
- (B, arsip 3D) GLB pakai meshopt, bukan Draco: decoder ikut bundle, nggak ambil dari CDN.
- (B, arsip 3D) Kotak ukuran karakter wajib dari skinning (`SkinnedMesh.computeBoundingBox`): GLB meshopt nyimpen skala quantize di inverse bind matrix, jadi kotak geometri mentah salah.
- (B, arsip 3D) `react-hooks/immutability` dimatiin cuma di `three/Character.tsx` (mutasi scene graph three.js di effect = pola R3F).
- (B, arsip 3D) Model uji `public/models/dev/` di-gitignore: asalnya belum jelas dan repo public.
- (B) **2 Des: karakter 2D pakai Rive**, buat semua tempat (profil, Ruang Ganti, reveal, kartu share, Lobi isometrik 2D). Alasan: lebih ringan di HP, ganti rambut/outfit/warna lewat data binding, momen berdua di satu timeline (artboard `Duo`) jadi otomatis sinkron. Kode 3D disimpan (diarsip), belum dihapus. CLAUDE.md, docs/moments.md, docs/PLAN.md ikut diubah → perlu disetujui Orang A.
- (B) Runtime `@rive-app/react-canvas` (canvas, paling kecil); aset di-embed ke .riv, `enableRiveAssetCDN: false`, WASM dari server sendiri.

## Cara jalanin

```bash
pnpm install
cp .env.example .env.local   # isi kalau mau login / import beneran
pnpm dev                     # http://localhost:3000/en dan /id
pnpm lint && pnpm typecheck && pnpm tier:check && pnpm test
```

- **UI tanpa Supabase:** `pnpm dev` tetap jalan tanpa `.env.local` (proxy ngelewatin refresh sesi). Halaman yang butuh login/DB baru error kalau dipakai.
- **Tes RLS:** butuh Postgres 16 lokal. Database di `DATABASE_URL` **dikosongkan** tiap run, jadi jangan arahkan ke Supabase asli.
  `DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db`
- **Cek gerbang 95%:** `TMDB_READ_TOKEN=<token> pnpm match:report ~/Downloads/letterboxd-<user>-<tanggal>.zip`

## Deploy (udah jalan)

| | |
| --- | --- |
| Situs | https://movieblend.vercel.app |
| Vercel | tim `movieblend-project`, project `movieblend`, region fungsi `sin1`, Node 22 |
| Supabase | org `haigiefarzal's org`, project `movieblend`, ref `kcxkdueulaoiydpcchny`, region `ap-southeast-1` |
| Env di Vercel | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`, `SUPABASE_SECRET_KEY` (sensitive), `TMDB_READ_TOKEN` (sensitive) |

- Deploy ulang manual (sampai GitHub disambungin): `pnpm dlx vercel deploy --prod` dari root repo (butuh akses ke tim Vercel).
- Migration baru: taruh di `supabase/migrations/`, lalu `pnpm dlx supabase link --project-ref kcxkdueulaoiydpcchny` + `pnpm dlx supabase db push`.
- Generate tipe dari database asli: `pnpm dlx supabase gen types typescript --project-id kcxkdueulaoiydpcchny > lib/supabase/database.types.ts`.
- Env lokal: salin dari dashboard Supabase (Project Settings → API Keys) ke `.env.local`, atau `pnpm dlx vercel env pull .env.local` (cuma ngambil yang bukan sensitive).

## Open items

- [ ] **Email login (penting sebelum launch):** Supabase gratis + pengirim email bawaan cuma ngirim magic link ke email anggota tim
  org Supabase, dan limit-nya kecil (sekitar 2 email/jam). Pasang SMTP sendiri (mis. Resend) di Authentication → SMTP. Setelah itu
  template email baru bisa diganti; pakai link `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` biar link jalan di browser mana pun
  (sekarang pakai alur `code`, linknya harus dibuka di browser yang sama).
- [ ] **Sambungin Vercel ke GitHub** biar push ke `main` otomatis deploy: Vercel → Account Settings → Login Connections → GitHub,
  lalu project `movieblend` → Settings → Git → connect repo ini (production branch `main`).
- [ ] **Akses buat Orang B:** undang ke tim Vercel `movieblend-project` dan org Supabase (sekalian bikin email B bisa nerima magic link).
- [ ] **Cabut token** Supabase (Account → Access Tokens) dan Vercel (Account → Tokens) yang dipakai buat setup 2 Des, karena sempat ketempel di chat.
  Password database dibikin acak dan nggak disimpan di mana pun; reset di Supabase → Database Settings kalau butuh.
- [ ] Tes list `MB-XXXX` beneran (bikin list dengan kode itu di Letterboxd, cek kebaca di RSS). Parser list udah dicek ke 2 list asli.
- [ ] Turnstile + rate limit di login dan `/api/import/rss` (checklist keamanan, hari 12–13).
- [ ] Endpoint verifikasi `MB-XXXX` (simpan kode per user, cek RSS `fresh`, set `verified` lewat server).

## Buat Orang B (baca ini dulu)

- Semua yang di `app/[locale]/` (layout, halaman depan, login) dan `app/globals.css` itu **placeholder polos** dari A. Itu area B: bebas diganti total di B1. Yang perlu dipertahankan cuma `NextIntlClientProvider` + `setRequestLocale` di layout, dan pemanggilan server action `sendMagicLink` di form login.
- `messages/en.json` + `id.json`: A nambah key `meta.*`, `home.*`, `auth.*`. Silakan rapikan wording-nya.
- Navigasi pakai `Link`/`redirect` dari `@/i18n/navigation` (bukan `next/link`) biar prefix locale kebawa.
- Import ZIP dari UI: `import { importZip } from '@/lib/import/client'` → `await importZip(file, { onProgress: (stage, done, total) => ... })` → `{ films, matched, saved, tv, needsReview, matchRate }`. `needsReview` = daftar "perlu dicek"; `tv` = serial TV (tampilkan terpisah, mis. "8 serial TV belum dihitung"). Teks UI-nya belum ada di `messages/`.
- ~~Logo & turunan favicon/ikon~~: udah dikerjain di B1 (`pnpm brand:assets`).
- Tiap edit file kode, hook Claude Code otomatis jalanin lint + typecheck + test terkait. Kalau gagal, Claude langsung dapet error-nya.

## Buat Orang A (dari B)

- **Perlu persetujuan lu** (file bareng): karakter 3D → **2D Rive**. Yang berubah: `CLAUDE.md` (stack, kepemilikan `public/rive/`, aturan skill, `@docs/characters.md`), `docs/moments.md` (momen di artboard `Duo`), catatan di atas `docs/PLAN.md`. Ada di commit `Docs (B)` di branch `b/b1-b2`.
- **Usul** (belum diubah): `lib/types.ts` → `Item.mesh3d` jadi `rig2d?: { socket: Socket; value: string }` (value = nilai enum di .riv). Kepake pas A5 (katalog item).
- **Biaya**: export Rive paket Free ada splash screen. Tanpa splash minimal Cadet ($9/seat/bulan, cek 2 Des 2026). Putusin bareng sebelum launch.
- Komponen siap pakai: `ScoreDial` (`score` + `relationship`, tier dari `tierLabelKey`), `TicketStub`, `PosterCard`, `Chip`, `Button`, `Sheet`, `Character2D`. Lihat `/en/styleguide`.
- Branch `b/b1-b2` ditumpuk di atas `a/hari-1-3`. Urutan merge: PR #1 dulu, baru PR `b/b1-b2`.

## TODO berikutnya

- Orang A: **A2 — mesin skor + tier (hari 4–5)**: `lib/engine/score.ts` (R, O, D; V nyusul), bobot adaptif, kalibrasi sigmoid, set kalibrasi 20 pasangan. Plus open items: SMTP, sambungin GitHub, cabut token.
- Orang B:
  - [ ] **Review PR #1** (`a/hari-1-3`) → merge ke `main`. Habis itu bikin PR `b/b1-b2` → `main`.
  - [x] Pilih arah visual: **A Premiere** (2 Des). Box Office disimpan; hapus bloknya kalau resmi nggak dipakai.
  - [ ] **Bikin `public/rive/character.riv`** di editor Rive, ikutin `docs/rive-panduan.md` (mulai dari versi minimum), cek di `/en/styleguide/character`.
  - [ ] Minta Orang A setuju perubahan 2D (lihat "Buat Orang A") + update doc konsep online.
  - [ ] **B3 — Reveal (hari 4–7)**: artboard `Duo` (7 momen + trigger `play`/`ended`), urutan 12 detik (`mb-letterbox`, hitung mundur, `ScoreDial`), `safeMoment()`, tombol lewati, snapshot PNG pose akhir buat kartu share.
  - [ ] Hari 8–11: **B4** halaman hasil + 6 template share, **B5** Ruang Ganti + profil publik (karakter 2D, PFP + dekorasi).
  - [ ] Hari 10–11: **B6** tampilan item premium (di belakang `BILLING_ENABLED`). Hari 12–13: tes di HP beneran + checklist a11y.
  - [ ] Hari 15–21: **B7** Lobi (isometrik 2D).
