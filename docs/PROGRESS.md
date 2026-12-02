# PROGRESS — MovieBlend

Log kerja bareng. Claude Code update file ini tiap selesai satu tugas, jadi sesi baru langsung tahu posisi terakhir.

## Status sekarang

- Tanggal: Rab 2 Des 2026. Launch v1: Sen 14 Des 2026. Lobi beta: 15–21 Des 2026.
- Orang A: kode hari 1–3 selesai di branch `a/hari-1-3` (PR #1 ke `main`, nunggu review Orang B).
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
- Logo di `public/brand/` belum disentuh. Turunan favicon/ikon dari `movieblend-mark.png` tetap tugas B1 (lihat docs/brand.md).
- Tiap edit file kode, hook Claude Code otomatis jalanin lint + typecheck + test terkait. Kalau gagal, Claude langsung dapet error-nya.

## TODO berikutnya

- Orang A: **A2 — mesin skor + tier (hari 4–5)**: `lib/engine/score.ts` (R, O, D; V nyusul), bobot adaptif, kalibrasi sigmoid, set kalibrasi 20 pasangan. Plus open items: SMTP, sambungin GitHub, cabut token.
- Orang B: review PR `a/hari-1-3`, terus **B1 — design system Midnight Premiere + aset logo (hari 1)** dan **B2 — pipeline karakter 3D (hari 1–3)** sesuai docs/PLAN.md.
