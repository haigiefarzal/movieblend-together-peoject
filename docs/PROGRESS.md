# PROGRESS — MovieBlend

Log kerja bareng. Claude Code update file ini tiap selesai satu tugas, jadi sesi baru langsung tahu posisi terakhir.

## Status sekarang

- Tanggal: Sel 1 Des 2026. Launch v1: Sen 14 Des 2026. Lobi beta: 15–21 Des 2026.
- Orang A: kode hari 1–3 selesai di branch `a/hari-1-3` (PR ke `main`, nunggu review Orang B).
- Gerbang "Fondasi jalan": kode siap, **deploy pertama belum** (butuh project Supabase + Vercel, langkah di bawah).
- Gerbang "Data masuk (≥ 95% film ketemu)": alat cek siap (`pnpm match:report`), **belum diukur** karena butuh token TMDB.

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

## Setup buat deploy pertama (belum dikerjain)

1. **Supabase** (supabase.com → New project):
   - Jalankan migration: `pnpm dlx supabase link --project-ref <ref>` lalu `pnpm dlx supabase db push` (atau tempel isi `supabase/migrations/*.sql` di SQL Editor).
   - Authentication → URL Configuration: Site URL = domain Vercel, tambah `http://localhost:3000/**` ke Redirect URLs.
   - Authentication → Email Templates → Magic Link: ganti link jadi
     `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/en`
     biar link tetap jalan walau dibuka di browser lain.
   - Habis itu generate tipe: `pnpm dlx supabase gen types typescript --project-id <ref> > lib/supabase/database.types.ts`.
2. **TMDB:** themoviedb.org → Settings → API → "API Read Access Token" → `TMDB_READ_TOKEN`.
3. **Vercel:** import repo ini, isi env dari `.env.example` (URL, publishable key, secret key, TMDB token, `NEXT_PUBLIC_SITE_URL`). Secret key dan TMDB token jangan dikasih prefix `NEXT_PUBLIC_`.

## Open items

- [ ] **Ukur gerbang 95%** pakai `pnpm match:report` + export asli. Catatan: diary haigie ada judul drama (mis. *Mouse* 2021, tag viu). Kalau di Letterboxd itu serial TV, `search/movie` nggak bakal nemu, jadi masuk "perlu dicek" dan nurunin persen. Kalau kebanyakan, tambah fallback `search/tv`.
- [ ] **Tes RSS asli:** nama tag RSS (`letterboxd:*`, `tmdb:movieId`) dan list `MB-XXXX` di feed baru dites pakai fixture buatan; cek ke feed asli.
- [ ] **Deploy pertama** (langkah di atas).
- [ ] Turnstile + rate limit di login dan `/api/import/rss` (checklist keamanan, hari 12–13).
- [ ] Endpoint verifikasi `MB-XXXX` (simpan kode per user, cek RSS `fresh`, set `verified` lewat server).

## Buat Orang B (baca ini dulu)

- Semua yang di `app/[locale]/` (layout, halaman depan, login) dan `app/globals.css` itu **placeholder polos** dari A. Itu area B: bebas diganti total di B1. Yang perlu dipertahankan cuma `NextIntlClientProvider` + `setRequestLocale` di layout, dan pemanggilan server action `sendMagicLink` di form login.
- `messages/en.json` + `id.json`: A nambah key `meta.*`, `home.*`, `auth.*`. Silakan rapikan wording-nya.
- Navigasi pakai `Link`/`redirect` dari `@/i18n/navigation` (bukan `next/link`) biar prefix locale kebawa.
- Import ZIP dari UI: `import { importZip } from '@/lib/import/client'` → `await importZip(file, { onProgress: (stage, done, total) => ... })` → `{ films, matched, saved, needsReview, matchRate }`. `needsReview` = daftar "perlu dicek".
- Logo di `public/brand/` belum disentuh. Turunan favicon/ikon dari `movieblend-mark.png` tetap tugas B1 (lihat docs/brand.md).
- Tiap edit file kode, hook Claude Code otomatis jalanin lint + typecheck + test terkait. Kalau gagal, Claude langsung dapet error-nya.

## TODO berikutnya

- Orang A: **A2 — mesin skor + tier (hari 4–5)**: `lib/engine/score.ts` (R, O, D; V nyusul), bobot adaptif, kalibrasi sigmoid, set kalibrasi 20 pasangan. Sebelumnya: beresin open items 95% + deploy kalau token/akun udah ada.
- Orang B: review PR `a/hari-1-3`, terus **B1 — design system Midnight Premiere + aset logo (hari 1)** dan **B2 — pipeline karakter 3D (hari 1–3)** sesuai docs/PLAN.md.
