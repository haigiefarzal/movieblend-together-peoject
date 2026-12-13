# PROGRESS — MovieBlend

Log kerja bareng. Claude Code update file ini tiap selesai satu tugas, jadi sesi baru langsung tahu posisi terakhir.

## Status sekarang

- Tanggal: Sab 5 Des 2026. Launch v1: target **Sel 8 / Rab 9 Des** (cadangan Sen 14 Des). Lobi beta: 15–21 Des 2026.
- **Urutan merge sekarang (simulasi 5 Des, nol konflik): #10 (base tetap `a/hari-15-21`) → #1 → #2 → #3 → #4 → #6 → #7 → #9 → #8 → #5
  paling akhir.** #5 sebelum #6/#9 bikin bentrok (`messages/*.json`, `docs/PROGRESS.md`); isinya udah masuk lewat #9 + #8. Detail
  di `docs/launch.md` › H-2 › Merge.
- Orang A: hari 1–3 di `a/hari-1-3` (PR #1), hari 4–11 di `a/hari-4-11` (PR #3), **hari 12–14 selesai** di `a/hari-12-14`
  (PR #4, ditumpuk di atas #3): keamanan, privasi, performa, monitoring, kartu share baru "Marquee", runbook launch.
  **H-2 dijalanin Sab 5 Des**: semua PR di-merge ke `main`, 15 migration masuk produksi, situs live = `main` (`e236c99`), CAPTCHA nyala.
  Berikutnya tes 2 akun di HP (`docs/tes-manual.md`) → benerin bug → launch.
  **Launch H-3 selesai 4 Des (mode $0)**: SMTP Gmail, template email, Redirect URLs, Google OAuth, Turnstile (detail di docs/launch.md › Mode $0).
  **A7 Lobi server + konfirmasi umur: kode selesai 4 Des** di `a/hari-15-21` (PR #5, ditumpuk di atas #4), semua di belakang
  `LOBBY_ENABLED=false`. Template email login baru (en, ada sapaan) udah dipasang di Supabase (4 Des).
  Berikutnya: staging Supabase asli (Bagian 2), H-2 (merge + migration + env Vercel + CAPTCHA Supabase, setelah B review), H-1 smoke,
  hari H pantau, lalu Lobi beta (migration A7 + Realtime private-only + `LOBBY_ENABLED=true` pas B7 siap).
- **Orang B tiruan (haigie)** (sesi cloud, keputusan owner 4 Des) ngerjain sisa B hari 4–21. `b/hari-4-7` (dari `a/hari-12-14`):
  Bagian 1 fondasi Midnight Pixel + avatar pixel ✅, Bagian 2 alur inti setelah login ✅, latar landing "Malam Nonton" ✅,
  **B3 Reveal ✅** (20 momen berkoreografi). `b/hari-8-13` (dari `b/hari-4-7`): **B4 halaman hasil ✅** (cerita ala Wrapped,
  4 rak, panel share, halaman publik `/b/[id]`), **B5 Ruang Ganti + profil publik `/u/[username]` ✅, B6 item premium ✅** (di belakang
  `BILLING_ENABLED`). **QA + review hari 12–13 ✅** (reviewer + audit security per PR, semua temuan dibenerin; axe 0, target ≥ 44 px),
  PR B-1 + B-2 dibuka. **B7 Lobi tampilan ✅** di `b/hari-15-21` (dari `b/hari-8-13` + merge `a/hari-15-21`) + perbaikan
  review bagian 1 (loop panggung, roster, ruang) + bagian 2 (channel Realtime, chat, kartu, mute, toast, kalimat umur; 5 Des), PR B-3 dibuka.
  **Kostum film + trial 14 hari + koin ✅ (5 Des)** di `b/kostum-film` (dari `b/hari-15-21`): 41 item dari 21 film, tab Film di
  Ruang Ganti, koin + paket koin (nonaktif sampai billing nyala). Plus **kontak developer** di kepala halaman publik (permintaan owner).
  Spesifikasi: `docs/film-costumes.md`. PR kostum film dibuka (base `b/hari-15-21`).
  **Review PR A #1–#5 ✅ (5 Des)**: temuan #23–#38 di docs/security.md, perbaikan server + Lobi di PR #10. **Perbaikan launch sisi B ✅**
  di `b/kostum-film`: halaman "Lanjut masuk" (link email tahan pemindai), petunjuk Google di browser dalam aplikasi, foto profil
  dikecilin di browser, baris akun "Bukan kamu?", cek origin form (#39–#40). Daftar tes HP: `docs/tes-manual.md`.
  **Orang B (fadli)** fokus bikin `character.riv` + review PR B tiruan.
- Orang B (fadli): **B1 + B2 selesai** di branch `b/b1-b2` (ditumpuk di atas `a/hari-1-3`). Karakter **pindah ke 2D Rive** (2 Des), nunggu Orang A setuju karena CLAUDE.md/docs ikut berubah. Arah visual: **A Premiere** (Box Office disimpan). Masih nunggu **file `public/rive/character.riv`** (dibikin di editor Rive). Berikutnya: B3 Reveal.

### Tahap Orang A

| Tahap | Jadwal | Status |
| --- | --- | --- |
| Fondasi (repo, Supabase, RLS, auth, CI) | hari 1 | ✅ Selesai, live |
| A1 — Import RSS + ZIP, cocokin TMDB | hari 2–3 | ✅ Selesai (102/102 film) |
| A2 — Mesin skor + tier | hari 4–5 | ✅ Kode selesai (kalibrasi asli nunggu 20 pasangan) |
| A3 — 4 rak rekomendasi | hari 6–7 | ✅ Selesai |
| A4 — Undangan, persetujuan, kartu share | hari 8–11 | ✅ Selesai |
| A5 — Inventori, unlock, profil publik, PFP | hari 8–11 | ✅ Selesai |
| A6 — Pembayaran Polar + keamanan | hari 10–11 | ✅ Selesai (di belakang `BILLING_ENABLED=false`) |
| Security review + serang diri, privasi, tes beban | hari 12–13 | ✅ Selesai (stack lokal; staging Supabase asli nunggu token) |
| Kartu share baru "Marquee" (gaya Wrapped, keputusan owner) | hari 12–14 | ✅ Selesai, nunggu review B + font owner |
| Launch: runbook, smoke, kill switch, pantau error | hari 14 | ✅ Runbook + skrip siap (`docs/launch.md`); eksekusi nunggu merge + akun owner |
| A7 — Lobi server + konfirmasi umur | hari 15–21 | ✅ Kode selesai (PR #5, di belakang `LOBBY_ENABLED=false`); migration produksi + nyala nunggu B7 |

### Tahap Orang B

| Tahap | Jadwal | Status |
| --- | --- | --- |
| B1 — Design system + aset logo | hari 1 | ✅ Selesai (arah: Premiere) |
| B2 — Pipeline karakter (2D Rive) | hari 1–3 | ✅ Kode selesai, nunggu `character.riv` |
| B1v2 — Midnight Pixel + avatar pixel (B tiruan) | hari 4 | ✅ Selesai (`b/hari-4-7`) |
| Alur inti: onboarding, home, undangan, settings, about/privacy (B tiruan) | hari 4–5 | ✅ Selesai (dicek pakai fixture; Supabase asli belum) |
| B3 — Reveal & momen ketemu | hari 4–7 | ✅ Selesai (B tiruan, avatar pixel; Rive `Duo` nyusul pas .riv ada) |
| B4 — Halaman hasil & template share (B tiruan) | hari 8–11 | ✅ Selesai (`b/hari-8-13`; dicek pakai fixture, Supabase asli belum) |
| B5 — Ruang Ganti & profil publik | hari 8–11 | ✅ Selesai (B tiruan, `b/hari-8-13`; dicek pakai fixture, Supabase asli belum) |
| B6 — Item premium & halaman beli | hari 10–11 | ✅ Selesai (B tiruan; di belakang `BILLING_ENABLED`, katalog v1 belum punya item premium) |
| QA + review B-1/B-2 (B tiruan) | hari 12–13 | ✅ Selesai (temuan reviewer + security dibenerin; tes HP beneran nunggu owner/Fadli) |
| B7 — Lobi tampilan (B tiruan) | hari 15–21 | ✅ Selesai + review bagian 1 & 2 (`b/hari-15-21`, PR B-3); nyala bareng Lobi beta A7 |
| Kostum film + trial 14 hari + koin (B tiruan, permintaan owner 4 Des) | sebelum launch | ✅ Kode selesai 5 Des (`b/kostum-film`); paket koin nyala setelah `BILLING_ENABLED` |
| Kontak developer (B tiruan, permintaan owner 5 Des) | sebelum launch | ✅ Selesai (`b/kostum-film`) |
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
- [x] **A · Hari 4–5 — A2 mesin skor** (spesifikasi: `docs/engine.md`)
  - `lib/engine/`: `score.ts` (R Pearson+shrinkage, O Jaccard idf, D cosine DNA selera, bobot adaptif, sigmoid), `features.ts`, `reasons.ts`
    (3 alasan = key i18n), `persona.ts`, `blend.ts` (`computeBlend`), `config.ts` (k=8, c=0.51 sementara), `calibrate.ts`
  - `lib/types.ts`: `BlendResult.reasons`/`personas` jadi key i18n (`I18nRef`, `PersonaKey`, `DuoPersonaKey`)
  - Data film lengkap dari TMDB (sutradara, negara, keyword, studio): migration `20261204…_film_details`, `lib/tmdb/details*`, `enrich.ts`
  - Skrip: `pnpm engine:calibrate <pairs.csv>`, `pnpm films:enrich`
  - Cek export asli: diri sendiri 98, separuh+noise 89, rating dibalik 62. Sintetis: A vs A ≥ 97, acak median ~45, teman ~73
- [x] **A · Hari 6–7 — A3 rak rekomendasi** (spesifikasi: `docs/recs.md`)
  - `lib/recs/build.ts` (kandidat `/recommendations` + `/discover`, 2 tahap, upcoming + `release_dates` per region, platform JustWatch),
    `shelves.ts` (4 rak, aturan docs/recs.md), `predict.ts`, `regions.ts`, `hydrate.ts` + `texts.server.ts` (sinopsis per bahasa, tabel `film_texts`)
  - Cek ke TMDB asli (region ID + US): 3,1 detik, 190 request
- [x] **A · Hari 8–11 — A4 undangan + kartu share** (spesifikasi share: `docs/share.md`)
  - Tabel `blends` + `blend_shelves` (RLS: pengundang lihat undangannya, yang diundang baru lihat setelah setuju, `token_hash` nggak kebaca client)
  - `lib/blend/` (service, repo, compute, view): undangan 7 hari (token cuma disimpan hash), blend dihitung setelah setuju, beda pilihan → bestie,
    hapus = cascade, cache rak 24 jam
  - Kartu share `next/og`: story/post/x/og + `?scale=2`; publik cuma kalau `share.public`; nggak pernah bawa rating detail
- [x] **A · Hari 8–11 — A5 inventori + profil publik**
  - `Item.mesh3d` → `rig2d` (disetujui A & B). Katalog v1 30 item original (migration data `20261209000001_items_seed.sql`; slug = enum di `character.riv`)
  - `inventory` (server yang nulis), `profiles.loadout` (cuma lewat `equip_item` / `set_skin_tone`), bucket `pfp`
  - Unlock item selera otomatis tiap import (`lib/items/unlock.ts`), Set Duo di belakang `DUO_SET_ENABLED=false`
  - Profil publik (cuma data publik), upload PFP (`sharp`: crop 512, WebP, EXIF dibuang)
- [x] **A · Hari 10–11 — A6 pembayaran Polar** (mati: `BILLING_ENABLED=false`)
  - `products`, `entitlements`, `webhook_events`, bucket `premium` privat; `billing_grant` / `billing_revoke` (satu transaksi, idempotent per event)
  - Webhook: tanda tangan Standard Webhooks dicek sebelum JSON dibaca; refund penuh nyabut item + lepas dari loadout
  - `/security-review`: nggak ada temuan ≥ 8/10. Yang tetap dibenerin: peracunan cache `film_matches`, username `_` jadi wildcard,
    event "paid" telat setelah refund
- [x] **A · Hari 12–13 — keamanan, privasi, performa, monitoring** (detail + temuan: `docs/security.md`, privasi: `docs/privacy.md`)
  - `lib/api/route.ts`: semua route lewat satu pembungkus (auth, cek Origin, rate limit 429 + `Retry-After`, Turnstile, body dibatasi byte,
    zod, kill switch, log). Tes struktural: route tanpa `route()` / tanpa limit = gagal
  - Rate limit Postgres (`rate_limits`, `rate_limit_hit`/`peek`, kunci HMAC IP), aturan di `lib/security/limits.ts`, fail-open + dicatat
  - Login: Google (`signInWithOAuth`, PKCE) + email; Turnstile lewat captcha Supabase Auth + di "bikin undangan" (`TurnstileField`)
  - Verifikasi username `MB-XXXX` wajib (`/api/me/letterboxd/claim|verify`), `username` cuma ditulis server, import RSS cuma username sendiri
  - Header keamanan + CSP (produksi), PFP lama dihapus, kartu publik `s-maxage=300`, batas 20.000 tontonan, trigger privasi < 18
  - Privasi: `DELETE /api/me` (hapus akun + file + cascade), `GET /api/me/export`, cron harian `cleanup_expired()`
  - Performa: lengkapi data film saat import (`after()`), rak dihitung setelah accept (skor langsung balik), cache TMDB lintas blend,
    `pnpm bench` + `pnpm load`
  - Monitoring: `logError` → log Vercel + `ops_events`, `onRequestError`, `/api/health`, `/api/ops/summary` (Bearer), alert GitHub 15 menit,
    analitik produk (`events`, view `ops_daily`)
  - Persetujuan share **dua anggota** (`blends.share = { a, b }`, berlaku = publik kalau dua-duanya mau, sembunyi kalau salah satu minta)
  - Serang diri: `tests/db/attack.test.ts` + `hardening.test.ts`, `pnpm attack` 46/46, `pnpm flow` 21/21, audit 2 agen + `/security-review`, 22 temuan dibenerin
- [x] **A · Hari 12–14 — kartu share "Marquee"** (spesifikasi: `docs/share.md`). Gaya Wrapped × Midnight Pixel di atas arang logo:
  lampu dua warna selera yang dipecah jadi pixel + dither Bayer (`lib/share/render/light.ts`), angka raksasa Unbounded 900, ember popcorn pixel
  bergaris warna A/B, garis horizon 6 warna logo, 3 poster bernomor pixel. 4 format + versi rak kosong. Font lewat peran (`lib/share/render/fonts.ts`).
  `pnpm share:preview <folder>` buat ngecek tanpa DB/TMDB
- [x] **A · Hari 14 — sprite kartu ikut film** (permintaan owner: "jangan cuma popcorn"). 13 motif pixel original (hantu, hati,
  piring terbang, kacamata hidung-kumis, kaca pembesar, awan hujan, tongkat bintang, kaktus, kamera film, not balok, petir, jam pasir, popcorn),
  dipilih dari genre film #1 Tonton Bareng; cadangan genre bareng → persona → popcorn. Tabel di `docs/share.md` › Sprite per genre.
  `Rec.genreIds` ditambah (file bareng `lib/types.ts`, B approve). `pnpm share:preview` bikin `motifs.png` (lembar kontak)
- [x] **A · Hari 14 — launch**: `docs/launch.md` (H-3 sampai hari H, env, Supabase Auth, Google, rollback, kill switch), `pnpm smoke <url>`
  (22 cek cuma-baca, aman ke produksi), kill switch `PAUSE_SIGNUPS` / `PAUSE_INVITES`
- [x] **A · Hari 15 (dikerjain 4 Des) — A7 Lobi server + konfirmasi umur** (kontrak B7: bagian "Buat Orang B" › Kontrak Lobi)
  - Umur: `profiles.birth_year` + `age_confirmed_at` (migration `20261215000000_age`), `set_birth_year` sekali (server), dewasa =
    umur minimum ≥ 18 (konservatif), di bawah 13 dikunci tanpa nyimpen tahun lahir, `refresh_adults()` di cron harian. `POST /api/me/age`,
    `GET /api/me` + `ageConfirmed`, `birthYear`. Nggak di belakang flag
  - Lobi (`20261215000001_lobby`): `lobby_rooms` (main, trailer, horror, animation), `lobby_sessions` (TTL 2 menit + heartbeat),
    `follows`, `blocks`, `chat_requests`, `chat_messages`, `reports`, `lobby_mutes`. RLS: client cuma baca baris sendiri; semua tulis lewat
    fungsi service role yang ngecek umur/blokir/mute di database (`lobby_join`, `social_follow|block|unblock`, `chat_request_create|respond`,
    `chat_send`, `report_create` + auto-mute 3 pelapor/24 jam → 24 jam, strike kedua dalam 30 hari → 7 hari)
  - Realtime (`20261215000002_lobby_realtime`): channel private `lobby:<room>:<n>` (presence + posisi), `…:sys` (event server, client cuma
    baca), `user:<uid>` (kotak masuk, cuma pemilik). Server broadcast lewat REST (`lib/lobby/server/realtime.server.ts`)
  - `lib/lobby/server/`: filter kata en+id (leetspeak, huruf diulang, `f.u.c.k`, link/email → `***`; Scunthorpe/assistant/Nigeria lolos),
    perkiraan cocok dari data publik, kartu (aturan buka), roster, chat, sosial, Ajak Blend dari Lobi
  - 16 route `/api/lobby/*` lewat `route()` + `assertLobby()`; limit baru (`lobbyRead|Join|Heartbeat|Emote`, `follow`, `block`, `chatRequest`,
    `chatSend` + `chatSendDaily`, `report`, `ageConfirm`), Turnstile di minta chat / lapor / Ajak Blend
  - Privasi: ekspor + bagian `lobby` (pesan yang dikirim sendiri aja), retensi di `cleanup_expired` (chat 90 hari, permintaan ditolak 30 hari,
    laporan 180 hari setelah ditutup, sesi 1 hari), `ops_summary.lobby` (online, laporan terbuka, mute)
  - Tes: `tests/db/lobby.test.ts` (umur, RLS 8 tabel, fungsi ditolak buat client, kapasitas 30/instance, blokir beda instance, Realtime
    Authorization lewat shim, follow/chat/blokir/lapor/mute, retensi, cascade), `lobby-filter.test.ts`, `lobby-estimate.test.ts`,
    `api-routes.test.ts` (assertLobby + Turnstile), `pnpm attack` + skenario Lobi/Realtime. Tes struktural route dibenerin biar lolos di Windows
  - Audit keamanan (subagent `security`, 4 Des): nggak ada temuan tinggi. 2 sedang dibenerin (follow nembus `showInLobby: false`;
    umur anak bisa ditebak lewat `adults_only`), plus rendah: deadlock `chat_send`, balapan blokir vs masuk ruang, peminta wajib
    terverifikasi, filter (zero-width, Kiril, fullwidth, titik disamarin), auto-mute cuma pelapor yang pernah kontak. Sisanya dicatat
    di docs/security.md › risiko (Realtime nggak langsung dicabut, yang diblokir bisa curiga)
- [x] **A · Template email login baru** (permintaan owner 4 Des): `supabase/templates/magic_link.html` + `confirm_signup.html`, bahasa Inggris
  natural ("Hi there," → tombol → masa berlaku → abaikan kalau bukan kamu), garis 6 warna logo, link cadangan. Tempel di dashboard: docs/launch.md H-3 langkah 6.
  **Versi gelap (owner 4 Des, "jangan putih, pakai warna UI, ada logo")**: kartu arang, logo + wordmark kiri atas
  (`public/brand/derived/logo-email.png`, crop logo asli lewat `pnpm brand:assets`), sapaan serif, tombol gading, potongan tiket
  "Admit one · Valid 1 hour". Logo sementara di-host raw GitHub per commit; ganti ke URL Vercel di H-2.
  **Fix Gmail iOS mode gelap (owner 4 Des)**: app Gmail ngebalik email gelap jadi terang + logo keliatan kotak. Benerin pakai
  `color-scheme: light only` (nilai satu-satunya yang dihormati app Gmail) + logo email transparan (latar arang dibuang di script)
- [x] **A · 5 Des — beli cuma 18+** (syarat Polar, `docs/polar.md`): `POST /api/billing/checkout` ngecek `profiles` dulu →
  403 `age_required` (tahun lahir belum dikonfirmasi) / `adults_only` (di bawah 18) sebelum checkout Polar dibikin. Logika `lib/billing/age.ts`
  + tes, tes struktural di `api-routes.test.ts`. Teks `error.age_required` / `error.adults_only` (en+id) dibikin umum (nggak cuma Lobi); file B, silakan rapikan.
- [x] **A · 5 Des — review PR B #6, #7, #9, #8 (wilayah A + file bareng)**: CI empat PR hijau di commit terakhir; audit keamanan
  `b/kostum-film` (0 tinggi) + fix B di `1bc58ec` dicek (cek 18+ tinggal versi A, kunci per order, refund sebagian, cron trial). Review
  kode: 0 blocker; temuan (CLAUDE.md Koleksi Film vs syarat HAKI Polar, saklar mati kostum film, docs refund/roster/privasi basi,
  slug film di analitik, refund sebagian buat akun yang udah dihapus = 500 terus, dll.) dikirim ke sesi B lewat owner.
  `docs/launch.md` disiapin buat jadwal maju (H-2 Sen 7 Des): urutan merge 9 PR (merge commit, base dipindah ke `main`), 14 migration
  termasuk A7 + kostum film, env Polar/Rive. `docs/polar.md`: aturan refund koin disamain ke kode B
- [x] **A · 5 Des — persiapan H-2 di komputer A (cuma baca ke produksi)**: Supabase CLI v3.5 login (owner) + `link`; `db push --dry-run
  --remote` dari ujung tumpukan `1bc58ec`: produksi cuma punya `init`, 14 migration nunggu (jadi **15** sejak PR #10 masuk tumpukan:
  `20261215000003_lobby_review_fix`). PostgreSQL 18 client (`pg_dump`, winget,
  izin owner) + backup percobaan `public`/`auth`/`storage` (Postgres 17.12, 471 entri, di `Documents\movieblend-backups`, di luar repo;
  password database di-reset + diketik owner di jendela cmd terpisah, karena prompt tersembunyi nggak jalan di panel Terminal app).
  Runbook H-2 disesuaiin: `pnpm.cmd`, `--remote` wajib, backup pakai `pg_dump`. `db push` beneran nunggu merge `main`
- [x] **A · Sab 5 Des — H-2 dijalanin (owner majuin dari Sen 7, buat tes HP)**. Detail + angka: `docs/launch.md` › H-2 (kotak "Udah dijalanin").
  10 PR di-merge (urutan B, `main` = `e236c99`, CI hijau) → 15 migration ke produksi (backup 18:08 masih terbaru, dicek read-only) →
  env Vercel (Google nyala, Turnstile, `OPS_SECRET`, `CRON_SECRET`) → deploy CLI → CAPTCHA Turnstile di Supabase → smoke 23/23.
  `localhost` dihapus dari Redirect URLs. Rate Limits email **tetap 20/jam** (batas Gmail; saran B naikin ke 100 nggak dipakai).
  Review PR #10 (2 agen, 5 Des): nggak ada blocker. Yang sebaiknya dibenerin abis tes HP: batas waktu "Setuju" belum motong
  request TMDB yang lagi jalan (`lib/blend/compute.server.ts`, `lib/tmdb/enrich.ts`), `/api/u/<nama>` 404 kalau huruf besar-kecil
  beda dari yang disimpan, `POST /auth/confirm` + tukar kode Google belum di-rate-limit (bisa ngabisin batas verifikasi Supabase
  per IP Vercel), cek `chat_request_create` vs blokir pas balapan, regex tes struktural import gagal di checkout Windows (CRLF),
  komentar PFP "5 MB"
- [x] **A · Sab 5 Des — perbaikan dari tes HP owner** (PR #12, `a/tes-hp-fix`; file B ditandai di PR):
  - Bikin undangan selalu 403 "Verifikasi anti-bot gagal" di produksi, tanpa jejak di log. `verifyTurnstile` sekarang balikin
    `reason` (kode Cloudflare / action / hostname / nggak kejangkau / token kosong), `route()` nyatet lewat `logWarn` (cuma di log
    server). **Penyebab (dari `ops_events`): `siteverify:invalid-input-secret`** = `TURNSTILE_SECRET_KEY` di Vercel bukan secret
    yang valid. Owner tempel ulang Secret key widget (format dicek tanpa baca nilai) → deploy ulang → bikin undangan 201 (14:15 UTC).
    PR #12 di-merge (`main` = `ce78fee`), live, smoke 23/23.
  - `/start` langkah 3: riwayat ZIP yang udah kesimpan tampil ("N film tersimpan di akun kamu" + tanggal), langsung Beres, tombol
    upload export yang lebih baru (`ownProfile.zip`). File ZIP tetap nggak pernah ke server.
  - Latar adegan bioskop gerak (`SceneBackdrop`, theater.webp landing) di login, beranda, profil publik.
  - Logo web transparan + HD (owner): `logo-clear.webp` / `mark-clear.webp` dari `pnpm brand:assets` (color-to-alpha, file asli utuh).
  - Regex tes struktural route di Windows (CRLF) dibenerin.
- [x] Total test A+B (`b/kostum-film` `cc2c948` + merge PR #10): **792 unit** (60 file) + **232 tes DB** (Postgres lokal), semua lolos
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
- [x] **B tiruan (haigie) · Bagian 1 — fondasi Midnight Pixel** (`b/hari-4-7`, commit `0c4a441`)
  - Arah pixel jadi default (`[data-direction=pixel]`), font judul Pixelify Sans, angka momen Unbounded, nomor Jersey 10 (`next/font/local`)
  - Komponen: `GlassPanel`, `ChevronCapsule`, `DoubleFrame`, `Stripes`, `PixelArt`, `MotifSprite`, `NavIsland`, `LocaleSwitch`, `SiteFooter`
  - Avatar pixel original (`components/character/pixel/`), aset dari kode `pnpm art:build`, landing + login baru, grup `(app)` + `requireUser`
- [x] **B tiruan (haigie) · Bagian 2 — alur inti setelah login** (commit `316020e`)
  - `/start` 3 langkah: kamu (region, zona waktu, bahasa, warna selera) → verifikasi Letterboxd `MB-XXXX` + RSS → ZIP opsional
    (progres per tahap, serial TV + "belum pasti cocok" dipisah, item yang kebuka)
  - `/blend/new` (mode + Turnstile → link, Bagikan/Salin), `/invite/[token]` publik (noindex, no-referrer; belum login / belum ada film / siap,
    terima → `/blend/<id>?reveal=1`), `/settings` (server action + zod + `hitLimit('userWrite')`, ekspor, hapus akun, keluar), `/about`, `/privacy`
  - View dipisah dari halaman + fixture di `/[locale]/styleguide/views/<view>` buat QA tanpa Supabase
- [x] **B tiruan (haigie) · latar landing "Malam Nonton"** (commit `99c3eaa`, permintaan owner 4 Des): dua orang nonton bioskop dari belakang,
  pixel art original dari kode (`scripts/art/theater.ts`, 384 × 216, 8 frame). WebP animasi 52 KB + frame diam 21 KB buat reduced motion
  (`PixelArt stillSrc`). HP di-crop ke pasangan + layar; desktop panel kaca di kursi kosong sebelah kiri

- [x] **B tiruan (haigie) · B3 Reveal 12 detik** (`components/reveal/`, lab `/[locale]/styleguide/reveal`)
  - Urutan (fungsi murni `timeline.ts`): letterbox + kedip proyektor → pita pembuka film 3-2-1 (cincin + sapuan jarum 12 langkah,
    sprocket, goresan; monokrom) → kilat potong → dua avatar jalan masuk, lampu panggung dua warna selera naik (dither Bayer,
    `lightGrid` dari kartu share) → skor muter ala penghitung tiket (Unbounded 900, gradasi A → B) → cap tier (`tierLabelKey`)
    + panggung getar → momen berdua + subtitle adegan → tombol
  - **20 sel docs/moments.md punya koreografi sendiri** (`choreography.ts`): 13 pose lengan baru di avatar pixel (`ARMS`:
    salaman, tos tinggi, tos kepalan, peluk, tepuk punggung, hormat, lempar, gandengan, panco, sorak, …) + kepala miring,
    gerak per sel (`steps`), loncat via Web Animations. Efek sprite original (`sprites.ts`): percikan, kilau, popcorn
    (meletup/dilempar/berserakan), hati, not balok, keringat, debu, zap tatapan, tumbleweed, remote (dipegang/jatuh), earphone,
    deret kursi bioskop, hujan sobekan tiket (cuma 90+ partner). `cheek-kiss` tetap lewat `safeMoment()`
  - Lewati / Escape (Escape lagi = tutup) / `prefers-reduced-motion` / Save-Data → langsung pose akhir diam (`finalBeat`: beat
    terakhir + efek persist). Dialog native `showModal`, deskripsi sr-only berisi skor + tier + adegan, fokus balik ke judul hasil
  - `/blend/[id]` (versi awal, B4 nambah isi): loader server `app/[locale]/_lib/blend.server.ts` (cek sama persis dengan API:
    uuid → RLS → anggota → accepted, gagal = 404; profil dua anggota lewat admin cuma buat dua id itu, data publik aja),
    skor + tier + chip mode/keyakinan + pose akhir momen sebagai "poster" + tombol putar ulang. Reveal main otomatis sekali per
    blend per perangkat (flag localStorage, ditulis pas reveal beneran kebuka); `?reveal=1` dari "Setuju" = wajib main,
    halaman ditutup dari server biar nggak kedip (penutup hilang sendiri 2,5 detik kalau JS gagal), lalu `?reveal` dibuang
  - Ligatur "fi"/"fl" Pixelify Sans dimatiin global (`final` kebaca mirip kata lain di judul)
  - 67 tes baru (`tests/unit/reveal.test.ts`): 20 sel + penjaga partner + caption en/id, fase & hitung mundur, koreografi
    (posisi bulat, beat urut di dalam durasi, key efek unik, pose akhir sesuai cerita), lengan di dalam grid, pita pembuka,
    odometer. `pnpm moments:preview <folder>` = lembar kontak semua beat tanpa browser
- [x] **B tiruan (haigie) · B4 halaman hasil** (`b/hari-8-13`, lab `/[locale]/styleguide/views/blend*`)
  - `/blend/[id]` lengkap, urutan: hero (nama, skor + tier dari `tierLabelKey`, chip mode/keyakinan, pose akhir momen, tombol
    Putar cerita / Putar reveal / Bagikan) → **Kenapa segini** (3 alasan: cocok + sprite genre, beda + kotak bintang kalau alasannya
    "paling berantem", fakta seru; persona A / duo / B pakai headshot avatar) → **4 rak** → **Cara ngitungnya** (3 sub-skor R/O/D
    sebagai `role=meter` + keyakinan + catatan bobot) → **panel share** → hapus blend
  - Data hidup `BlendLive` (context client): rak diambil dari `GET /api/blends/<id>?locale=`, pas `shelvesPending` polling
    8 / 15 / 30 detik lalu berhenti (`stalled` + tombol Coba lagi); error jaringan/429 juga tombol Coba lagi. Skeleton `aria-hidden`
  - **4 rak** (docs/recs.md): chip lompat, baris geser snap (tombol panah di desktop, bisa Tab + panah), kartu `RecCard`: poster
    `next/image` + tab nomor urut (cuma Tonton Bareng & Segera Tayang), judul (`letterboxdTitle` menang) + tahun · durasi, alasan
    `recWhy.*` (bergaris A → B), sinopsis `line-clamp-3`, prediksi suka per orang, tanggal + platform per region unik
    (`Intl.DisplayNames`, label JustWatch), link Letterboxd (tab baru, dibacain pembaca layar). `oneHasSeen` dipecah "buat kamu" /
    "buat dia". `seenTogether`: satu kartu besar per badge (Telepati, Paling Berantem, Paling Kompak) + daftar, "Lihat lagi" (+24).
    Rak kosong = sprite + kalimat per rak (bukan disembunyiin)
  - **Cerita ala Wrapped** (`components/story/StoryShell.tsx` generik + `components/blend/BlendStory.tsx`): 9 slide maks (skor muter →
    tier + pose → 3 alasan → persona → badge → Tonton Bareng 3 poster → ringkasan + Bagikan / Tonton lagi). Progress bersegmen yang
    jalan dari animasi CSS (pause = `animation-play-state`), tap kiri 1/3 mundur, kanan 2/3 maju, tahan = pause, panah keyboard,
    Escape, tombol pause; reduced motion = nggak autoplay; tab disembunyiin = pause. Slide dibikin fungsi murni `blendStorySlides()`
    (`slides.ts`): tier dari `tierLabelKey`, ringkasan nggak bawa rating
  - **Panel share** (`SharePanel.tsx`): 4 format, preview blob, Bagikan (`navigator.share` file) / Unduh 2×, toggle publik +
    sembunyi nama per anggota, status publik / nunggu partner / partner minta / privat, Salin link. Detail: `docs/share.md`
  - **`/[locale]/b/[id]`** publik (`PublicBlendView`): kartu + skor + tier + CTA bikin Blend; 404 kalau belum dua-duanya setuju
  - Teks dari sudut pandang yang baca: key baru `recWhy.oneLovedForYou` / `oneLovedByYou`, `reason.differ.genreSplit` pakai
    `{fan, select}` (kamu / @nama). 113 key baru en + id
  - Fixture: `blend`, `blend-pending`, `blend-stalled`, `blend-low` (skor 23, keyakinan rendah, nama disembunyiin, rak kosong),
    `blend-public`. Dicek Playwright 390 × 844 + 1440 × 900 (semua slide cerita, overflow horizontal = 0)
  - 23 tes baru: `tests/unit/blend-result.test.ts` (teks per sudut pandang en/id, polling, status share, slide cerita, render
    `RecCard` + `SeenTogether`) + `tests/unit/public-blend.test.ts` (loader `/b/[id]`: cuma publik kalau dua-duanya setuju,
    nama ikut disembunyiin, anggota dialihin, id aneh / pending = 404)
- [x] **B tiruan (haigie) · B5 Ruang Ganti + profil publik, B6 item premium** (`b/hari-8-13`, lab `/[locale]/styleguide/views/wardrobe*`, `profile*`)
  - **`/wardrobe`** (`WardrobeView`): panggung karakter di atas latarnya (nempel di bawah nav pas digulir; HP ringkas, desktop kolom kiri)
    + PFP berdekorasi di pojok + pilihan klip (`idle`/`walk`/`sit`/`wave`, desktop). 8 tab (Rambut & kulit, Outfit, Aksesori, Aura,
    Pose, Latar, Foto profil, Dekorasi) pakai pola ARIA tablist (panah / Home / End, tab aktif digeser masuk layar di HP) + hitungan
    `punya/total`. Grid item: preview = item itu dipakai karakter kamu sendiri (rambut & aksesori kepala/wajah = headshot,
    latar = adegan, dekorasi = PFP berbingkai), tanda dipakai / gembok + bar progres / bintang premium
  - Kartu info item: nama, kelangkaan (permata), asal (Starter / Item Selera / Set Duo / Premium), soket, "didapet {tanggal}"; yang
    kekunci: syarat (`unlock` → "Tonton 50 film horor", genre dari `genre.<slug>`), `role=progressbar` + "tinggal N lagi". Tombol:
    Pakai / Lepas (slot opsional) / keterangan "Dipakai" (slot wajib) / Beli seharga {harga} / "Belum dijual"
  - Pasang lewat `POST /api/me/loadout` dengan **update optimis** (gagal = balik ke sebelumnya + pesan `error.<kode>`). Item kekunci bisa
    **dicoba** di panggung ("Lagi nyoba" + "Balik ke tampilanku"), nggak pernah dikirim ke server. Warna kulit 8 preset (`{ skinTone }`)
  - **Foto profil** (`PfpPanel`): "Bikin dari karakter" (`headshotBlob`, canvas) atau upload JPEG/PNG/WebP ≤ 5 MB (dicek client, server
    tetap ngecek) → draf + Pakai/Batal → `POST /api/me/pfp`. Server crop 512 WebP + buang EXIF (A5)
  - **`AvatarWithDecoration`**: PFP bulat 75% kotak + bingkai 48 × 48 di atasnya, `<picture>` + media reduced-motion = versi diam tanpa
    JS (bisa dirender server). Belum ada PFP → headshot karakter di atas lingkaran warna selera (sama dengan hasil "Bikin dari karakter")
  - **B6**: tombol beli cuma muncul kalau `billingConfig()` nyala + item ada di tabel `products` (harga cuma tampilan, diformat locale).
    Beli → `POST /api/billing/checkout` → `location.assign` ke Polar (bukan iframe). Balik `?checkout_id=` → `CheckoutReturn` polling
    `GET /api/billing/status` (0 / 2 / 3 / 5 / 8 / 12 detik) sampai ada entitlement aktif < 30 menit → refresh data; kalau webhook
    telat → "masih diproses" + Cek lagi. **Status bayar nggak pernah dibaca dari URL**
  - **`/u/[username]`** publik (`ProfileView`): panggung karakter + PFP berdekorasi, `@username` + Letterboxd terverifikasi, persona
    selera (sprite), **Rak Film** (top 4, link Letterboxd; kalau privat / pemilik < 18 → kalimat privat, versi pemilik ada link
    Settings), **Item Selera** (badge berpermata, urut paling langka), CTA **"Blend with me"** di atas + kartu penutup. Pemilik lihat
    banner Ganti tampilan + Bagikan (`navigator.share` / salin). 404 kalau username nggak ada / belum verified / kena rate limit
    `publicProfile`. `noindex, follow` + OG `profile`
  - `/blend/new?with=<username>` (dari "Blend with me"): judul + lede nyebut orangnya; undangan tetap link yang dikirim sendiri
  - **Fix penting (berlaku buat semua halaman login):** `getSessionUser` dulu nangkep sinyal "dynamic" dari `cookies()`, jadi
    `/home`, `/settings`, `/wardrobe` dibangun **statis** sebagai "belum login" (redirect ke login bisa kebakar ke HTML build dan kena
    semua orang). Sekarang `cookies()` dibaca di luar `try` + `unstable_rethrow`. Hasil build: tiga halaman itu jadi ƒ (per request,
    `Cache-Control: private, no-store`), landing / about / privacy tetap statis. Ada tes regresi di `tests/unit/app-pages.test.ts`
  - Kecil: nama item & persona pakai font UI (Pixelify Sans bikin "C" kebaca kayak "O" di ukuran kecil: "Curls" → "Ourls");
    `styleguide.directions.pixel` yang hilang ditambah (sebelumnya error `MISSING_MESSAGE` pas build)
  - 121 key baru en + id (`wardrobe.*` 94, `profile.*` 23, `blendNew.with*`, `item.velvetCurtain` = item premium khusus fixture)
  - Fixture: `wardrobe`, `wardrobe-outfit`, `-accessory`, `-decoration`, `-pfp`, `-checkout`, `-new` (akun baru, belum verified),
    `profile`, `profile-own`, `profile-private`. Dicek Playwright 390 × 844 + 1440 × 900, en + id, overflow horizontal = 0
  - 34 tes baru: `tests/unit/wardrobe.test.ts` (30 item katalog asli kebaca utuh + bingkai ada filenya + nama en/id, validasi
    kind/slug/soket/bingkai, pasang/lepas = aturan `equip_item`, slot UI = slot API, syarat unlock, urutan grid, batas upload = server,
    entitlement baru, render bingkai diam / progres / tombol beli, loader profil: bingkai premium nggak tampil, badge cuma selera/duo)
    + 2 tes regresi sesi di `app-pages.test.ts`

- [x] **B tiruan (haigie) · QA + review hari 12–13** (`b/hari-4-7` commit `ca2672e`, `b/hari-8-13` commit `be3dca8` + merge B-1)
  - **Sapu QA** (skrip Playwright + axe-core 4.14, fixture `/[locale]/styleguide/views/*` + 5 halaman, 390 × 844 / 1440 × 900, en / id,
    reduced motion): axe WCAG 2.1 AA, overflow horizontal, console error, animasi tanpa henti pas reduced motion, target sentuh ≥ 44 px,
    fokus keliatan pas Tab. Yang ketemu & dibenerin: `--mb-subtle` #8A9099 → **#99A0A8** (4.21:1 di kartu), swatch warna onboarding
    4 kolom di HP (34 → 44 px), link "verifikasi Letterboxd" Ruang Ganti 16 → 44 px, ukuran judul item/persona
  - **Review per PR** (subagent `reviewer` + audit `security`, nggak ada blocker/high). B-1 dibenerin:
    - `/styleguide/**` **mati di produksi** (`styleguideEnabled()` → `notFound()` di tiap `page.tsx`, tes struktural; di layout nggak
      cukup karena Next 16 tetap ngirim isi halaman). Fixture pakai komponen asli (hapus akun, simpan profil, bikin undangan)
    - `appNextPath` dinormalisasi parser URL dulu (`/en/../auth/…`, `%2e%2e`, backslash ditolak), pindah ke `lib/next-path.ts`;
      `app/auth/confirm` ikut pakai itu
    - Reveal: event `close` native = sumber kebenaran (Chrome 120+ bisa nutup dialog tanpa `cancel` yang bisa dibatalin → dulu scroll
      kekunci + putar ulang mati). Penjaga `cheek-kiss` beneran: `verifiedRelationship()` (partner cuma kalau pilihan dua anggota partner)
    - Ganti bahasa + redirect error Google bawa `?next=`; nama bahasa dari `Intl.DisplayNames`
    - Zona waktu cadangan: cookie fungsional `mb_tz` (zona browser) → `viewerTimeZone()` di layout `(app)`, dashboard, undangan
    - `NavIsland` pola disclosure (Escape balikin fokus), `useFocusTarget()` pas isi diganti (undangan siap, kode verifikasi, hasil ZIP,
      undangan ditolak + jalan ke Ajak Blend)
  - B-2 dibenerin: guard rate limit `cache()` sebelum loader `/u` + `/b` (metadata nggak bisa lewatin batas), `/wardrobe` + `userRead`,
    polling rak nggak bisa ngebalikin "sembunyikan nama" (`versionGate`), checkout cocokin SKU yang dibeli + banner nggak hilang + reset
    bfcache, pasang optimis per slot, Ajak Blend di profil sendiri, radio asli buat pilihan (`ChipRadio`), cerita `aria-disabled`, live
    region Ruang Ganti, `aria-pressed` cuma slot opsional, rating format locale, harga satuan terkecil ISO 4217, kartu tanpa poster disaring
  - Tes baru: `next-path` (11 kasus serangan), `styleguide-gate` (env + tiap page), penjaga partner, `public-guard`, SKU/slot/harga, polling
    vs share, radio, kartu tanpa poster → 549 unit (+33)

- [x] **B tiruan (haigie) · B7 Lobi tampilan** (`b/hari-15-21`, commit `08d855a` + `ff40088`; lab `/[locale]/styleguide/views/lobby*`)
  - `/lobby` (di belakang `LOBBY_ENABLED`, mati = 404). Gerbang dari `GET /api/lobby`: tahun lahir → tutup (< 13) / verifikasi Letterboxd →
    pilih ruang (4 ruang, cuplikan dari renderer) → ruang isometrik pixel: panggung kanvas (tap lantai = jalan, A*), emote, dock
    Orang / Obrolan / Ajak Blend, panel samping di desktop. Tiap keadaan punya jalan ke Ajak Blend
  - Kartu orang (`CardSheet`): Ajak Blend paling depan, Ikuti, Ajak ngobrol, Rak Film, Keamanan (blokir / lapor + Turnstile). Tombol ikut
    `actions` dari server; kartu privat (404) tetap bisa blokir & lapor; bingkai cuma yang publik
  - Obrolan 1-on-1 (dewasa aja): permintaan / aktif / nunggu, teks biasa, muat lebih lama, lapor. Kotak masuk Realtime: undangan Blend
    (path divalidasi `invitePath`), permintaan chat, pesan baru → toast + hitungan belum dibaca
  - Settings: bagian Umur (`POST /api/me/age`, sekali isi). Home: kartu Lobi kalau nyala
  - **Perbaikan review bagian 1** (`ff40088`): penjadwal frame `lib/lobby/client/loop.ts` (maks 1 rAF nunggu, timer santai nggak numpuk,
    berhenti pas nggak kelihatan; dulu rAF bisa dobel), roster cuma bawa data avatar (`rosterAvatar`, PFP nggak bocor), "hantu" 60 detik +
    backoff 2 → 60 detik biar roster nggak di-fetch terus, tombol Masuk selalu ada (server yang bilang `room_full`), kapasitas dari data
    (bukan angka 30), cincin pilihan tetap digambar pas reduced motion, `touch-pinch-zoom`
  - Fixture pakai transport tiruan (bot ber-seed). 29 tes baru (`lobby-ui`, `lobby-loop`)
  - **Perbaikan review bagian 2** (5 Des):
    - Channel Realtime diantriin per client (`lib/lobby/client/channels.ts`). realtime-js 2.x make ulang channel bertopic sama dan
      `removeChannel` ngebuang semua channel bertopic itu. Jadi buka = bongkar yang lama dulu (ditunggu), tutup = cuma kalau objeknya
      masih ada. Sambung ulang / StrictMode nggak bikin handler dobel, dan tutup telat nggak ngebuang channel baru.
    - `useLobbyRoom`: `not_in_lobby` diperlakukan sama dengan `session_expired` (masuk lagi, maks 3x berturut-turut lalu error ke layar).
      Roster gagal (termasuk yang pertama) dicoba lagi dengan jeda dobel. Heartbeat ikut aturan yang sama.
    - Chat:
      - Obrolan cuma dianggap "lagi dibaca" selama kelihatan. Sheet HP ditutup atau tab disembunyiin = pesan baru jadi belum dibaca + toast.
      - Pesan yang nyampe sebelum riwayat selesai diambil ditahan lalu digabung (`mergeMessages`: nggak dobel, urut waktu).
    - Kartu orang `key={userId}` + respons follow/chat yang telat dari kartu sebelumnya dibuang.
    - Desktop = `64rem` (sama dengan `lg:`).
    - Mute selesai sendiri pas `mutedUntil` lewat (`useActiveUntil`, satu timer, bukan polling).
    - Toast:
      - `seq` naik tiap dikirim ulang, jadi timernya mulai lagi.
      - Berhenti pas hover mouse / fokus keyboard, lalu lanjut dari sisa waktu (WCAG 2.2.1).
    - Kalimat umur netral:
      - Akibat di bawah 18 nggak disebut sebelum tahun lahir diisi (`lobby.age.help`, `settings.ageBody` baru). Biar nggak jadi
        petunjuk buat ngisi tahun palsu.
      - Setelah diisi, yang di bawah 18 dapet `lobby.age.doneMinor`.
      - Privasi dipisah: `privacyAgeUnset` (belum isi) vs `privacyMinor` (udah dikonfirmasi).
    - Lapor dari chat bisa milih pesan: 5 terakhir dari dia (paling baru kepilih), atau "nggak ada yang khusus".
    - Batasan spoof posisi + salah sasaran dicatat di `docs/security.md` (file bareng).
    - 16 tes baru di `tests/unit/lobby-review2.test.ts`, termasuk tiruan realtime-js buat antrian channel.
- [x] **B tiruan (haigie) · Kostum film + trial 14 hari + koin** (`b/kostum-film`, 4–5 Des; spesifikasi `docs/film-costumes.md`;
  lab `/[locale]/styleguide/views/wardrobe-film`, `-film-ended`, `-film-topup`)
  - **41 item dari 21 film**, nama `Karakter – Film`: Fight Club, Little Miss Sunshine, Justice League (gelombang 1); Spider-Verse,
    Joker, The Avengers, Black Panther (gelombang 2); The Big Lebowski, Pulp Fiction, Taxi Driver, A Clockwork Orange, The Royal
    Tenenbaums, The Life Aquatic, Breakfast at Tiffany's, Drive, The Matrix, Kill Bill, Alien, La La Land, Spirited Away, The Shining
    (gelombang 3). Outfit + tudung/topeng (`hood`) + jubah (`back`) + aksesori kepala/wajah/tangan/punggung + 1 latar (Bus Hoover)
  - Avatar pixel: warna per kostum (`<slug>:<angka>` → `ITEM_COLORS`), jubah di belakang badan, lengan pose ikut warna kostum.
    Tes `pixel-avatar` ngecek tiap slug kostum di migration punya wujud. `pnpm avatar:preview` → `film.png`
  - **DB (wilayah A, migration `20261216000001_film_costumes`)**: kolom item `price_coins`/`collection`/`film`/`tmdb_id`,
    `coin_wallets` + `coin_ledger` (RLS baca punya sendiri, client nggak bisa nulis), `buy_item_with_coins` (service role, satu
    transaksi, kunci wallet), `equip_item` + trial, `release_trial_items` / `release_expired_trials` (di `cleanup_expired`), paket
    koin di `products` (item XOR coins, seed nonaktif), `billing_grant`/`billing_revoke` ngerti paket koin (sekali per order).
    16 tes DB (`coins.test.ts`)
  - **API (wilayah A)**: `POST /api/me/items/buy` (rate limit `coinBuy`), `wardrobeFor` + koin + trial + `wearable`, status billing
    + saldo, checkout paket koin
  - **UI**: tab Film paling depan, "tiket" trial 14 sel + saldo + Top up, grup per film (judul + tahun), nama pendek di tile + harga
    koin di bawah nama, kartu item "Dari {film}" + Letterboxd, buka pakai koin (konfirmasi) → langsung dipakai, kurang koin → sheet
    Top up (paket yang cukup disorot), balik dari checkout paket = saldo server naik. Axe 0, tanpa overflow 390 / 1440, en / id
  - 21 tes unit (`film-costumes`) + update `wardrobe`, `pixel-avatar`, `items` (DB)
  - **Audit keamanan + laporan Polar A (5 Des sore).** Audit subagent `security`: nggak ada temuan tinggi. Yang dibenerin:
    - **Refund paket koin** (sedang): dulu beli paket → belanjain → refund = kostumnya tetap. Sekarang saldo dipotong sebanyak baris
      `topup` di buku besar. Kalau jadi minus, item yang dibeli pakai koin setelah top-up itu dicabut + dilepas (paling baru dulu,
      harga dibalikin) sampai saldo nggak minus. Item yang dicabut bisa dibeli lagi (ref `<user>:<item>:<n>`).
    - **Isi paket berubah** (rendah): refund pakai jumlah yang dulu masuk; isi paket dikunci begitu disambung ke Polar
      (`products_coins_locked`), jadi ganti isi = SKU baru.
    - **Kode diskon** (dugaan): `allow_discount_codes: false` di checkout.
    - **Ekspor data** (rendah): `GET /api/me/export` bawa `coins { balance, ledger }`, dan `docs/privacy.md` nyebut data koin.
    - Dari laporan A:
      - Paket `coins-120` diganti `coins-300` (300 koin, $4,99; 650 / 1.400 tetap).
      - Checkout cuma 18+ yang dikonfirmasi server. **Diganti versi A** pas penyelarasan (lihat bawah), sheet Top up tetap.
      - Bagian koin di `docs/launch.md` cuma nyisain yang khusus paket koin, lainnya dirujuk ke `docs/polar.md`.
    - Tes baru: 4 DB (kunci isi paket, refund nyabut item paling baru, refund nggak kepancing ubah isi paket, beli lagi) + 6 unit
      (checkout 18+ sebelum Polar, diskon mati, harga seed, ekspor, sheet 18+).
    - Sisa (Open items): trial bisa diulang pakai hapus akun, kostum trial habis masih tampil publik ≤ 24 jam sampai cron jalan,
      retensi buku besar pas akun dihapus, cek nominal order di webhook.
  - **Penyelarasan A ↔ B (5 Des malam)**, dari laporan sesi A. `origin/a/hari-15-21` (PR #5: panduan Polar + cek 18+ `90e04eb`)
    di-merge ke `b/kostum-film`; bentrok cuma `docs/PROGRESS.md`.
    - **Cek 18+ dobel dihapus:** checkout tinggal versi A (`purchaseAgeError`, lib/billing/age.ts): `age_required` (tahun lahir belum
      diisi) / `adults_only` (di bawah 18). Blok `is_adult` punya B dibuang; `allow_discount_codes: false` tetap.
    - **Sheet Top up ikut dua kode itu** (`payBlock` dari `purchaseAgeError` yang sama): belum isi tahun lahir = ajakan konfirmasi di
      Pengaturan + tombol ke `/settings#age`, **tanpa nyebut 18** (aturan kalimat umur netral); udah dikonfirmasi di bawah 18 = kalimat 18+.
    - **Kunci per order** (temuan A): `pg_advisory_xact_lock(hashtextextended('polar:' || p_order, 0))` di awal `billing_grant`,
      `billing_revoke`, `billing_partial_refund`. Tes DB dua koneksi: refund megang kunci → grant nunggu → `refunded_before_paid`
      (tanpa kunci tesnya gagal, udah dicek).
    - **Refund sebagian paket koin** (temuan A, `lib/billing/events.ts` dulu ngabaiin): `order.refunded` + `partially_refunded` →
      `billing_partial_refund(event, order, refunded_amount, net_amount)` (dua-duanya tanpa pajak, sen; dicek ke model `Order` SDK
      Polar). Koin ditarik ceil(koin top-up × refund / net), kumulatif per order (ref `polar:<order>:<jumlah>`), event dobel / telat
      nggak narik dua kali, refund penuh setelahnya cuma narik sisanya. Saldo minus → `coin_settle_negative` (aturan cabut yang sama).
      Item premium: tetap dipunya (A6). Order belum di-grant → error, Polar kirim ulang. Refund ≥ net = dianggap penuh.
    - **Cron tahan gagal** (temuan A): `release_expired_trials()` di sub-transaksi (`begin … exception`) di dalam `cleanup_expired`;
      gagal = `trialItemsReleased: null` + baris `ops_events`, hapus retensi chat/laporan tetap jalan.
    - Tes baru: 5 DB (refund sebagian kumulatif, refund sebagian nyabut kostum, sebelum paid + item tetap, kunci order, cron) + 9 unit
      (event `partially_refunded`, sheet 3 keadaan en/id, checkout cuma satu cek umur, kunci + grant di migration, cron).
- [x] **B tiruan (haigie) · Review PR A #1–#5 + perbaikan** (`b/review-a-fix` → PR #10, base `a/hari-15-21`, 5 Des). Tiga review
  paralel (audit keamanan, PR #5 Lobi + umur, alur launch di Vercel/Supabase asli). Nggak ada yang ngeblok launch. Tabel lengkap:
  docs/security.md › Review B tiruan (#23–#38). Yang dibenerin:
  - **Import / TMDB:** pengayaan cuma buat film yang beneran disimpan, judul `adult` dilewati, tahun di luar 1870..2100 = `null`;
    `enrichMissing` simpan per 50 baris, concurrency 8, tenggat (sisa = `skipped`); "Setuju" nunggu pengayaan maks 15 detik lalu hitung
    dari yang ada (dulu bisa 504 di Vercel). `saveWatches` cek ID per 300; ekspor tanpa indent (batas respons 4,5 MB).
  - **Profil publik API:** query apa pun / beda huruf besar-kecil = 404 (cache CDN nggak bisa dibobol `?r=acak`).
  - **Lobi:** blokir → buka blokir balikin tolakan chat (`status_before_block`); pesan dicek panjang lagi setelah filter (NFKC);
    minta chat dua arah barengan dikunci per pasangan; hitung online lewat `lobby_room_online()` (dulu kepotong 1000 baris).
    Migration `20261215000003_lobby_review_fix.sql`.
  - **PFP:** batas 4 MiB (body Vercel 4,5 MB). RSS non-200 dicatat (`import.rss.status`).
  - **docs/launch.md:** `localhost` dihapus dari Redirect URLs, kapasitas login (Auth Rate Limits), cek RSS dari Vercel, cek broadcast
    Realtime sebelum Lobi, SQL reset tahun lahir (dicoba di transaksi yang di-rollback).
  - **Simulasi migration produksi:** DB cuma `init` + data mirip produksi, lalu semua migration jalan bersih, satu transaksi per file.
  - Tes baru: enrich (skipped, adult, batch, tenggat, tahun), `compute.server`, `chat.server`, struktur route, 4 tes DB Lobi (mutasi dicek).
- [x] **B tiruan (haigie) · Perbaikan launch sisi B** (`b/kostum-film`, 5 Des, dari review alur launch):
  - **Baris akun** (`AccountLine`): "Masuk sebagai <email>" + "Bukan kamu?" (form POST `/auth/signout` bawa `next`) di `/start` dan
    halaman undangan (yang udah login). Pagar login CSRF.
  - **Link email tahan pemindai:** GET `/auth/confirm?token_hash=…` nggak langsung masukin, tapi 303 ke `/<locale>/login/continue`
    (noindex, referrer `same-origin`, satu tombol) yang POST balik. Outlook Safe Links / gateway kantor nggak makan token lagi.
    Balikan Google (`code`) tetap langsung.
  - **Cek origin buat form** (`isSameOriginForm`, lib/security/origin.ts): POST `/auth/confirm` + `/auth/signout` cuma dari situs sendiri.
    Ketemu pas dites di Chromium: halaman undangan (header `no-referrer`) bikin form POST ngirim `Origin: null`, jadi cek biasa nolak
    "Bukan kamu?". `null` sekarang lolos cuma kalau `Sec-Fetch-Site: same-origin`. Dicek: browser asli (303) + curl 5 kombinasi header.
  - **Browser dalam aplikasi** (Instagram, TikTok, Facebook, LINE, WebView Android/iOS): tombol Google diganti petunjuk buka di Chrome /
    Safari + tombol salin link (Google nolak OAuth di sana). Deteksi `isInAppBrowser(ua)` client-only (server = tombol biasa).
  - **Foto profil dikecilin di browser:** > 1,5 MB → maks sisi 1024 px, JPEG 0,9, latar arang (`shrink.ts`), "Lagi nyiapin fotonya…".
    Dicek: foto 10,5 MB 4000 × 3000 → draf 1024 × 768 dalam ±0,3 detik. Teks bantuan nggak nyebut MB lagi.
  - `docs/tes-manual.md` (baru): daftar tes HP 2 akun (email + Google, ZIP, undangan, reveal, hasil, Ruang Ganti, Lobi) + format lapor bug.
  - Tes: `launch-review-b` (13) + `origin` (1) + `contact-developers` (baris akun).
- [x] **B tiruan (haigie) · Kontak developer** (`b/kostum-film`, 5 Des, permintaan owner): tombol logo GitHub + TikTok satu warna di kiri
  Sign in (landing + `PublicHeader`: undangan, About, Privasi, profil publik) → panel Developer 1 / Developer 2, tiap orang GitHub + TikTok
  (`components/nav/developers.ts`). TikTok = link https ke profil (universal link / app link → langsung buka aplikasi TikTok kalau ada).
  Font UI biasa (Geist), pola disclosure, axe 0. 4 tes (`contact-developers`)
- [x] **A · Sab 5 Des — Film Saya + "Juga nonton"** (branch `a/film-saya`, permintaan owner; halaman B ditandai di PR):
  - **Film Saya** `/[locale]/films` (privat, cuma pemilik; dibaca pakai sesi user + RLS `watches`): grid poster ala diary
    (4/6/8 kolom, 72 per halaman), rating bintang + like + nonton ulang, urut terakhir ditonton / rating / tahun rilis / judul,
    ringkasan (jumlah, rata-rata rating, like). Link nav "Film Saya" + strip 8 tontonan terakhir di Beranda.
  - **Detail film** `/[locale]/films/<tmdbId>`: poster + latar poster buram, judul (Letterboxd kalau pernah di-log) + tahun, judul asli,
    sutradara, genre, sinopsis sesuai bahasa (TMDB, fallback en-US, cache `film_texts`), durasi/negara/bahasa (`Intl.DisplayNames`),
    rating TMDB, diary sendiri (bintang, like, tanggal, nonton ulang), link Letterboxd + TMDB, tombol Ajak Blend.
  - **Juga nonton** (detail film) + **"Nonton film yang sama"** (Beranda, urut film sama terbanyak, 3 contoh poster): migration
    `20261217000000_film_social.sql`, fungsi `film_also_watched` + `film_taste_neighbors` (security definer, cuma service role).
    Syarat orang yang muncul = syarat top 4 profil publik: Rak Film "Semua orang" + 18+ + terverifikasi. Blokir dua arah disaring,
    penonton wajib 18+ **dan terverifikasi** (belum verifikasi = ajakan verifikasi; < 18 = bagiannya disembunyiin), "Juga nonton"
    cuma buat film yang penonton sendiri udah tonton (nggak bisa nyapu katalog), rate limit `filmSocial` 120/10 menit per akun,
    Beranda cuma bandingin 1.000 film penonton. Yang keluar cuma username, warna, loadout,
    jumlah film sama; **rating/like/tanggal orang lain nggak pernah keluar**. Dari sini ke profil publik (Ajak Blend).
    Fitur sampingan: fungsi gagal (mis. migration belum jalan) = kosong + `logError`, Beranda tetap jalan.
  - Pengaturan: teks bantuan di bawah pilihan Rak Film ("Semua orang" = ikut muncul di Juga nonton, tanpa rating). `docs/privacy.md` diupdate.
  - Tes: `lib/films/diary.test.ts` (8) + `tests/db/films.test.ts` (privasi, blokir dua arah, umur, verifikasi, film harus udah
    ditonton, kolom tanpa rating, limit 50/24 dengan 55 orang, client ditolak). Fixture
    `/styleguide/views/{home,home-verify,home-shelf-public,films,films-rating,films-empty,film,film-unwatched,film-verify,film-teen}`.
  - Audit keamanan (subagent `security`, 5 Des): 0 tinggi. Dibenerin: penonton wajib terverifikasi + wajib udah nonton filmnya +
    rate limit (dulu akun bodong 18+ bisa nyapu katalog), query Beranda dibatasi, tes limit/persiapan bermakna. Sisa buat owner:
    arti "Semua orang" ikut melebar ke Juga nonton (produksi 5 Des: 2 dari 6 profil publik, cuma 1 yang lolos syarat tampil),
    blokir belum ada UI selama Lobi mati (cara keluar: Rak Film jadi privat).
  - **Live Sab 5 Des** (owner OK): backup `pre-film-saya-2026-12-05.dump` (di luar repo) → dry-run (cuma `20261217000000`) →
    migration produksi (dicek: fungsi cuma bisa dipanggil service role) → merge PR #13 (`main` = `cf09787`) → deploy Vercel prod →
    `pnpm smoke` 23/23. "Juga nonton" + "Nonton film yang sama" masih kosong sampai ada user lain yang terverifikasi + Rak Film "Semua orang".
- [x] **A · Min 6 Des — SEO dasar** (branch `a/seo`, permintaan owner: "biar muncul di Google"; halaman B ditandai di PR). Domain nggak
  wajib: `*.vercel.app` produksi boleh diindex (nggak ada `noindex`). `app/robots.ts` (blokir `/api/` + `/auth/`, kartu share
  `/api/share/` tetap boleh; halaman privat sengaja nggak diblokir biar `noindex`-nya kebaca), `app/sitemap.ts` (cuma `INDEXABLE_PATHS`
  di `lib/seo/site.ts`: `/`, `/about`, `/privacy` × en/id + hreflang). Halaman depan: judul `meta.homeTitle` ("Letterboxd blend"),
  canonical + hreflang (`pageAlternates`, juga di About/Privasi), JSON-LD `WebSite` (nama situs "MovieBlend"). Tag verifikasi dari env
  `GOOGLE_SITE_VERIFICATION` / `BING_SITE_VERIFICATION` (bukan rahasia, kosong = nggak ada tag). Profil, kartu blend, undangan tetap
  `noindex`. Tes `tests/unit/seo.test.ts` (6, termasuk: tiap halaman wajib `noindex` atau terdaftar di sitemap).
  **Owner, setelah deploy:** Google Search Console → "URL prefix" `https://movieblend.vercel.app` → metode HTML tag → isi `content`
  ke env Vercel Production `GOOGLE_SITE_VERIFICATION` → deploy ulang → Verify → Sitemaps: `sitemap.xml` → URL Inspection
  `/en` + `/id` → Request indexing. Opsional Bing Webmaster Tools (bisa import dari Search Console).
  Owner milih metode **File HTML** (6 Des): `public/google5da31039ec7ec21c.html`. Jangan dihapus (Google ngecek ulang berkala).
  Hasil pertama nongol 6 Des dengan ikon globe + nama "Vercel": favicon 64 px ditolak Google (wajib kelipatan 48) → `app/icon.png`
  jadi 96 px lewat `pnpm brand:assets` (dijaga tes). Nama situs ikut JSON-LD `WebSite` setelah Google proses ulang (bisa berhari-hari).
- [x] **A · Min 6 Des — admin item** (branch `a/admin-unlock`, permintaan owner): akun di tabel `admins` boleh makai semua item aktif
  (selera, kostum film di luar trial, premium, item baru nanti) tanpa syarat, tanpa nulis inventori/entitlement/koin. Migration
  `20261218000000_admins.sql` (`admins`, `is_admin`, `equip_item` + `buy_item_with_coins` + `release_trial_items` +
  `release_expired_trials` versi admin, `release_unowned_items` + trigger hapus buat yang dicabut), Ruang Ganti (`isItemAdmin`: semua `owned`, trial
  disembunyiin), aset premium. Tes `tests/db/admins.test.ts` (10). Audit 6 Des: 0 tinggi, 2 sedang + 4 rendah dibenerin. Cara ngisi/cabut + alasan di `docs/security.md` › Admin item;
  email admin sengaja nggak ditulis di repo. Akun dev owner dicek di produksi 6 Des (cuma baca): terverifikasi, 18+, 2/71 item.
  **Live 6 Des** (izin owner "Lanjut produksi"): backup `pre-admins-2026-12-06.dump` (796 entri, di luar repo) → dry-run cuma migration ini →
  `db push` → dicek: `is_admin` / `release_unowned_items` / `admins_after_delete` nggak bisa dipanggil anon/authenticated, `admins` RLS nyala +
  0 policy + tanpa hak tabel buat client, trigger ada. PR #18 merge `6769a32` → deploy Vercel. Akun dev owner dimasukin ke `admins`
  (1 baris, note `owner`); inventori asli tetap 2 baris (nggak ada yang ditulis). Smoke 23/23.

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
- Verifikasi `MB-XXXX` baru fungsi murni; endpoint + tabel kode nyusul (wajib sebelum launch, lihat Open items).
- (A2) `k`, `c` sementara dari profil sintetis. Persona & alasan = key i18n + parameter; copy-nya sementara (tugas bareng).
- (A3) Rak dihitung sekali per blend (cache 24 jam); sinopsis diisi saat dibaca sesuai bahasa yang minta. Region kosong → dari locale → `US`.
- (A4) Hasil blend disimpan tanpa label tier. Undangan: maks 20 pending per orang. Kalau rak gagal (TMDB down), blend tetap jadi dan rak dihitung ulang saat dibuka.
- (A4) Versi publik kartu share bisa dinyalain **salah satu** anggota (`POST /api/blends/[id]/share`). Perlu diputusin: wajib dua-duanya setuju?
- (A5) Item starter gratis buat semua (nggak perlu masuk inventori). `default-outfit` = slug outfit default (slug unik lintas jenis).
- (A6) Pembayaran: **Polar**. Harga & produk selalu dari tabel `products` + Polar; client cuma kirim `productId`. Status bayar dibaca dari `entitlements`, bukan URL.
- (A6) Cache judul `film_matches` cuma nyimpen hasil pasti (film/TV), insert-only; "perlu dicek" selalu dicari ulang.
- (Hari 12) Rate limit pakai Postgres (tanpa vendor baru), **fail-open** kalau limiter gangguan (dicatat). CSP tanpa nonce biar halaman B bisa statis.
- (Hari 12) Login = Google + email magic link. Turnstile di login dipasang lewat captcha Supabase Auth (publishable key publik, jadi endpoint OTP bisa dipanggil langsung).
- (Hari 12) Username Letterboxd cuma bisa diisi lewat bukti list `MB-XXXX` di RSS; bukti terbaru menang kalau username pindah tangan.
- (Hari 13) Kartu share publik **butuh persetujuan dua anggota** (owner: keputusan A, 3 Des). Sembunyiin nama/rating cukup diminta salah satu.
- (Hari 13) Staging = stack Supabase lokal (Docker) + `next start`, karena token Supabase buat bikin proyek staging belum valid. Proyek staging asli nyusul.
- (Hari 14) Kartu share didesain ulang oleh A atas permintaan owner (folder B, B review). Font display sementara **Unbounded** (OFL); font Spotify
  nggak boleh (eksklusif). Font kiriman owner dipakai kalau lisensinya boleh web + embed di gambar, cukup ganti `DISPLAY` di `lib/share/render/fonts.ts`.
- (Hari 14, owner 4 Des) **Launch $0 dulu**: alamat `movieblend.vercel.app` (tanpa domain), email login lewat Gmail SMTP akun khusus
  (Resend butuh domain sendiri), Google OAuth tanpa logo. Domain `.com` + Resend nyusul; langkah pindahnya di `docs/launch.md` › Mode $0.
- (A7) Umur cuma tahun lahir, sekali, ditulis server. Dewasa dihitung konservatif (ulang tahun dianggap belum lewat). Di bawah 13: Lobi
  tertutup, tahun lahir nggak disimpan, Blend tetap jalan. Sampai dijawab = diperlakukan di bawah 18.
- (A7) Masuk Lobi butuh umur dikonfirmasi (13+) **dan username Letterboxd terverifikasi** (persona/top 4/perkiraan cocok butuh data, plus
  ngerem akun bodong). Satu user = satu sesi; instance maks 30, diisi yang paling rame dulu, pasangan yang saling blokir nggak satu instance.
- (A7) `showInLobby` = boleh nggak kartu lu dibuka orang asing yang satu instance. Avatar tetap kelihatan di ruangan. Kartu juga kebuka
  kalau pihak sana yang mulai (dia follow lu / dia minta chat ke lu) atau obrolan udah aktif. Follow sepihak dari lu **nggak** buka
  kartu (audit 4 Des: kalau buka, follow jadi jalan pintas nembus `showInLobby: false`). Anak 13–17 dipaksa `false` → kartunya nggak bisa
  dibuka orang asing.
- (A7, audit 4 Des) Follow & minta chat wajib kartu target kebuka buat lu dulu; peminta wajib terverifikasi. Target di bawah 18 dibalikin
  `not_found` (bukan `adults_only`), biar orang dewasa nggak bisa nebak avatar mana yang anak. Auto-mute cuma ngitung pelapor yang pernah
  kontak (satu instance / obrolan / lapor pesan).
- (A7) Di bawah 18: emote, Ajak Blend (ke orang yang kartunya kebuka), blokir, lapor. Follow & chat cuma 18+ ke 18+.
- (A7) Chat: privacy.chat penerima (`nobody` / `mutuals` = saling follow / `requests` = semua 18+). Dua-duanya minta = langsung diterima.
  Ditolak = yang minta nggak bisa minta lagi 30 hari (yang nolak bisa minta balik). Penolakan nggak dinotifikasi. Turnstile di minta chat,
  bukan tiap pesan.
- (A7) Blokir = follow dua arah putus + obrolan disembunyiin dua-duanya + nggak bisa follow/minta chat/chat/satu instance; yang diblokir
  nggak dikasih tahu. Buka blokir = obrolan mulai dari nol.
- (A7) Isi chat disaring & disamarkan di server sebelum disimpan (bukan cuma di tampilan). Link/email disamarkan biar nggak ada phishing.
- (A7) Posisi avatar lewat broadcast client (murah); emote & notifikasi lewat server (biar mute/limit berlaku). Payload client nggak
  dipercaya: avatar cuma dari roster server, teks dari payload client nggak pernah dirender (docs/security.md).
- (A7) Papan top blend mingguan & trailer sinkron = v1.1 (di luar A7 v1). Ruang `duo` belum dibikin.
- (B) Dua arah visual = dua set nilai token, komponen sama. **2 Des: pakai A Premiere**; Box Office disimpan dulu (blok token tetap ada, cuma buat pembanding di `/styleguide`). Halaman baru cukup dicek di Premiere.
- (B) `prefers-reduced-motion` / Save-Data → karakter **pose diam** (`still = true`, render loop di-pause), bukan video (docs/moments.md menang atas prompt B2).
- (B, arsip 3D) GLB pakai meshopt, bukan Draco: decoder ikut bundle, nggak ambil dari CDN.
- (B, arsip 3D) Kotak ukuran karakter wajib dari skinning (`SkinnedMesh.computeBoundingBox`): GLB meshopt nyimpen skala quantize di inverse bind matrix, jadi kotak geometri mentah salah.
- (B, arsip 3D) `react-hooks/immutability` dimatiin cuma di `three/Character.tsx` (mutasi scene graph three.js di effect = pola R3F).
- (B, arsip 3D) Model uji `public/models/dev/` di-gitignore: asalnya belum jelas dan repo public.
- (B) **2 Des: karakter 2D pakai Rive**, buat semua tempat (profil, Ruang Ganti, reveal, kartu share, Lobi isometrik 2D). Alasan: lebih ringan di HP, ganti rambut/outfit/warna lewat data binding, momen berdua di satu timeline (artboard `Duo`) jadi otomatis sinkron. Kode 3D disimpan (diarsip), belum dihapus. CLAUDE.md, docs/moments.md, docs/PLAN.md ikut diubah → perlu disetujui Orang A.
- (B) Runtime `@rive-app/react-canvas` (canvas, paling kecil); aset di-embed ke .riv, `enableRiveAssetCDN: false`, WASM dari server sendiri.
- (B tiruan) **Siap nge-blend = punya film** (dari RSS terverifikasi atau ZIP). Verifikasi username opsional kalau udah import ZIP.
  `/blend/new` dikunci selama film = 0, biar yang diundang nggak kena `inviter_needs_letterboxd`.
- (B tiruan) Settings lewat server action di folder B (`app/[locale]/_lib/profile-actions.ts`), bukan route API baru. Schema zod sama dengan
  constraint DB. Privasi selalu dikirim objek penuh dan dikunci di UI selama `is_adult = false` (trigger DB nimpa nilainya).
- (B tiruan) **Reveal pakai avatar pixel + koreografi per sel** sampai `character.riv` ada. Begitu artboard `Duo` jadi, panggung
  `DuoStage` bisa diganti Rive (nilai `moment` dari `momentFor()` = enum di .riv); 20 caption & urutan 12 detik tetap.
- (B tiruan) Reveal nggak nunggu rak (cuma butuh skor dari `accept`). Pengundang juga dapet reveal sekali pas pertama buka hasil.
- (B4) Rak diambil **client** dari `GET /api/blends/<id>` (bukan server component), karena rak bisa belum jadi pas halaman dibuka
  dan halaman hasil nggak boleh nunggu TMDB. Polling 8 / 15 / 30 detik lalu berhenti, biar nggak ada loop tanpa batas.
- (B4) Preview kartu diambil sebagai blob scale 1 → tombol Bagikan langsung `navigator.share` di dalam gesture (kalau nunggu fetch
  2× dulu, browser nolak share). Unduh tetap 2×.
- (B4) `/b/[id]` privat = 404 yang sama persis dengan blend yang nggak ada (nggak bocorin ada/nggak). Anggota di-redirect ke
  halaman hasil. Rate limit pakai bucket `inviteView` yang udah ada.
- (B4) Poster TMDB pakai `next/image` `unoptimized` (TMDB udah ngirim ukuran pas; hemat kuota optimasi Vercel).
- (B4) Cerita ala Wrapped cuma pakai data yang udah ada di halaman (nggak ada fetch baru). Kalau rak belum jadi, slide badge &
  Tonton Bareng dilewati.
- (B tiruan) Hero landing = adegan original. Konsep dari referensi owner (dua orang nonton dari belakang), tapi tanpa kursi taman, tirai jendela,
  atau tokoh dari adegan aslinya (aturan "jangan niru").
- (B5) "Blend with me" di profil = `/blend/new?with=<username>`: undangan MovieBlend itu link yang dikirim sendiri (nggak ada undangan
  langsung ke akun), jadi tombolnya cuma bawa nama buat judul. Pengunjung belum login → login dulu, `next` balik ke situ.
- (B5) Item kekunci bisa dicoba di panggung (preview lokal). Yang nentuin boleh dipasang tetap server (`equip_item`).
- (B5) Dekorasi = bingkai PFP aja (Ruang Ganti + profil publik; nav masih PFP polos). Aura udah kepasang di avatar pixel; dekorasi nggak ikut ke avatar badan.
- (B5) Profil publik cuma nampilin bingkai **non-premium**: aset premium ada di bucket privat (`GET /api/items/<slug>/asset` butuh sesi
  pemiliknya), jadi pengunjung nggak bisa lihat. Perlu diputusin A: bingkai premium dibikin publik (aset diam) atau tetap privat.
- (B5) Profil publik `noindex, follow` (pengguna bisa < 18; dibagikan lewat link aja). Top 4 ikut aturan A5 (dewasa + Rak Film publik).
- (B5) Halaman yang wajib login harus dinamis: `cookies()` dibaca sebelum `try`, error internal Next dilempar balik (`unstable_rethrow`).
- (B6) Data Ruang Ganti dibaca server component (`app/[locale]/_lib/wardrobe.server.ts` → `wardrobeFor` milik A), produk dari tabel
  `products` pakai sesi user (RLS boleh baca yang aktif) dan cuma kalau billing nyala.
- (QA) `/styleguide` mati di build produksi (`STYLEGUIDE=1` / `0` buat maksa, dibaca pas build karena lab statis). Vercel preview + dev tetap nyala buat review.
- (QA) Zona waktu: Profile dulu, lalu cookie `mb_tz` (zona browser, fungsional, 1 tahun), lalu UTC. Server component yang format tanggal
  wajib dikasih `timeZone` eksplisit (`viewerTimeZone()`), karena `getFormatter` server = zona server.
- (QA) Mode `partner` di halaman hasil = pilihan dua anggota partner (`verifiedRelationship`), bukan cuma kolom `relationship` hasil sepakat.
- (QA) Harga premium: satuan terkecil dari tabel ISO 4217 (`priceAmount`), bukan `Intl` (CLDR nampilin IDR tanpa desimal, padahal
  prosesor nyimpen sen).
- (Film Saya, 5 Des) "Juga nonton" = lihat orang lain tanpa blend. Biar nggak ngelanggar "data satu pihak nggak tampil sebelum blend",
  cuma orang yang sendiri milih Rak Film "Semua orang" (opt-in, default privat) + 18+ + terverifikasi, dan cuma fakta "nonton film X"
  (tanpa rating). Penonton < 18 nggak dapat saran orang asing. Syarat dicek di database, bukan cuma di UI.
- (QA) Pilihan satu-dari-banyak = radio asli (`ChipRadio`), bukan tombol `aria-pressed`. Isi yang diganti setelah aksi = fokus pindah
  (`useFocusTarget`), menu akun = disclosure, bukan `role=menu`.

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

- (Kostum film, owner 4 Des) Ruang Ganti dapet **kostum & aksesori dari film**, nama "Karakter – Film" (mis. Tyler Durden – Fight Club).
  Wajib ada Fight Club, Little Miss Sunshine, film superhero, sisanya film cinephile. Gaya **persis kayak di film** (emblem/kostum
  dikenali, mis. perisai S, logo kelelawar, tiara): owner sengaja ngelonggarin aturan CLAUDE.md "item kosmetik original" khusus
  koleksi film. **Risiko merek/hak cipta (DC, Marvel, studio) dicatat**: cek hukum + izin Merchant of Record sebelum `BILLING_ENABLED=true`.
- (Kostum film, owner 4 Des) **Trial 14 hari per akun sejak daftar** (`profiles.created_at`): semua kostum film bisa dipakai gratis.
  Setelah itu kostum yang belum dibeli dilepas otomatis; beli satu per satu pakai **koin** yang di-top-up (paket koin lewat Polar).
- (Kostum film, B tiruan 5 Des) Kostum film **`premium = false`**, kepemilikan = `inventory` dari `buy_item_with_coins`, bukan entitlement
  Polar per item. Uang cuma masuk lewat webhook (paket koin); belanja koin cuma lewat RPC server. Refund paket koin = saldo dikurangi
  (boleh minus), kostum yang udah dibeli nggak dicabut.
- (Kostum film, B tiruan 5 Des) Aksesori tangan cuma digambar di tangan kulit, jadi kostum bersarung tangan nyembunyiin palu/kapak/sabun.
  Dibiarin (konsisten dengan item lama), dicatat di docs/characters.md.
- (Kontak developer, owner 5 Des) Link TikTok pakai `https://www.tiktok.com/@…`, bukan `tiktok://` / `intent://`: nama paket TikTok beda
  per region (Indonesia sering `trill`), universal link / app link yang paling aman. Font panel = font UI biasa (owner nolak serif).

## Open items

- [x] **Email login:** SMTP Gmail akun khusus + template `token_hash` (Magic Link `type=email`, Confirm signup `type=signup`) dipasang owner 4 Des.
  Resend nyusul pas ada domain `.com`.
- [x] **Tes login email beneran** (owner, 4 Des): email nyampe, bisa masuk. Login Google dites setelah env H-2.
- [x] **Ganti App Password Gmail** (owner, Sen 14 Des): App Password baru "Supabase MovieBlend 2" dibikin + ditempel owner di Supabase
  SMTP → tes login email nyampe → yang lama ("Supabase MovieBlend", 4 Des, sempat kelihatan di log) dicabut. Nilainya nggak pernah
  lewat chat/log. Kalau suatu saat ganti lagi: urutan sama (`docs/launch.md` › Mode $0), yang lama dicabut paling akhir.
- [x] **Consent screen Google** (4 Des): User support email + Developer contact = `movieblendproject@gmail.com` (akun proyek, juga pengirim SMTP).
  Akun itu ikut jadi Owner proyek Google Cloud `movieblend-516620`.
- [ ] Link kebijakan privasi di consent screen (sementara permalink GitHub `docs/privacy.md`) diganti ke halaman Privasi B, lalu hapus
  `github.com` dari authorized domains. Opsional: nomor HP pemulihan di akun proyek.
- [ ] **Sambungin Vercel ke GitHub** biar push ke `main` otomatis deploy: Vercel → Account Settings → Login Connections → GitHub,
  lalu project `movieblend` → Settings → Git → connect repo ini (production branch `main`).
- [ ] **Akses buat Orang B:** undang ke tim Vercel `movieblend-project` dan org Supabase (sekalian bikin email B bisa nerima magic link).
- [ ] **Cabut token** Supabase (Account → Access Tokens) dan Vercel (Account → Tokens) yang dipakai buat setup 2 Des, karena sempat ketempel di chat.
  Password database dibikin acak dan nggak disimpan di mana pun; reset di Supabase → Database Settings kalau butuh.
- [ ] Tes list `MB-XXXX` beneran (bikin list dengan kode itu di Letterboxd, cek kebaca di RSS). Parser list udah dicek ke 2 list asli.
- [x] Turnstile + rate limit di login dan `/api/import/rss` (hari 12).
- [x] Verifikasi username `MB-XXXX` (hari 12–13).
- [x] **Migration A2–A6 + hari 12–13 + A7 + kostum film ke Supabase produksi** (5 Des, 15 file, `docs/launch.md` › H-2).
  `films:enrich` belum perlu (produksi belum punya tontonan).
- [ ] **Staging Supabase asli**: token Supabase (PAT) lewat form aman, bikin proyek `movieblend-staging`, jalanin `pnpm attack` + `pnpm flow` ke sana.
- [x] Dari owner, H-3 mode $0 (4 Des): Gmail SMTP, Cloudflare Turnstile, Google OAuth client + provider Supabase.
- [ ] **Dari owner (sisa)**: secret GitHub `OPS_URL`/`OPS_SECRET` (pas produksi), font display + bukti lisensi (web + embed).
- [ ] **Kalibrasi asli**: kumpulin 20 pasangan teman (username/ZIP + nilai cocok 1–10) → `pnpm engine:calibrate pairs.csv` → update `lib/engine/config.ts`.
  Cek juga kasus "rating dibalik" (sekarang 62, mungkin kegedean).
- [ ] **Kostum film, sisa audit 5 Des (keputusan A / owner):**
  - (a) Trial 14 hari bisa diulang pakai hapus akun lalu daftar lagi. Usul: hash email (HMAC) "trial udah dipakai".
    Owner 5 Des: trial 14 hari sejak daftar tetap buat semua akun, termasuk yang daftar sebelum fitur ini (nggak ada reset).
  - (b) Kostum trial yang udah habis masih tampil di profil publik / Lobi / kartu sampai cron harian jalan (≤ 24 jam; wajib
    `CRON_SECRET` di produksi). Usul: `effective_loadout()` dipakai semua loader publik.
  - ~~(c) Buku besar koin ikut kehapus pas akun dihapus.~~ **Diputusin owner 5 Des (ikut usul B):** riwayat koin disimpan selama
    akun ada (buat refund + sengketa, kebaca di ekspor data), ikut kehapus total pas akun dihapus, tanpa salinan anonim. Catatan uang
    (invoice, pajak, chargeback) udah disimpan Polar sebagai Merchant of Record. Ini juga yang sekarang jalan (cascade), nggak ada kode baru.
  - (d) Webhook belum ngecek nominal + mata uang order. Kode diskon udah dimatiin. Usul: catat `ops_events` kalau di bawah `price_cents`.
- [ ] **Owner 5 Des: kostum superhero tetap kayak sekarang** (nggak diubah). Aman buat launch karena `BILLING_ENABLED=false` (cuma trial
  gratis). Sebelum pembayaran nyala tetap wajib dicek ulang ke kebijakan HAKI Polar (syarat di `docs/polar.md`).
- [ ] **Jualan kostum superhero** (Iron Man, palu Thor, Black Panther, Miles, Justice League): desain karakter studio. Polar ngelarang
  produk yang ngelanggar HAKI, jadi sebelum `BILLING_ENABLED` putusin: jangan dijual, atau versi "terinspirasi" dengan nama generik (owner).
- [ ] **Polar** (panduan lengkap: `docs/polar.md`, dicek ke docs Polar 5 Des): yang dijual cuma **paket koin** (`coins-300/650/1400`,
  konsep koin di `b/kostum-film`). Sandbox: akun + org + 3 produk one-time → token `checkouts:write` → webhook (Raw, `order.paid` +
  `order.refunded`) ke staging → SQL `polar_product_id`. Produksi: akun payout Stripe Connect Express (rekening bank Indonesia, IDR) +
  review akun Polar. Nyala setelah: izin komersial TMDB, kostum film versi tanpa logo studio (kebijakan HAKI Polar). Top-up cuma 18+ udah dipasang (5 Des).
  Fee Starter 5% + $0,50 (+1,5% kartu non-AS): paket 120 koin $1,99 kepotong ±32% → **owner 5 Des: paket termurah jadi
  `coins-300` (300 koin, $4,99)**.
  Seed + fixture + tes `b/kostum-film` udah `coins-300` (B tiruan, 5 Des).
  Sandbox 5 Des: org `movieblend-project` + 3 produk (ID di `docs/polar.md`); token + webhook nunggu staging.
- [x] Kartu share publik: butuh persetujuan dua anggota; cache CDN turun ke 5 menit (hari 13).
- [x] Rate limit di semua route + Turnstile di bikin undangan (hari 12–13).
- [x] Konfirmasi umur (`is_adult`) dari server: `POST /api/me/age` (A7, PR #5). Halaman yang nanya tahun lahir = B (onboarding/pengaturan).
- [x] **Template email baru** ditempel ke Supabase (4 Des): Magic Link (subject "Your MovieBlend sign-in link") + Confirm signup
  ("Confirm your email to start blending"), isi persis `supabase/templates/` (dicek ulang setelah reload).
- [ ] **Owner: coba login email sekali** buat ngecek tampilan template baru (versi gelap + logo) di Gmail (HP + laptop).
- [ ] **H-2: logo email pindah ke Vercel** (`/brand/derived/logo-email.png`) setelah deploy, tempel ulang dua template (docs/launch.md).
- [ ] **Lobi beta**: migration A7 ke produksi (backup + dry-run), Realtime → matiin "Allow public access", `LOBBY_ENABLED=true` pas B7 siap
  (docs/launch.md › Lobi beta). Moderasi laporan lewat SQL Editor (docs/launch.md › Moderasi).
- [ ] **Owner/hukum: akun di bawah 13.** Sekarang Lobi tertutup & tahun lahir nggak disimpan, tapi tontonan tetap disimpan dan Blend jalan.
  Produk global → cek COPPA (AS) / GDPR-K (EU) / UU PDP: mungkin perlu nolak daftar di bawah 13 sama sekali. Keputusan owner.
- [x] Aset item: bingkai 2D `/items/frames/<slug>.webp` (+ `-still`) buat semua dekorasi katalog (B tiruan, `pnpm art:build`).
- [ ] Aset premium di bucket `premium/<slug>/frame*.webp`: nunggu item premium pertama (katalog v1 belum punya).

## Buat Orang B (baca ini dulu)

- **Baru dari A (A7, 4 Des): kontrak Lobi buat B7.** Semua di belakang `LOBBY_ENABLED` (mati: semua `/api/lobby/*` 404 `lobby_disabled`).
  File lu yang disentuh A: `messages/*.json` (14 key `error.*` baru: `age_already_set`, `too_young`, `lobby_disabled`, `age_required`,
  `lobby_closed`, `room_not_found`, `room_full`, `session_expired`, `not_in_lobby`, `muted`, `adults_only`, `chat_closed`,
  `too_many_requests`, `invalid_target`; silakan rapikan wording). `lib/types.ts` **nggak** diubah.

  **Umur (dulu, sebelum Lobi):** `GET /api/me` → `ageConfirmed`, `birthYear`, `isAdult`. Kalau `ageConfirmed: false`, tanya tahun lahir
  (sekali, jelasin nggak bisa diubah) → `POST /api/me/age { birthYear }` → `{ isAdult }`. 403 `too_young` (di bawah 13: Lobi tutup, Blend tetap),
  409 `age_already_set`.

  | Buat | Endpoint | Catatan |
  | --- | --- | --- |
  | Status Lobi | `GET /api/lobby` | `{ eligibility: ok/age_required/lobby_closed/needs_verification, isAdult, rooms: [{ id, kind, genreId, capacity, online }], session, mutedUntil, next }` |
  | Masuk / pindah ruang | `POST /api/lobby/join { roomId }` | `{ roomId, instance, topic, sysTopic, inbox, expiresAt, ttlSeconds: 120, heartbeatSeconds: 45 }`. Error: `age_required`, `lobby_closed`, `needs_verification` (403), `room_not_found`, `room_full` |
  | Tetap di ruang | `POST /api/lobby/heartbeat` tiap 45 detik | 409 `session_expired` → panggil `/join` lagi |
  | Keluar | `POST /api/lobby/leave` → 204 | + unsubscribe channel |
  | Siapa aja di instance | `GET /api/lobby/roster` | `{ members: [{ userId, avatar (loadout publik lengkap buat Character2D), signatureColor }] }`. **Gambar cuma avatar yang ada di sini**; refetch pas ada presence baru |
  | Emote | `POST /api/lobby/emote { emote: wave/high-five/popcorn/sit }` → 204 | Muncul sebagai event `emote` `{ userId, emote, at }` di `sysTopic` (termasuk ke pengirim). Semua umur |
  | Kartu | `GET /api/lobby/card/<userId>` | `{ card: MiniProfileCard (loadout.pfp boleh null), avatar, chat: { status: none/pending_out/pending_in/accepted/declined, id }, actions: { follow, chat, invite, block, report }, next }`. 404 = kartu nggak boleh dibuka (tampilin "profil privat" + emote aja). Tombol ikut `actions` |
  | Ajak Blend dari Lobi | `POST /api/lobby/invite/<userId> { relationship, locale }` + `x-turnstile-token` | `{ id, url, token, expiresAt, delivered }`. Target dapat event `blend_invite` `{ from: { userId, username }, url, relationship, expiresAt }` di inbox |
  | Follow | `POST` / `DELETE /api/lobby/follow/<userId>` | `{ follow: following/mutual/none }`. 403 `adults_only` (lu di bawah 18) / `needs_verification`, 404 = kartu nggak kebuka. Tombol cuma muncul kalau `actions.follow` |
  | Blokir | `POST /api/lobby/block/<userId>` → `{ rejoin }` · `DELETE` → 204 · `GET /api/lobby/blocks` | `rejoin: true` → langsung `/join` lagi (pindah instance) |
  | Lapor | `POST /api/lobby/report { userId, context: lobby/chat/profile, reason: spam/harassment/hate/sexual/minor_safety/impersonation/other, messageId?, note? }` + `x-turnstile-token` → 201 | Abis lapor, tawarin blokir |
  | Daftar chat | `GET /api/lobby/chat` | `{ incoming, outgoing, active }` (ChatRequest + `with: { userId, username, pfp }`, `lastMessageAt`) |
  | Minta chat | `POST /api/lobby/chat/requests { userId }` + `x-turnstile-token` | `{ id, status: pending/accepted }`. Error: `adults_only`, `needs_verification`, `chat_closed`, `muted`, `too_many_requests`, `not_found` (kartu nggak kebuka / orangnya nggak ada) |
  | Jawab | `POST /api/lobby/chat/requests/<id> { accept }` | `{ status }`. Penolakan nggak dikabarin ke peminta |
  | Pesan | `GET /api/lobby/chat/<id>/messages?before=<id>` · `POST … { body }` (≤ 500) → 201 `{ message }` | `{ id, from: me/them, body, flagged, createdAt }`. 30/menit, 1.000/hari |

  **Realtime (wajib `private: true`; setelah login `supabase.realtime.setAuth()`):**
  - `topic` (mis. `lobby:main:1`): presence (`track({ x, y, facing })`) + broadcast posisi (throttle 100 ms). Cuma yang punya sesi aktif.
  - `sysTopic` (`…:sys`): cuma terima. Event server: `emote`.
  - `inbox` (`user:<uid>`): cuma pemilik. Event: `chat_request { id, from }`, `chat_accepted { id }`, `chat_message { requestId, message }`,
    `blend_invite { … }`. Kalau ketinggalan (offline / broadcast gagal), ambil ulang lewat `GET /api/lobby/chat` + `/messages`.
  - **Payload dari client nggak dipercaya:** cuma baca `x`, `y` (angka, clamp ke peta), `facing` (n/e/s/w); abaikan field lain; jangan pernah
    render teks dari payload client; avatar cuma buat `userId` yang ada di roster.
  - Isi chat render sebagai teks biasa (tanpa `dangerouslySetInnerHTML`, tanpa auto-link). `***` = bagian yang disamarkan filter.
  - Tiap layar Lobi wajib punya jalan balik ke "Ajak Blend" (`next.inviteToBlend` di respons).

- **Baru dari A (hari 12–14), wajib dibaca sebelum B3–B6:**
  - **Kartu share udah didesain ulang A** (keputusan owner): template "Marquee" di `lib/share/templates/marquee.tsx`, spesifikasi di `docs/share.md`.
    Tolong review (folder lu). Ide yang bisa dipakai ulang buat reveal/halaman hasil: lampu pixel `lib/share/render/light.ts`, 13 sprite
    pixel per genre `lib/share/templates/sprites.ts` (`motifSprite`, `motifFor`), font display Unbounded (biar reveal → kartu nyambung).
    `basic.tsx` udah dihapus. **File bareng**: `lib/types.ts` → `Rec.genreIds?` (opsional; buat sprite + Movie Night), tolong approve.
  - **File lu yang disentuh A**: form login (tombol Google + `TurnstileField`, server action `signInWithGoogle`), `components/security/TurnstileField.tsx`
    (baru), `messages/*.json` (`error.*`, `auth.*` Google/captcha/limited, `share.posterCredit`). Silakan rapikan tampilannya, alurnya jangan diubah.
  - **Kontrak API baru / berubah** (semua lewat `route()`):

    | Buat | Endpoint | Catatan |
    | --- | --- | --- |
    | Onboarding / status akun | `GET /api/me` | `{ username, verified, verifiedAt, region, locale, timeZone, signatureColor, privacy, loadout, isAdult, films, claim, createdAt }` |
    | Verifikasi Letterboxd | `POST /api/me/letterboxd/claim` `{ username }` → `{ username, code, expiresAt }` (2 jam) · `POST /api/me/letterboxd/verify` → `{ username, verified, imported }` | Error: `invalid_username`, `no_claim`, `claim_expired` (410), `code_not_found` (409, `{ code, attemptsLeft }`), `too_many_attempts` (409). Teks UI: suruh user bikin list Letterboxd berjudul kode itu, lalu hapus setelah terverifikasi |
    | Import RSS | `POST /api/import/rss` **tanpa body** | Cuma username sendiri yang udah verified; selain itu 403 `needs_verification` |
    | Hapus akun | `DELETE /api/me` `{ confirm: "delete-my-account" }` → 204 | Sesi ikut dikeluarin. Halaman privasi + tombol hapus = B |
    | Ekspor data | `GET /api/me/export` | File JSON. Cuma dari situs sendiri (403 `bad_origin` kalau dipicu situs lain), 3/hari |
    | Setuju undangan | `POST /api/invites/<token>/accept` → `{ blendId, score, relationship }` | Skor langsung ada buat reveal B3; rak dihitung belakangan |
    | Halaman hasil | `GET /api/blends/<id>` | + `shelvesPending: true` kalau rak belum jadi (tampilkan skeleton, polling pelan). `share` = `{ public, hideRatings, hideUsernames, yours, partnerPublic }` |
    | Versi publik | `POST /api/blends/<id>/share` `{ public, hideRatings, hideUsernames }` | **Per anggota.** Publik baru berlaku kalau dua-duanya `public` (tampilkan "nunggu partner" pakai `partnerPublic`) |
    | Halaman undangan | `GET /api/invites/<token>` | + `inviter.verified` |
    | Kartu share | `GET /api/share/<id>/<format>` | Query selain `locale`/`scale` = 404. `scale=2` cuma buat anggota |

  - **Semua route bisa balik:** 429 `rate_limited` + header `Retry-After` (detik), 403 `bad_origin`, 503 `paused` (kill switch) /
    `captcha_unconfigured`, 403 `captcha_missing` / `captcha_failed`, 409 `too_many_watches`. Pesan: `t('error.<kode>')`.
    Bikin undangan butuh header `x-turnstile-token` (pakai `TurnstileField` `onToken`). `importZip` udah otomatis nunggu + coba lagi pas 429.
  - `recWhy.oneLoved`: param `name`/`other` diisi server pakai username; kalau kosong (nama disembunyikan) isi di UI pakai `recommendedTo`.
  - Profil publik: `top4` kosong kecuali pemilik dewasa (`is_adult`) + Rak Film publik. Skor di UI selalu dari `normalizeScore`.
  - Env lokal baru (lihat `.env.example`): `AUTH_GOOGLE_ENABLED`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (kosong = widget nggak muncul di dev).

- **Baru (4 Des, dari owner): arah desain v2 "Midnight Pixel"** → [docs/design-brief-v2.md](design-brief-v2.md). Owner nggak suka tampilan sekarang (terlalu polos). Dua referensi: pastoral pixel futurism (UI harian) + Spotify Wrapped (momen blend), dua-duanya di atas arang logo. Coba dulu sebagai arah ketiga di `/styleguide`.

- Semua yang di `app/[locale]/` (layout, halaman depan, login) dan `app/globals.css` itu **placeholder polos** dari A. Itu area B: bebas diganti total di B1. Yang perlu dipertahankan cuma `NextIntlClientProvider` + `setRequestLocale` di layout, dan pemanggilan server action `sendMagicLink` di form login.
- `messages/en.json` + `id.json`: A nambah key `meta.*`, `home.*`, `auth.*`. Silakan rapikan wording-nya.
- Navigasi pakai `Link`/`redirect` dari `@/i18n/navigation` (bukan `next/link`) biar prefix locale kebawa.
- Import ZIP dari UI: `import { importZip } from '@/lib/import/client'` → `await importZip(file, { onProgress: (stage, done, total) => ... })` → `{ films, matched, saved, tv, needsReview, matchRate }`. `needsReview` = daftar "perlu dicek"; `tv` = serial TV (tampilkan terpisah, mis. "8 serial TV belum dihitung"). Teks UI-nya belum ada di `messages/`.
- ~~Logo & turunan favicon/ikon~~: udah dikerjain di B1 (`pnpm brand:assets`).
- Tiap edit file kode, hook Claude Code otomatis jalanin lint + typecheck + test terkait. Kalau gagal, Claude langsung dapet error-nya.
- **API buat halaman B (hari 4–11)**, semua JSON, login via cookie sesi Supabase:

  | Buat | Endpoint | Isi |
  | --- | --- | --- |
  | Bikin undangan | `POST /api/blends` `{ relationship, locale }` | `{ id, url, token, expiresAt }` (url = `/<locale>/invite/<token>`, halaman punya B) |
  | Halaman undangan (tanpa login) | `GET /api/invites/<token>` | `{ state: pending/expired/accepted/declined, inviter: { username, loadout } }`, tanpa data film |
  | Setuju / tolak | `POST /api/invites/<token>/accept` `{ relationship }` / `.../decline` | `{ blendId }`; error `needs_letterboxd` → arahkan ke import dulu |
  | Halaman hasil (B4) | `GET /api/blends/<id>?locale=id` | `{ you: 'a'/'b', members, result: BlendResult, share }`; hapus: `DELETE` |
  | Kartu share (B4) | `GET /api/share/<id>/<story/post/x/og>?locale&scale=2` | PNG; template ganti di `lib/share/templates/` (kontrak di `docs/share.md`) |
  | Versi publik | `POST /api/blends/<id>/share` `{ public, hideRatings, hideUsernames }` | |
  | Ruang Ganti (B5) | `GET /api/me/items` · `POST /api/me/loadout` `{ slot, itemId \| null }` / `{ skinTone }` | katalog + `owned` + `progress` ("tinggal N lagi") + loadout |
  | PFP (B5) | `POST /api/me/pfp` multipart `file` + `kind=upload/headshot` | `{ pfp: { kind, url } }` |
  | Profil publik (B5) | `GET /api/u/<username>` | `{ username, verified, loadout, top4, persona, badges }` |
  | Item premium (B6) | `POST /api/billing/checkout` `{ productId }` · `GET /api/billing/status` · `GET /api/items/<slug>/asset` | 404 `billing_disabled` selama mati. Checkout: 403 `age_required` / `adults_only` (beli cuma 18+; sembunyiin tombol beli kalau `GET /api/me` `isAdult: false`) |

  Teks: alasan `reason.*`, persona `persona.*`/`duoPersona.*` (`same` pakai param `persona` = `t('persona.<a>')`), genre `genre.<slug>`,
  item `item.*`. Tanggal di `recWhy.releaseIn` dikirim ISO, diformat di UI. Import sekarang balikin `unlocked` (slug item yang kebuka).

## Buat Orang A (dari B)

- **Dari B tiruan (haigie), file wilayah A yang disentuh** (kecil, tolong cek di PR B-1): `app/[locale]/login/actions.ts` (parameter `next`),
  `app/auth/confirm/route.ts` (error balik ke login bawa `next`), `lib/blend/list.server.ts` (baru: daftar blend + undangan buat `/home`),
  `lib/import/client.ts` (`ImportSummary.unlocked` = gabungan `unlocked` dari tiap batch `/api/import/watches`).
- **B4 (PR B-2)**: nggak nyentuh file wilayah A. Halaman publik `/b/[id]` (folder B) manggil `hitLimit('inviteView', ip)` dan
  `findById` / `identity` dari repo A lewat loader `app/[locale]/_lib/blend.server.ts`. `docs/share.md` (file bareng) ditambah
  bagian halaman publik + panel share, dan baris `public = true` disamain sama aturan dua anggota (hari 13).
- **B5/B6 (PR B-2), file wilayah A yang disentuh, tolong cek:**
  - `lib/items/wardrobe.server.ts` (baru): isi `GET /api/me/items` dipindah ke `wardrobeFor(userId)` biar halaman `/wardrobe`
    (server component) bisa pakai tanpa fetch ke API sendiri. Logikanya sama persis (progres, kasih item selera yang kelewat, owned).
  - `app/api/me/items/route.ts`: tinggal manggil `wardrobeFor`. Kontrak respons nggak berubah.
  - `lib/profile/public.ts` + `public.server.ts`: `PublicProfile.signatureColor` (hex 6 digit atau null, `safeSignature`) biar
    panggung & tombol di profil publik pakai warna selera pemiliknya. Ini data publik (udah tampil di kartu share & undangan).
  - Usul: bingkai dekorasi premium di profil publik (lihat Keputusan B5).
- **QA hari 12–13 (PR B-1 + B-2), file wilayah A yang disentuh, tolong cek:**
  - `lib/next-path.ts` (baru, dipindah dari `app/[locale]/_lib/`): `appNextPath` sekarang normalisasi URL dulu (segmen titik ditolak).
  - `app/auth/confirm/route.ts`: `next` lewat `appNextPath` (dulu `safeNextPath` doang); tanpa `next` → `/<locale>/home`, bukan `/`.
  - `app/[locale]/login/actions.ts`: `loginWithError()`, redirect error Google `limited` / `oauth` bawa `next`.
  - `docs/privacy.md` (bareng): baris "di perangkat" (cookie sesi, `mb_tz`, flag localStorage reveal).
  - Harga premium di UI (`priceAmount`) anggap `price_cents` = satuan terkecil ISO 4217 (JPY 0 desimal, KWD 3). Kalau Polar nyimpen
    beda, kabarin.

- **B7 (PR B-3), file wilayah A yang disentuh, tolong cek:** `lib/lobby/server/lobby.server.ts` → `RosterEntry.avatar` (tipe
  `RosterAvatar`, cuma hair/outfit/pose/skinTone/equipped lewat `rosterAvatar()`), biar roster nggak bawa PFP / data profil lain.
- **Kostum film (PR `b/kostum-film`), file wilayah A yang disentuh, tolong cek:** migration `20261216000001_film_costumes.sql` (kolom
  item, `coin_wallets`, `coin_ledger`, `buy_item_with_coins`, `equip_item` + trial, `release_trial_items`, paket koin di `products`,
  `billing_grant`/`billing_revoke`/`cleanup_expired` didefinisi ulang), `lib/items/{wardrobe.server,catalog.server,trial}.ts`, route baru
  `POST /api/me/items/buy`, `app/api/billing/{checkout,status}` (checkout: cek 18+ sekarang cuma versi A), `lib/billing/{events,webhook.server}.ts`
  (refund sebagian), `lib/billing/polar.ts`
  (`allow_discount_codes: false`), `lib/profile/me.server.ts` (ekspor koin), `lib/supabase/database.types.ts`, `lib/security/limits.ts` (`coinBuy`),
  `lib/ops/track.server.ts` (`item_bought_coins`). File bareng: CLAUDE.md (pengecualian Koleksi Film), `docs/naming.md`,
  `docs/characters.md`, `docs/launch.md` (runbook paket koin), `docs/film-costumes.md`.

- **Review PR #1–#5 (PR #10, base `a/hari-15-21`, merge duluan), file wilayah A yang diubah, tolong cek:** `app/api/import/watches`,
  `lib/tmdb/{client,enrich,details.server}.ts`, `lib/blend/compute.server.ts`, `lib/profile/public.server.ts` + `app/api/u/[username]`,
  `lib/import/{save,rss}.server.ts`, `app/api/me/export`, `lib/profile/pfp.ts`, `lib/lobby/server/{schemas,chat.server,lobby.server}.ts`,
  `lib/supabase/database.types.ts`, migration `20261215000003_lobby_review_fix.sql`. File bareng: `docs/launch.md`, `docs/security.md`.
- **Perbaikan launch sisi B (`b/kostum-film`), file wilayah A yang diubah, tolong cek:**
  - `app/auth/confirm/route.ts`: GET `token_hash` → 303 ke halaman "Lanjut masuk" (B); POST baru (cek origin form → `verifyOtp`).
    `code` (Google) nggak berubah. **Template email nggak perlu diubah** (link tetap ke `/auth/confirm`).
  - `app/auth/signout/route.ts`: baca `next` (dari baris akun) + cek origin form.
  - `lib/security/origin.ts`: `isSameOriginForm` baru (cuma dipakai dua route form di atas; `isSameOrigin` buat API nggak berubah).
- ✅ **Disetujui Orang A (3 Des)**: karakter 3D → **2D Rive** + `rig2d` (dikerjain A di A5). Catatan asli B:
- **Perlu persetujuan lu** (file bareng): karakter 3D → **2D Rive**. Yang berubah: `CLAUDE.md` (stack, kepemilikan `public/rive/`, aturan skill, `@docs/characters.md`), `docs/moments.md` (momen di artboard `Duo`), catatan di atas `docs/PLAN.md`. Ada di commit `Docs (B)` di branch `b/b1-b2`.
- **Usul** (belum diubah): `lib/types.ts` → `Item.mesh3d` jadi `rig2d?: { socket: Socket; value: string }` (value = nilai enum di .riv). Kepake pas A5 (katalog item).
- **Biaya**: export Rive paket Free ada splash screen. Tanpa splash minimal Cadet ($9/seat/bulan, cek 2 Des 2026). Putusin bareng sebelum launch.
- Komponen siap pakai: `ScoreDial` (`score` + `relationship`, tier dari `tierLabelKey`), `TicketStub`, `PosterCard`, `Chip`, `Button`, `Sheet`, `Character2D`. Lihat `/en/styleguide`.
- Branch `b/b1-b2` ditumpuk di atas `a/hari-1-3`. Urutan merge: PR #1 dulu, baru PR `b/b1-b2`.

## TODO berikutnya

- Owner (urut): merge PR sesuai urutan di Status sekarang (setelah review A + Fadli) → izinin A jalanin H-2 → hapus `localhost` dari
  Redirect URLs Supabase + cek Auth Rate Limits (docs/launch.md) → **tes HP 2 akun pakai `docs/tes-manual.md`** (Sen 7) → lapor bug
  pakai format di bawah file itu → B tiruan + A benerin.
- Orang A: H-3 beres (4 Des), **A7 kode selesai** (PR #5 nunggu review B). Lanjut staging Supabase asli (`movieblend-staging`, owner bikin
  di dashboard → `pnpm flow` + `pnpm attack` + `pnpm load` ke sana, termasuk cek Realtime Lobi), lalu **docs/launch.md** H-2 (merge + migration + env Vercel termasuk `AUTH_GOOGLE_ENABLED=true` + key Turnstile,
  lalu CAPTCHA Supabase; setelah B review & izin owner), H-1 `pnpm smoke` + tes login email/Google, hari H pantau.
  Staging Supabase asli begitu token ada. Ganti font display kartu kalau font owner lolos lisensi. Setelah launch: A7 Lobi server
  (konfirmasi umur dulu), kalibrasi 20 pasangan, cabut token.
- Orang B:
  - [ ] **Review PR #1** (`a/hari-1-3`) → merge ke `main`. Habis itu bikin PR `b/b1-b2` → `main`.
  - [x] Pilih arah visual: **A Premiere** (2 Des). Box Office disimpan; hapus bloknya kalau resmi nggak dipakai.
  - [ ] **Bikin `public/rive/character.riv`** di editor Rive, ikutin `docs/rive-panduan.md` (mulai dari versi minimum), cek di `/en/styleguide/character`.
  - [x] Minta Orang A setuju perubahan 2D → **disetujui 3 Des**. Update doc konsep online masih tugas B.
  - [x] (B tiruan) Bagian 1 fondasi Midnight Pixel + Bagian 2 alur inti + latar landing "Malam Nonton".
  - [x] **B3 — Reveal (hari 4–7)** (B tiruan): urutan 12 detik + 20 momen avatar pixel + `/blend/[id]` versi awal. Sisa buat Rive:
    artboard `Duo` (Fadli) + avatar berdua di kartu share (B4).
  - [x] **B4 — halaman hasil** (B tiruan, `b/hari-8-13`): cerita Wrapped + 4 rak + panel share + `/b/[id]`. Template share
    tetap "Marquee" bikinan A (satu template, 4 format); avatar berdua di kartu nyusul.
  - [x] **B5** Ruang Ganti + profil publik (B tiruan, `b/hari-8-13`): avatar pixel, PFP + dekorasi, coba item kekunci, `/u/[username]`.
  - [x] **B6** item premium (B tiruan): tombol beli + balik dari checkout, di belakang `BILLING_ENABLED`.
  - [x] Hari 12–13 (B tiruan): QA semua view + audit a11y + reviewer + security, temuan dibenerin, PR B-1 / B-2 dibuka.
  - [ ] Tes di HP beneran (owner/Fadli) + alur dua akun di Supabase asli (setelah migration H-2).
  - [x] Hari 15–21: **B7** Lobi (isometrik 2D): kode + perbaikan review bagian 1 (`b/hari-15-21`).
  - [x] **Kostum film + trial + koin** (B tiruan, `b/kostum-film`, 5 Des): 41 item / 21 film, PR dibuka (base `b/hari-15-21`).
    Nunggu: review A (migration + API) + Fadli (enum `character.riv` = slug di docs/characters.md › Koleksi Film), cek hukum merek
    sebelum `BILLING_ENABLED`.
  - [x] **Kontak developer** di kepala halaman publik (B tiruan, 5 Des).
  - [x] **B7 perbaikan review bagian 2** (B tiruan, `b/hari-15-21`, 5 Des): chat sheet ketutup tapi thread masih dianggap kebuka; pesan yang
    nyampe sebelum fetch pertama ChatThread hilang; respons basi CardSheet (`key={userId}`); `not_in_lobby` + retry roster pertama di
    `useLobbyRoom`; channel dobel di `http.ts`; `useMediaQuery` pakai `64rem`; timer buka mute pas `mutedUntil`; toast: timer ulang pas
    key sama + pause pas hover/fokus; kalimat umur netral (`doneMinor`, `settings.ageBody`, pisah `privacyMinor`); lapor chat bisa pilih
    pesan; catat batasan spoof broadcast. Lalu PROGRESS + PR B-3 (base `b/hari-8-13`).
  - [x] Permintaan A (doc 4 Des): email yang login di layar import `/start` (baris akun); rapihin kalimat `error.*`; review PR
    #1/#3/#4/#5 (PR #10) + approve `Rec.genreIds` + review kartu "Marquee".
  - [x] Perbaikan launch sisi B (5 Des): "Lanjut masuk", Google di browser dalam aplikasi, foto dikecilin, cek origin form.
  - [ ] Setelah deploy H-2: benerin bug dari tes HP (`docs/tes-manual.md`). Cek broadcast Realtime Lobi (#36) bareng A sebelum Lobi dibuka.
