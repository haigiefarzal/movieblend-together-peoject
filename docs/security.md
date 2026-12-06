# Security — MovieBlend (gerbang "Lolos checklist keamanan")

Hasil hari 12–13 (Orang A). Dicek ulang tiap ada PR yang nyentuh `app/api/`, `supabase/`, `lib/billing/`, atau auth.

## Hasil terakhir (3 Des 2026, branch `a/hari-12-14`)

| Cek | Hasil |
| --- | --- |
| Unit test (`pnpm test`) | 346 lolos |
| Tes database (`pnpm test:db`, RLS/IDOR/billing/struktur) | 137 lolos |
| `pnpm attack` ke stack lokal (Supabase CLI + `next start`) | 46/46 serangan ditolak |
| `pnpm flow` ke stack lokal (alur penuh lewat API asli, termasuk 4 kartu share baru) | 21/21 langkah lolos |
| `pnpm smoke` ke stack lokal (cek cuma-baca buat produksi) | 22/22 lolos |
| `pnpm load` ke stack lokal, 20 koneksi × 15 dtk | `/en` 405 rps, p50 48 ms, p95 72 ms · `/en/login` p50 128, p95 179 ms · tebak token undangan: 300× 404 lalu 429 (p50 49 ms) · `/api/health` kena 429 sesuai batas |
| Kartu share (`pnpm bench` / `share:preview`, hangat) | story ±0,4 dtk, og ±0,15 dtk; scale 2 story ±2–3 dtk (cuma anggota) |
| `pnpm audit --prod` | 0 kerentanan |
| Scan secret di repo | bersih |
| Audit penuh 2 agen (security + reviewer), seluruh kode A | 0 temuan ≥ 7/10. Temuan menengah dibenerin (tabel di bawah) |

Belum: `attack` + `flow` ke Supabase staging beneran (token Supabase belum valid) dan ke produksi H-1 (butuh izin, lihat docs/launch.md).

## Aturan CLAUDE.md → kode → tes

| Aturan | Kode | Tes |
| --- | --- | --- |
| Data Letterboxd cuma RSS publik / ZIP | `lib/import/rss.server.ts` (cuma `/<user>/rss/`), `lib/import/zip.ts` | `rss.test.ts`, `zip.test.ts` › "nggak pernah baca reviews, profile, atau deleted/" |
| ZIP di browser; server cuma id + rating + tanggal | `lib/import/client.ts`, `schemas.ts` (`.strict()`) | `client.test.ts`, `schemas.test.ts` |
| Blend setelah dua pihak setuju | `lib/blend/service.ts`, RLS `blends` | `service.test.ts`, `tests/db/blends.test.ts`; `pnpm flow` › "B belum bisa baca blend sebelum setuju" |
| Kartu share publik cuma kalau dua anggota setuju | `effectiveShare` (`lib/blend/types.ts`), RPC `set_share_choice` | `service.test.ts` › "versi publik cuma kalau DUA anggota setuju"; `hardening.test.ts`; `pnpm flow` |
| Tier cuma dari `tierLabelKey` | `lib/engine/tier.ts` | `tier.test.ts`, `pnpm tier:check` (CI) |
| Label tier nggak disimpan | `withoutCount()` | `service.test.ts` |
| Teks UI lewat messages, en = id | `messages/*.json` | `tests/unit/i18n.test.ts` (key sama, parameter sama, semua kode error punya teks) |
| 4 rak selalu ada; urutan `togetherScore`; buang film ditonton & tanpa poster | `lib/recs/shelves.ts`, `shelvesOrPending` | `shelves.test.ts` (5 tes minimal docs/recs.md + `seenTogether` tanpa poster), `service.test.ts` › rak pending |
| Rak cuma dibaca dua anggota | RLS `blend_shelves` | `tests/db/blends.test.ts` |
| RLS nyala semua tabel, default tolak | migrations | `tests/db/attack.test.ts` (struktur: RLS, grant per kolom, SECURITY DEFINER + `search_path`, hak eksekusi) |
| Service role cuma di server | `lib/supabase/admin.ts` (`server-only`) | build gagal kalau diimpor client |
| Entitlement cuma dari webhook terverifikasi + idempotent | `app/api/billing/webhook`, `billing_grant`/`billing_revoke` | `signature.test.ts`, `tests/db/billing.test.ts`, `hardening.test.ts` (refund sebelum paid) |
| Client nggak nentuin harga/status bayar; pasang item lewat RPC | checkout, `equip_item` | `events.test.ts`, `tests/db/items.test.ts` |
| Validasi zod semua input | `lib/api/route.ts` (body, params), query di-whitelist per route | `route.test.ts`, `api-routes.test.ts` (semua route lewat `route()` + limit) |
| Rate limit + Turnstile: daftar & undangan | login action (captcha Supabase Auth), `route({ turnstile: 'invite' })` | `actions.test.ts`, `route.test.ts`, `api-routes.test.ts` › "pengaman yang diwajibkan checklist kepasang" |
| Di bawah 18: Rak Film privat, tanpa chat | trigger `profiles_enforce_minor_privacy`, `publicProfile` (top 4 cuma 18+ & publik) | `hardening.test.ts` |
| Konfirmasi umur: sekali, ditulis server, konservatif | `set_birth_year` (`20261215000000_age.sql`), `POST /api/me/age`, `refresh_adults` di cron | `tests/db/lobby.test.ts` › konfirmasi umur |
| Lobi: chat 1-on-1 cuma setelah permintaan diterima | `chat_request_create` / `chat_request_respond` / `chat_send` (cek di database, satu transaksi) | `lobby.test.ts` › chat |
| Lobi: blokir, lapor, filter kata, batas kirim | `social_block`, `report_create` (+ auto-mute), `lib/lobby/server/filter.ts`, `LIMITS.chat*`/`report`/`follow`, Turnstile `chat`/`report`/`invite` | `lobby.test.ts`, `lobby-filter.test.ts`, `api-routes.test.ts` › "pengaman yang diwajibkan checklist kepasang" |
| Lobi di bawah 18: emote + Ajak Blend aja, Rak Film privat | `adults_only` buat peminta di bawah 18; target di bawah 18 = `not_found` (umur nggak bisa ditebak); follow/minta chat wajib kartu kebuka (`assertCardOpen`); kartu (trigger maksa `showInLobby: false`), `top4` cuma 18+ | `lobby.test.ts` › follow, chat, konfirmasi umur |
| Realtime: cuma instance sendiri + kotak masuk sendiri; event server nggak bisa dipalsuin | `20261215000002_lobby_realtime.sql` (kebijakan `realtime.messages`) | `lobby.test.ts` › Realtime Authorization; `pnpm attack` › Realtime |
| Semua route Lobi di belakang `LOBBY_ENABLED` | `assertLobby()` | `api-routes.test.ts` › "semua route Lobi di belakang LOBBY_ENABLED" |

## Temuan review hari 13 dan statusnya

| # | Temuan | Nilai | Status |
| --- | --- | --- | --- |
| 1 | Satu anggota bisa bikin kartu publik (username + mode partner) tanpa persetujuan yang lain | 4 | ✅ Persetujuan per anggota (`blends.share = { a, b }`), publik = dua-duanya |
| 2 | Limit login per email dihitung sebelum captcha → orang bisa ngunci login korban | 4 | ✅ `peekLimit` dulu, dihitung setelah Supabase nerima captcha |
| 3 | `?locale=` bebas → ribuan request TMDB + sampah `film_texts` | 3–4 | ✅ Whitelist `routing.locales` |
| 4 | Ekspor & hapus akun satu kuota; ekspor bisa dipicu situs lain | 3 | ✅ Kuota terpisah + `sameSiteOnly` (tolak `Sec-Fetch-Site: cross-site`) |
| 5 | Refund sebelum `paid` → item tetap dimiliki | 3 (5 kalau billing nyala) | ✅ Tombstone `billing_refunded_orders` |
| 6 | `privacy` bebas diisi, aturan < 18 nggak ditegakkan | 3 | ✅ CHECK bentuk + trigger; `locale`/`time_zone` dikunci |
| 7 | PFP di-cache CDN 1 tahun | 3 | ✅ 1 jam (nama file = hash isi) |
| 8 | Kartu share publik: `&v=acak` ngelewatin cache, anonim memicu hitung ulang rak | 2–3 | ✅ Query lain 404, `scale=2` cuma anggota, anonim cuma baca cache |
| 9 | Proxy refresh sesi juga jalan di API yang di-cache publik (Set-Cookie bisa ke-cache) | hardening | ✅ `/api` dikeluarin dari matcher proxy |
| 10 | Tabel `watches` bisa diisi seluruh katalog | 5 → 2* | ✅ Batas 20.000 per user (trigger) + 409 `too_many_watches`. *Lihat "Risiko diterima" |
| 11 | `oneLoved` nampilin nama kosong (user ZIP belum punya username), ke-cache 24 jam | bug | ✅ Nama diisi saat dibaca (`withMemberNames`); kosong = UI isi sendiri |
| 12 | Accept: rak gagal ketelen, GET 503 kalau TMDB mati | bug | ✅ `onShelvesError` → `ops_events`; GET balik rak kosong + `shelvesPending` |
| 13 | Token TMDB kosong/rusak bikin "Setuju" 503 | bug (ketemu di `pnpm flow`) | ✅ Client TMDB dibikin pas dipakai |
| 14 | Batas login/lihat undangan kekecilan buat CGNAT; import besar nggak retry | launch | ✅ 60 / 300 per 10 mnt per IP, `importMatch` 200/jam, `importZip` ikut `Retry-After` |
| 15 | Ruang Ganti nggak nyusulin item yang syaratnya udah kepenuhi | bug | ✅ Disusulin pas GET |
| 16 | Upload PFP barengan bisa saling hapus / nimpa loadout | 2 | ✅ RPC `set_pfp` (jsonb_set) + bersihin berdasarkan foto yang lagi kepasang |
| 17 | Error DB dijawab 404; log/event gagal simpan nggak kelihatan | bug | ✅ 503 + error dicek |
| 18 | Percobaan verifikasi nggak atomik; Letterboxd 502 makan jatah | 2 | ✅ RPC `bump_claim_attempts`, dihitung setelah RSS kebaca, habis = 409 |
| 19 | `Key (...)=(nilai)` dari Postgres masuk `ops_events` | 2 | ✅ Nilainya dibuang di `scrubMessage` |
| 20 | `sharp limitInputPixels` 40 M (±160 MB RAM) | 2 | ✅ 16 M |
| 21 | Log Actions (repo public) nyetak rincian error | 2 | ✅ Cuma angka |
| 22 | `TURNSTILE_SECRET_KEY` / `CRON_SECRET` kosong di produksi = fitur mati diam-diam | ops | ✅ Dicatat ke `ops_events`; masuk checklist env docs/launch.md |

### Review B tiruan (haigie) atas PR #1–#5 (5 Des, branch `b/review-a-fix`)

Tiga review paralel (audit keamanan, PR #5 Lobi + umur, alur launch di Vercel/Supabase asli). Nggak ada yang ngeblok launch.

| # | Temuan | Nilai | Status |
| --- | --- | --- | --- |
| 23 | Import: `enrichLater` dapet ID yang nggak disimpan → body berisi ID acak nyuruh server ambil ribuan detail TMDB (+ film `adult` bisa masuk katalog) | 4 | ✅ Cuma film tersimpan; `adult` dilewati |
| 24 | `/api/u/<username>` di-cache CDN per URL, `?r=acak` / beda huruf besar-kecil = miss (muat 20.000 tontonan) | 3 | ✅ Query apa pun / ejaan lain = 404 |
| 25 | Redirect URLs produksi masih ada `localhost` | info | ✅ Dihapus dari runbook (owner hapus di dashboard) |
| 26 | Lobi: blokir + buka blokir ngereset tolakan chat | 5 | ✅ `status_before_block`, tolakan balik |
| 27 | Lobi: NFKC manjangin pesan lewat 500 → constraint DB → 503 + alarm | 3 | ✅ Dicek lagi setelah filter (400) |
| 28 | Lobi: minta chat dua arah barengan → unique violation 503 | 2 | ✅ Kunci per pasangan → auto-accept |
| 29 | Lobi: hitung online ambil semua sesi (batas 1000 baris PostgREST) | 2 | ✅ `lobby_room_online()` di SQL |
| 30 | Tahun lahir salah isi nggak bisa dibenerin | ops | ✅ SQL reset di docs/launch.md › Moderasi |
| 31 | Import ZIP besar: pengayaan disimpan sekali di akhir → kepotong `maxDuration`, "Setuju" ikut nunggu TMDB → 504 | ops | ✅ Simpan per 50, concurrency 8, Setuju maks 15 detik lalu hitung dari yang ada |
| 32 | Upload PFP 5 MiB > batas body Vercel 4,5 MB | ops | ✅ 4 MiB + foto dikecilin di browser (B) |
| 33 | Tahun TMDB di luar 1870..2100 bikin satu batch upsert gagal | 2 | ✅ Jadi `null` |
| 34 | `saveWatches` 1000 ID di satu `in` (URL ±10 KB); ekspor pakai indent (lewat 4,5 MB) | 2 | ✅ Dipotong 300; tanpa indent |
| 35 | RSS Letterboxd belum pernah diambil dari IP Vercel (Cloudflare) | ops | ✅ Status dicatat `import.rss.status`; cek di runbook |
| 36 | Event server → kotak masuk Realtime belum dites ke Supabase asli | ops | ⬜ Cek manual sebelum Lobi dibuka (docs/launch.md › Lobi beta 5) |
| 37 | Link email dibuka scanner (Outlook Safe Links) → token kepakai duluan | ops | ✅ Halaman "Lanjut masuk" (POST) di B |
| 38 | Google OAuth ditolak di browser dalam aplikasi (Instagram/TikTok) | ops | ✅ Tombol Google diganti petunjuk buka di browser (B) |
| 39 | Logout CSRF: form dari situs lain bisa nge-POST `/auth/signout` | 2 | ✅ Cuma dari situs sendiri (`isSameOriginForm`) |
| 40 | Halaman ber-`Referrer-Policy: no-referrer` (undangan; dulu juga "Lanjut masuk") bikin form POST-nya ngirim `Origin: null` → cek origin biasa nolak "Bukan kamu?" + "Lanjut masuk" (ketemu pas dites di Chromium) | 6 | ✅ `isSameOriginForm`: `null` lolos cuma kalau `Sec-Fetch-Site: same-origin`; "Lanjut masuk" pakai referrer `same-origin` |

## Keputusan & risiko yang diterima

- **CSP tanpa nonce** (`script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' challenges.cloudflare.com`). Nonce bikin semua halaman dinamis (halaman B nggak bisa statis/CDN). Pengaman lain: React escape semua teks, nggak ada `dangerouslySetInnerHTML` dengan data user, `object-src 'none'`, `base-uri 'self'`, `frame-ancestors 'none'`. Konsekuensi: kalau ada XSS, cookie sesi Supabase (bukan HttpOnly, bawaan `@supabase/ssr`) bisa dibaca. Ditinjau ulang kalau ada konten buatan user yang dirender (chat Lobi, A7). **A7:** isi chat disaring + disamarkan di server sebelum disimpan, dikirim sebagai teks biasa (JSON); B7 wajib render sebagai teks React (tanpa `dangerouslySetInnerHTML`, tanpa auto-link). Link di chat disamarkan jadi `***`, jadi nggak ada URL buatan user yang bisa diklik.
- **Rate limiter fail-open.** Kalau database limiter gangguan, request lolos tapi dicatat (`rate-limit` di `ops_events`). Supabase Auth, Turnstile, dan batas TMDB tetap jadi pagar. Alternatif (fail-closed) bikin seluruh situs mati saat Postgres lambat.
- **`seenTogether` nampilin rating dua orang setelah setuju.** Itu fiturnya. Profil Letterboxd memang selalu publik (rating + diary kebaca di letterboxd.com), jadi yang "bocor" lewat akun palsu adalah data yang udah publik. Pagar: undangan cuma bisa dipakai sekali, batas 20.000 tontonan, persetujuan dua arah.
- **Login CSRF lewat link `token_hash`** (penyerang ngirim link login akunnya sendiri). Template email sekarang `token_hash` (biar link jalan di browser mana pun). Pagar (5 Des):
  - GET `/auth/confirm` nggak masukin siapa-siapa, cuma oper ke halaman "Lanjut masuk"; token dipakai lewat form POST yang cuma diterima dari situs sendiri (`isSameOriginForm`). Situs jahat nggak bisa nge-POST token akun penyerang.
  - Link mentah dari penyerang yang diklik korban tetap bisa masukin korban ke akun penyerang kalau korban mencet "Lanjut masuk". Mitigasinya di UI B: email akun yang lagi login kelihatan di menu akun, `/start`, dan halaman undangan (baris akun + "Bukan kamu?").
- **Kode verifikasi 4 karakter** (32^4 ≈ 1 juta). Penyerang nggak bisa naruh list di RSS korban, jadi yang mungkin cuma kebetulan list lama korban sama dengan kode baru: 10 percobaan / klaim, 5 klaim / jam. Teks B: suruh user hapus list `MB-XXXX` setelah terverifikasi.
- **`is_adult` default `false` buat semua orang** sampai konfirmasi umur (A7: `POST /api/me/age`, sekali, cuma tahun lahir). Dewasa = umur minimum (ulang tahun dianggap belum lewat) ≥ 18, jadi yang lahir tahun ini−18 baru dianggap dewasa tahun depan; cron harian naikin otomatis. Umurnya self-declared (nggak ada verifikasi KTP); pagarnya: cuma sekali, dicek konservatif, dan di bawah 13 dikunci tanpa nyimpen tahun lahir.
- **Lobi: payload presence/broadcast dari client nggak dipercaya.** Realtime nggak nyap identitas pengirim di payload, jadi orang yang satu instance bisa ngirim posisi atas nama `userId` lain. Pagar: B7 cuma gambar avatar yang ada di `GET /api/lobby/roster` (dari tabel sesi), cuma baca `x`/`y`/`facing` (divalidasi), teks dari payload client nggak pernah dirender; emote & semua event penting lewat server ke topic `:sys` yang nggak bisa ditulis client. Posisi palsu = gangguan visual doang. Relay posisi lewat server = v1.1 kalau perlu.
  **Batasan yang sengaja diterima (B7, 5 Des):** (a) **spoof**: anggota instance yang sama bisa ngirim `pos` dengan `userId`
  orang lain yang ada di roster + presence, jadi avatar orang itu kelihatan jalan ke tempat lain di layar orang-orang satu
  instance (bukan di layar korban: `pos` buat `userId` sendiri dibuang). (b) **salah sasaran**: karena avatar bisa digeser
  palsu, tap avatar di kanvas bisa kena orang yang "dipindahin". Dampaknya cuma salah buka kartu: kartu, Ajak Blend, ikuti,
  minta chat, lapor, dan blokir semuanya pakai `userId` dari kartu server (`GET /api/lobby/card/<id>`, nama + PFP dari
  server), dan daftar Orang (`PeopleList`) dari roster server, jadi nggak bisa dipakai buat nyamar. Yang nggak bisa
  dipalsuin: siapa yang ada di ruang (roster), emote (topic `:sys`), isi kartu, chat. Tanda kalau dipakai iseng: posisi
  lompat-lompat; pelapor bisa lapor dari kartu (`context: lobby`).
- **Lobi: auto-mute bisa dikeroyok.** 3 pelapor berbeda dalam 24 jam → mute 24 jam. Pelapor wajib username Letterboxd terverifikasi (bukti `MB-XXXX`), laporan per akun 20/hari + Turnstile, yang dihitung pelapor unik **yang pernah kontak** sama target waktu lapor (satu instance aktif / ada obrolan / lapor pesan; kolom `reports.contact`). Sisa risiko: 3 akun terverifikasi yang sengaja masuk instance yang sama. Mute cuma nahan chat/emote/minta chat/Ajak Blend (bukan ban), dan bisa dicabut manual (docs/launch.md › Moderasi).
- **Lobi: akses Realtime nggak langsung dicabut.** Kebijakan `realtime.messages` cuma dicek Supabase pas join channel dan pas token di-refresh (±1 jam). Keluar / sesi habis / pindah ruang / mute nggak mutus channel yang udah join. Orang iseng bisa tetap nonton posisi di ruang yang pernah dia masuki sampai tokennya refresh, dan broadcast posisinya nggak digambar (dia udah nggak ada di roster). Nggak ada data pribadi di presence (cuma `userId` + posisi). Kalau perlu, v1.1: relay posisi lewat server.
- **Lobi: yang diblokir bisa curiga.** Kartu, follow, dan minta chat ke yang ngeblokir balik 404, sama persis kayak kartu yang ketutup karena `showInLobby: false` atau beda instance, jadi nggak bisa dipastiin itu blokir. Pura-pura sukses ditolak (bikin status palsu di client).
- **Lobi: filter kata = lapis pertama, bukan jaminan.** Teks dibersihin dulu (NFKC, karakter format tak kelihatan dibuang, huruf Kiril/Yunani mirip Latin dipetakan, titik yang disamarin di link ketangkep). Yang lolos tetap bisa dilapor + diblokir; pesan yang dilapor disalin buat moderasi.
- **Lobi: Turnstile di minta chat, bukan tiap pesan** (UX). Pesan dijaga: obrolan harus diterima dulu, 30/menit + 1.000/hari per akun, filter kata, mute, blokir.
- **Lobi: broadcast Realtime gagal ≠ error.** Data udah kesimpen; client ngambil ulang lewat API (`GET /api/lobby/chat`, `/messages`). Gagal dicatat `logWarn('lobby.broadcast')`.
- **Service role buat data user** (repo blend, PFP, Ruang Ganti, ekspor): selalu dikunci ke `user.id` dari sesi atau setelah cek keanggotaan, plus lapisan RLS (`rlsCanSeeBlend`) di route blend. Tes struktural: route publik cuma 4 (undangan, profil publik, kartu share, health).
- **Item kosmetik bisa di-"farm"** pakai tontonan buatan sendiri. Item selera nggak punya nilai uang; item premium cuma dari webhook. Set Duo (v1.1) masih di belakang flag; cek ulang sebelum dinyalain.
- **TMDB `needs_review` nggak di-cache** (judul acak selalu dicari ulang). Dibatasi `importMatch` 200/jam per akun × 100 judul + cache Next per URL. Cache negatif singkat = TODO kalau kuota TMDB mulai ketekan.

## Admin item (6 Des, permintaan owner)

Akun di tabel `admins` boleh **makai** semua item aktif (selera, kostum film di luar trial, premium, item baru) tanpa syarat.
Migration `20261218000000_admins.sql`, tes `tests/db/admins.test.ts`.

- Cuma ngubah aturan "boleh dipasang" (`equip_item`, `release_*`, Ruang Ganti, aset premium). Nggak nulis `inventory`,
  `entitlements`, atau koin, jadi aturan "entitlement & item premium cuma ditulis webhook" tetap. Lencana publik tetap dari
  inventori asli. `buy_item_with_coins` buat admin = `already_owned` (koin nggak kepotong).
- Tabel: RLS tanpa policy + hak anon/authenticated dicabut. `is_admin` / `release_unowned_items` cuma service role.
  Nggak ada endpoint buat ngisi admin, dan status admin nggak dikirim ke client (cuma hasilnya: item `owned`).
- **Email / ID admin nggak pernah ditulis di repo** (repo publik). Diisi / dicabut langsung di SQL Editor produksi
  (setelah owner bilang "lanjut"):

  ```sql
  -- Kasih
  insert into public.admins (user_id, note)
  select id, 'owner' from auth.users where lower(email) = lower('<email>')
  on conflict (user_id) do nothing;
  -- Cek
  select a.user_id, p.username, a.granted_at from public.admins a join public.profiles p on p.id = a.user_id;
  -- Cabut (item yang nggak dimiliki langsung dilepas, trigger admins_release_after_delete)
  delete from public.admins where user_id = (select id from auth.users where lower(email) = lower('<email>'));
  ```
- Audit (subagent `security`, 6 Des): 0 tinggi. Dibenerin: pencabutan nggak jalan selama trial (`collection` NULL bikin
  syaratnya NULL), item non-film bekas admin nggak dilepas cron (sekarang trigger), balapan beli koin vs Ruang Ganti (profil
  dikunci + cek ulang), tes yang dulu lolos kosong (rollback). Pengecualian dicatat di CLAUDE.md › Keamanan.
- Risiko: akun admin dibobol = cuma dapet kosmetik gratis (nggak ada akses data orang lain). Tetap: pakai login Google / email
  yang 2FA-nya nyala.

## Cek manual di dashboard (nggak bisa dites dari kode)

Ada di docs/launch.md bagian H-3/H-2: captcha Supabase Auth nyala, Redirect URLs pola sempit (`/auth/confirm**`, bukan `/**`), batas email Auth, SMTP, `CRON_SECRET`/`OPS_SECRET` ≥ 16 karakter acak, Turnstile secret asli (bukan secret uji).

## Cara ngulang

```bash
pnpm lint && pnpm typecheck && pnpm tier:check && pnpm test
DATABASE_URL=postgres://postgres:postgres@localhost:5432/movieblend_test pnpm test:db
# Stack lokal: supabase start (Docker), lalu build + start app dengan env stack itu
pnpm attack http://localhost:3100 --no-turnstile   # staging dengan secret uji: tanpa --no-turnstile
pnpm flow http://localhost:3100 --out ./tmp-cards
pnpm load http://localhost:3100 --path /en --path /api/health
pnpm smoke http://localhost:3100                    # produksi juga boleh (cuma baca)
```
