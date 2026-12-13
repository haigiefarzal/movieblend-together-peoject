# Launch — runbook hari 14 (Sen 14 Des 2026)

**Jadwal maju (pembagian kerja 5 Des):** H-2 + H-1 di **Sen 7 Des** (merge, migration, deploy, smoke, sore tes 2 akun di HP),
launch **Sel 8 Des** kalau tes Senin aman, cadangan Rab 9 / Sen 14. Tanggal di judul bagian di bawah udah ikut jadwal ini.

Pegangan buat H-3 sampai hari H. Urut dari atas. Tiap langkah ada **siapa**: Owner (akun & dashboard), A (backend, database, env),
B (halaman). Perubahan ke produksi cuma setelah B review PR + izin owner. Token/secret **nggak pernah** ditempel di chat:
isi langsung di dashboard, atau lewat form aman kalau Claude yang ngerjain.

## Ringkasan gerbang

| Gerbang | Status sekarang | Bukti |
| --- | --- | --- |
| Lolos checklist keamanan | ✅ di stack lokal | docs/security.md (attack 46/46, flow 21/21, smoke 22/22, audit 0) |
| Alur penuh jalan | ✅ di stack lokal | `pnpm flow` (verifikasi → import → undangan → setuju → hasil → kartu → ekspor → hapus akun) |
| Login buat semua orang | 🟡 H-3 mode $0 selesai 4 Des; login email udah dites owner. Login Google nunggu env H-2 | bagian H-3 |
| Halaman B (reveal, hasil, Ruang Ganti, privasi, Lobi, kostum) | 🟡 B3–B7 + kostum film di PR #6, #7, #9, #8 (CI hijau); review A 5–6 Des | docs/PROGRESS.md |

## H-3 — akun & dashboard (Owner; mode $0 selesai 4 Des)

### Mode $0 (sebelum beli domain) — keputusan owner 4 Des

**Status: selesai 4 Des** (owner + sesi Claude lokal). SMTP Gmail nyala (port 465, nama "MovieBlend", emails per hour 20), template
Magic Link (`type=email`) + Confirm signup (`type=signup`; `/auth/confirm` nerima dua-duanya), Redirect URLs dipersempit, Site URL tetap.
Turnstile: widget Managed, hostname `movieblend.vercel.app`, key masih di Cloudflare (diisi ke Vercel + Supabase pas H-2).
Google: proyek Cloud "MovieBlend" In production, tanpa logo, scope `email`/`profile`/`openid`, satu secret aktif; provider Google di Supabase nyala.
Sementara: link kebijakan privasi di consent screen = permalink GitHub `docs/privacy.md`, jadi `github.com` ikut di authorized domains.
Ganti ke halaman Privasi B begitu ada, lalu hapus `github.com`.

Akun Google proyek (dirapihin 4 Des): **`movieblendproject@gmail.com`** = pengirim SMTP, sekaligus **User support email + Developer contact**
di Google Auth Platform → Branding (Gmail pribadi owner udah nggak dipakai di situ). Nama, foto (`public/icons/icon-maskable-512.png`),
nama pengirim, dan signature Gmail = "MovieBlend". Proyek Google Cloud `movieblend-516620` punya 2 Owner: akun pribadi owner + akun proyek.
Login email udah dites owner 4 Des (email nyampe, bisa masuk).

**Ganti App Password (selesai Sen 14 Des: "Supabase MovieBlend 2" aktif, yang lama dicabut):** App Password lama ("Supabase MovieBlend") sempat kelihatan di log sesi lokal
dan masih aktif di Supabase SMTP. Google ngunci "tindakan sensitif" 7 hari buat akun + Authenticator baru, jadi baru bisa sekitar 11 Des.
Urutan: bikin App Password baru → tempel di Supabase → Authentication → SMTP → tes login → baru hapus yang lama. Kerjain dari
perangkat/browser yang dipakai bikin akun, jangan dicoba berulang (bisa makin lama dikunci). Opsional: tambah nomor HP pemulihan.

Owner mau launch tanpa biaya dulu; domain `.com` nyusul. Selama itu `<domain>` di bawah = **`movieblend.vercel.app`** (gratis, udah live,
`NEXT_PUBLIC_SITE_URL` udah ke situ). Yang beda dari langkah biasa:

| Langkah | Mode $0 |
| --- | --- |
| 1. Domain | Lewatin. Pakai `movieblend.vercel.app` |
| 2. Email login | **Resend nggak bisa** tanpa domain sendiri (`onboarding@resend.dev` cuma ngirim ke email akun Resend). Gantinya **Gmail SMTP** dari akun Gmail khusus MovieBlend (bukan Gmail pribadi): nyalain 2-Step Verification → bikin App Password. Supabase → Authentication → SMTP: host `smtp.gmail.com`, port 465, user = alamat Gmail itu, password = App Password (**owner yang nempel**), sender = alamat Gmail yang sama, nama "MovieBlend". Batas Gmail sekitar 500 email/hari (angka nggak resmi) → Rate Limits emails per hour ±20 |
| 3. Turnstile | Sama, hostname cuma `movieblend.vercel.app` |
| 4. Google OAuth | Origin cuma `https://movieblend.vercel.app`. Consent screen: scope `email`, `profile`, `openid` aja, **tanpa logo** dulu (logo butuh verifikasi brand = butuh domain sendiri + halaman privasi), lalu **Publish app** (status "Testing" cuma bisa dipakai test user) |
| 5–6. URL + template | Site URL `https://movieblend.vercel.app`, Redirect URLs `https://movieblend.vercel.app/auth/confirm**` + `http://localhost:3000/auth/confirm**`, template sama |

Pas `.com` dibeli: sambungin ke Vercel, Resend verifikasi domain → ganti 4 field SMTP (host `smtp.resend.com`, user `resend`, password API key,
sender `login@<domain>`), tambah domain ke origin Google + hostname Turnstile + Redirect URLs, ganti Site URL & `NEXT_PUBLIC_SITE_URL`, redeploy.
Akun Gmail-nya boleh dihapus setelah itu.

1. **Domain**: beli/arahkan domain ke Vercel (project `movieblend` → Settings → Domains). Sampai ada, pakai `movieblend.vercel.app`.
2. **Resend** (email login ke semua orang, bukan cuma tim Supabase): verifikasi domain (DNS SPF/DKIM), bikin API key.
   Isi di Supabase → Authentication → **SMTP Settings**: host `smtp.resend.com`, port 465, user `resend`, password = API key,
   sender `login@<domain>`. Naikin **Rate Limits → emails per hour** (default kecil) ke ±100.
3. **Cloudflare Turnstile** (gratis): bikin 1 widget, hostname `<domain>` + `movieblend.vercel.app`. Dapet site key + secret.
   Simpan dulu, **jangan** nyalain CAPTCHA di Supabase sekarang: situs live (hari 1–3) belum ngirim token captcha,
   jadi login email langsung gagal. CAPTCHA Supabase dinyalain di H-2 setelah PR #4 live (bagian "Supabase Auth setelah deploy").
4. **Google OAuth**: Google Cloud Console → APIs & Services → OAuth consent screen (External, nama "MovieBlend", logo dari
   `public/icons/icon-512.png`, scope `email`, `profile`, `openid`) → Credentials → OAuth client ID (Web application):
   - Authorized JavaScript origins: `https://<domain>`, `https://movieblend.vercel.app`
   - Authorized redirect URI: `https://kcxkdueulaoiydpcchny.supabase.co/auth/v1/callback`
   - Client ID + secret diisi di Supabase → Authentication → Providers → Google. Habis itu env `AUTH_GOOGLE_ENABLED=true`.
5. **Supabase → Authentication → URL Configuration**:
   - Site URL: `https://<domain>`
   - Redirect URLs, pola sempit cuma ke route konfirmasi: `https://<domain>/auth/confirm**`, `https://movieblend.vercel.app/auth/confirm**`.
     `**` perlu karena URL-nya bawa `?next=/en`; **jangan** `https://<domain>/**`.
     **Jangan** taruh `http://localhost:3000/...` di project produksi (review 5 Des): siapa pun bisa minta email login asli MovieBlend
     yang link-nya ngarah ke localhost korban. Dev lokal pakai stack Supabase lokal / staging.
     Tujuan akhir tetap dijaga `safeNextPath` (cuma path di situs sendiri). Cek di H-1: habis klik link, mendarat di `/en` atau `/id`,
     bukan di Site URL (tanda pola nggak cocok).
6. **Template email** (Authentication → Email Templates), biar link jalan di browser mana pun. Isi **dua** template, salin dari repo:
   **Magic Link** (user lama) = `supabase/templates/magic_link.html`, subject `Your MovieBlend sign-in link`;
   **Confirm signup** (user baru yang login email pertama kali) = `supabase/templates/confirm_signup.html`, subject
   `Confirm your email to start blending`. Isinya bahasa Inggris (produk global), dibuka sapaan, tombol + link cadangan.
   Link di dua-duanya: `{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=email` (Confirm signup `type=signup`;
   `/auth/confirm` nerima dua-duanya). Teks "1 hour" di template = Email OTP Expiration 3600 detik (bawaan); kalau diubah, ubah juga teksnya.
   `RedirectTo` udah bawa `?next=...` dari `sendMagicLink`. Kalau Redirect URLs nggak cocok, `RedirectTo` jatuh ke Site URL
   (tanpa `?`) dan link-nya rusak: ganti template bareng langkah 5, terus langsung tes login. Risiko login CSRF + mitigasinya: docs/security.md.
   Tampilan (4 Des): kartu arang `#212830` di latar `#161B21`, logo + wordmark kiri atas, garis 6 warna, tombol gading, potongan tiket
   "Admit one · Valid 1 hour" (mono = elemen tiket). Logo = `public/brand/derived/logo-email.png` (`pnpm brand:assets`: crop logo asli,
   latar arang dibuang jadi transparan). Email butuh URL gambar absolut, dan produksi masih versi hari 1–3 (file itu belum ada di sana),
   jadi **sementara** `src` gambar nunjuk ke raw GitHub per commit (`raw.githubusercontent.com/.../ec7c76f6…/public/brand/derived/logo-email.png`,
   nggak bisa berubah diam-diam). Ganti ke URL Vercel di H-2 (bagian "Supabase Auth setelah deploy").
   **Jangan ubah `<meta name="color-scheme" content="light only">`** (+ `:root { color-scheme: light only }`): itu satu-satunya nilai
   yang bikin app Gmail (iOS/Android, akun Google; diperbaiki Gmail Agu 2026) nggak ngebalik warna. Dengan `dark`, Gmail iOS mode gelap
   ngebalik email gelap ini jadi terang (dicek owner 4 Des). Akun non-Google yang dibuka di app Gmail masih bisa kebalik.
7. **Akses buat B**: undang ke tim Vercel `movieblend-project` + org Supabase.
8. **Token Supabase (PAT) buat A**: lewat form aman (bukan chat), cuma kalau A yang jalanin migration. Cabut lagi setelah launch.

## H-2 (Sen 7 Des) — merge, migration, env (A, setelah dua sesi saling review + izin owner)

**Udah dijalanin Sab 5 Des** (owner majuin jadwal biar bisa tes di HP lebih awal; dikerjain A atas izin owner):

- Merge 10 PR sesuai urutan di bawah (merge commit, nol konflik). `main` = `e236c99`, isinya sama persis dengan ujung `b/kostum-film`, CI hijau.
- Backup: `pre-launch-2026-12-05.dump` (18:08 WIB). Sebelum `db push` dicek pakai `supabase db query --remote --read-only`:
  perubahan terakhir di produksi 17:36 WIB, jumlah baris sama → backup masih terbaru, nggak dibikin ulang.
- `db push --dry-run --remote` dari `main` = 15 migration (`20261204000000_film_details` … `20261216000001_film_costumes`) →
  `db push --remote` sukses. Dicek: remote up to date, RLS nyala di 27/27 tabel `public`, `items` 71 baris.
- Redirect URLs: `http://localhost:3000/auth/confirm**` dihapus, sisa `https://movieblend.vercel.app/auth/confirm**`.
- Env Vercel Production: `AUTH_GOOGLE_ENABLED=true`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (Config), `TURNSTILE_SECRET_KEY`, `OPS_SECRET`,
  `CRON_SECRET` (Secret, diisi owner). Flag lain nggak diisi = mati (`BILLING_ENABLED`, `LOBBY_ENABLED`, `DUO_SET_ENABLED`, `PAUSE_*`).
- Deploy: Vercel CLI dari worktree bersih di `main` (`vercel link` + `vercel deploy --prod`), karena Vercel belum disambung ke GitHub.
  Login CLI di komputer A pakai device flow (owner klik Allow Access); cabut di Vercel → Account → Tokens setelah launch.
- Supabase → Attack Protection: CAPTCHA Turnstile nyala (secret ditempel owner). Rate Limits dicek, nggak diubah (lihat Kapasitas login).
- `pnpm smoke https://movieblend.vercel.app` 23/23. Turnstile muncul di `/en/login` (site key cocok sama domain).
  Catatan Windows: `pnpm smoke` dari checkout yang path-nya panjang gagal `spawn esbuild.exe ENOENT` (batas 260 karakter);
  jalanin `node scripts/smoke.ts <url>` (Node ≥ 23 baca TypeScript langsung).
- Belum: logo email pindah ke URL Vercel, `pnpm films:enrich` (produksi belum punya tontonan, jadi belum perlu), tes 2 akun di HP (H-1).

### Merge

Urutan (10 PR). Dicek simulasi merge 5 Des (B tiruan): nol konflik, dan `main` akhirnya sama persis dengan ujung `b/kostum-film`.

1. **#10 `b/review-a-fix`**: base tetap `a/hari-15-21` (jangan dipindah ke `main`). Perbaikan review B atas #1–#5.
2. #1 `a/hari-1-3` → #2 `b/b1-b2` → #3 `a/hari-4-11` → #4 `a/hari-12-14`.
3. #6 `b/hari-4-7` → #7 `b/hari-8-13` → #9 `b/hari-15-21` → #8 `b/kostum-film`.
4. **#5 `a/hari-15-21` paling akhir.** Isinya udah masuk lewat #9 + #8 (B udah nge-merge A7 + #10 dan beresin bentroknya), jadi
   tinggal commit merge #10, tab Files kosong. Tetap di-merge biar PR-nya ketutup rapi.

Kenapa #5 nggak duluan: #6 dan #7 dibikin sebelum A7. Kalau #5 masuk sebelum #6, #6 bentrok di `messages/en.json`,
`messages/id.json`, `docs/PROGRESS.md`; kalau #5 masuk sebelum #9 (tanpa #6/#7), #9 bentrok di `docs/PROGRESS.md`.

- Merge pakai **Create a merge commit**. Jangan squash/rebase: PR di atasnya ditumpuk, squash bikin commit yang sama muncul
  lagi di PR berikutnya + konflik.
- Repo nggak auto-hapus branch setelah merge, jadi GitHub **nggak** mindahin base PR berikutnya sendiri. Sebelum merge PR
  berikutnya: Edit → base `main`, cek tab Files cuma isi PR itu, tunggu CI hijau (lint, typecheck, tier-check, test, test:db,
  build), baru merge. Kalau base nggak dipindah, PR itu cuma masuk ke branch di bawahnya, bukan ke `main`.

### Database produksi

CLI Supabase (v3.5, dicek 5 Des di komputer A): owner jalanin `supabase login` sendiri (browser + kode verifikasi di terminal);
`link` nggak nanya password. Di Windows pakai `pnpm.cmd` (`pnpm.ps1` diblok execution policy). CLI v3 ngarah ke database
**lokal** kalau nggak dikasih `--remote`. `db dump` butuh Docker, jadi backup pakai `pg_dump` 18
(`C:\Program Files\PostgreSQL\18\bin`; server produksi Postgres 17.12) lewat session pooler. Password database diketik owner
(lupa = reset di Supabase → Project Settings → Database; app nggak pakai password itu). Token / password nggak pernah ditempel di chat.

```powershell
pnpm.cmd dlx supabase login
pnpm.cmd dlx supabase link --project-ref kcxkdueulaoiydpcchny
# cadangan dulu, simpan di luar repo (Documents\movieblend-backups); file storage (PFP) nggak ikut, cuma metadata-nya
& "C:\Program Files\PostgreSQL\18\bin\pg_dump.exe" --dbname "postgresql://postgres.kcxkdueulaoiydpcchny@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres" --format custom --schema public --schema auth --schema storage --file <Documents>\movieblend-backups\pre-launch-<tanggal>.dump
pnpm.cmd dlx supabase db push --dry-run --remote          # cek daftar di bawah, nggak ada yang aneh
pnpm.cmd dlx supabase db push --remote
pnpm films:enrich                                          # lengkapi data film lama; butuh SUPABASE_SECRET_KEY + TMDB_READ_TOKEN di env lokal
pnpm.cmd dlx supabase gen types typescript --project-id kcxkdueulaoiydpcchny > types.tmp.ts   # bandingin sama lib/supabase/database.types.ts, lalu hapus
```

Dry-run 5 Des (dari ujung tumpukan `b/kostum-film` `1bc58ec`, belum di-merge): produksi cuma punya `20261201000000_init`, 14 migration di
bawah nunggu. **Sejak PR #10 (`b/review-a-fix`) masuk tumpukan: 15** (tambah `20261215000003_lobby_review_fix`), jadi dry-run Senin
dari `main` harus nampilin 15 file. Backup percobaan: `Documents\movieblend-backups\pre-launch-2026-12-05.dump`. Senin backup ulang tepat sebelum `db push`.

Migration yang belum ada di produksi (situs live masih hari 1–3): `20261204000000_film_details` … `20261216000001_film_costumes`
(15 file, daftar lengkap di `supabase/migrations/`). Termasuk A7 (`20261215000000_age`, `…01_lobby`, `…02_lobby_realtime`) karena
PR #5 ikut launch, plus `20261215000003_lobby_review_fix` (PR #10: `chat_requests.status_before_block`, `social_block` /
`social_unblock` / `chat_request_create` didefinisi ulang, fungsi baru `lobby_room_online`; semuanya nambah); Lobi tetap mati (`LOBBY_ENABLED=false`). `20261216000001_film_costumes` (B): `products.item_id` boleh null,
tabel koin, `equip_item` / `billing_*` / `cleanup_expired` didefinisi ulang, seed kostum film + 3 paket koin **nonaktif**.
Semuanya **nambah** (tabel/kolom/fungsi baru), kecuali:
- `20261212000001_letterboxd_verify`: username yang belum terverifikasi **dikosongin** (sesuai keputusan verifikasi wajib).
- `20261213000001_hardening`: setting share lama dinormalisasi ke bentuk per anggota (publik = mati sampai dua-duanya setuju lagi).

### Env Vercel (Production)

| Env | Isi | Sensitive |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://<domain>` (dipakai link login + domain di kartu share) | – |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | udah ada | – |
| `SUPABASE_SECRET_KEY`, `TMDB_READ_TOKEN` | udah ada | ✅ |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | site key Turnstile | – |
| `TURNSTILE_SECRET_KEY` | secret Turnstile **asli** (bukan secret uji `1x000…AA`). Kosong di produksi = bikin undangan ditolak (fail-closed) | ✅ |
| `AUTH_GOOGLE_ENABLED` | `true` setelah langkah H-3 nomor 4 | – |
| `OPS_SECRET` | acak ≥ 32 karakter (`openssl rand -base64 32`) | ✅ |
| `CRON_SECRET` | acak ≥ 32 karakter. Kosong = pembersihan data harian (docs/privacy.md) nggak jalan, dicatat ke `ops_events` | ✅ |
| `BILLING_ENABLED` | `false` (Polar nanti, setelah izin komersial TMDB) | – |
| `DUO_SET_ENABLED` | `false` | – |
| `LOBBY_ENABLED` | `false` sampai Lobi beta (bagian bawah) | – |
| `POLAR_SERVER`, `POLAR_ACCESS_TOKEN`, `POLAR_WEBHOOK_SECRET` | kosong selama `BILLING_ENABLED=false` (docs/polar.md) | ✅ (token, secret) |
| `NEXT_PUBLIC_RIVE_CHARACTER` | kosong (avatar pixel) sampai `public/rive/character.riv` di-commit | – |
| `PAUSE_SIGNUPS`, `PAUSE_INVITES` | `false` (kill switch, lihat bawah) | – |

### Supabase Auth setelah deploy

Begitu deploy PR #4 live dan env Turnstile udah keisi: Supabase → Authentication → **Attack Protection** → CAPTCHA: Turnstile,
isi secret yang sama dengan `TURNSTILE_SECRET_KEY`. Ini yang ngejaga `/auth/v1/otp` kalau dipanggil langsung.
Langsung cek: login email dari `/en/login` masih jalan (widget muncul, email kekirim).

**Kapasitas login (review 5 Des, dicek A 5 Des):** Authentication → **Rate Limits**. "Emails sent per hour" **tetap 20** selama masih
Gmail SMTP: 20 × 24 jam ≈ batas Gmail ±500/hari, dan akun Gmail-nya masih baru. Kalau dinaikin (mis. 100), lonjakan beberapa jam bisa
ngabisin jatah harian Gmail → Gmail ngeblok kirim sampai ±24 jam = login email mati buat semua orang. Kelebihan di jam sibuk
pakai login Google. Naikin baru setelah pindah ke Resend + domain sendiri. Nilai 5 Des: email 20/jam, token verifications
30/5 menit, sign ups and sign ins 30/5 menit, token refresh 150/5 menit, jarak email per user 60 detik, IP forwarding mati. Semua panggilan Auth (`signInWithOtp`, `verifyOtp`, tukar kode Google)
jalan dari server Vercel, jadi batas per-IP Supabase kehitung per IP **Vercel**, bukan per pengguna: kalau hari H banyak 429
di log `auth.otp`, naikin angkanya. Login Google wajib nyala sebelum launch (nggak makan kuota email).

**Cek RSS Letterboxd dari Vercel (review 5 Des):** letterboxd.com di belakang Cloudflare dan belum pernah diambil dari IP Vercel.
Setelah deploy, satu akun beneran: `/start` → verifikasi `MB-XXXX` sampai terverifikasi. Gagal "unavailable" = cek log Vercel
`import.rss.status` (status + server). 403 dari Cloudflare = verifikasi & import RSS mati buat semua orang: kabarin A + B
(cadangan: ZIP aja, verifikasi nyusul).

Logo email: cek `https://<domain>/brand/derived/logo-email.png` kebuka (200, PNG), lalu di **dua** template repo ganti `src` gambar
dari URL raw GitHub ke URL itu, commit, tempel ulang ke Supabase → Email Templates, kirim satu email tes (gambar muncul di Gmail).

### GitHub

- Vercel → project `movieblend` → Settings → Git → connect repo, production branch `main` (push ke main = deploy).
- Repo → Settings → Secrets → Actions: `OPS_URL` = `https://<domain>`, `OPS_SECRET` = sama dengan env Vercel.
  Workflow `monitor` jalan tiap 15 menit; gagal = GitHub ngirim email ke owner.

## H-1 (Sen 7 Des, setelah deploy) — cek di produksi + tes 2 akun di HP

```bash
pnpm smoke https://<domain>                 # cuma baca, aman: 22 cek (health, halaman en/id, header, 401/404, open redirect, aset)
```

- App Password Gmail: udah diganti 14 Des (bagian Mode $0). Kalau email login berhenti nyampe, cek dulu App Password di Supabase SMTP.

- `pnpm attack` ke produksi **cuma dengan izin owner** (`--i-know-this-is-prod`): bikin 2 user tes `@example.test` lalu dihapus.
  Butuh `TURNSTILE_SECRET_KEY` uji di target, jadi biasanya cukup di staging/lokal. `pnpm flow` **nggak boleh** ke produksi.
- Tes manual pakai 2 akun beneran (owner + teman): login email **dan** Google di HP, verifikasi `MB-XXXX`, import ZIP,
  bikin undangan, setuju dari HP lain, buka hasil, dua-duanya nyalain publik, buka link kartu di WhatsApp (preview `og` muncul),
  hapus satu blend.
- Dashboard Supabase: Auth → Users (2 akun baru ada), Database → tabel `ops_events` kosong dari error.

## Hari H (Sel 8 Des kalau tes Senin aman; cadangan Rab 9 / Sen 14)

| Jam (WIB) | Siapa | Apa |
| --- | --- | --- |
| 09.00 | A | `pnpm smoke https://<domain>`; cek `/api/ops/summary` (bawah) |
| 10.00 | Owner | Umumkan |
| tiap 30 menit sampai 22.00 | A | ops summary + log Vercel + dashboard Supabase |

```bash
curl -s -H "Authorization: Bearer $OPS_SECRET" "https://<domain>/api/ops/summary?minutes=60" | jq
```

Yang dipantau & batasnya:

| Lihat | Normal | Bertindak kalau |
| --- | --- | --- |
| `errors` per route (15 mnt) | < 10 | > 10 di satu route → buka log Vercel route itu |
| 5xx | 0–sedikit | naik terus → cek `/api/health` (`db`, `dbMs`) |
| 429 | ada (rate limit kerja) | lonjakan dari banyak akun → cek ada bot / batas kekecilan (`lib/security/limits.ts`) |
| Supabase: Database CPU, koneksi | < 60% | > 80% → kill switch undangan dulu |
| Supabase: Auth emails / jam | di bawah limit SMTP | mepet → naikin limit di Supabase/Resend |
| TMDB 429 di log | 0 | ada → rak dihitung ulang belakangan (otomatis), pantau |
| Funnel (`ops_daily`) | undangan → setuju → share | setuju rendah → cek halaman undangan B |

## Kalau ada masalah

| Kejadian | Langkah |
| --- | --- |
| Bug di deploy baru | Vercel → Deployments → deploy sebelumnya → **Instant Rollback** (detik). Migration semuanya nambah, jadi app versi lama tetap jalan di skema baru |
| Banjir pendaftaran / bot | `PAUSE_SIGNUPS=true` (email magic link). Google: Supabase → Authentication → Sign In / Providers → matiin "Allow new users to sign up" |
| Undangan disalahgunakan / database keberatan | `PAUSE_INVITES=true` (bikin & terima undangan balik 503 + pesan) |
| Kill switch env | Ganti di Vercel → **Redeploy** deploy terakhir (env cuma kebaca deploy baru, ±1 menit). Balikin `false` + redeploy |
| Supabase down | Nggak ada yang bisa dilakuin dari app; `/api/health` 503, monitor ngirim email. Pantau status.supabase.com |
| TMDB down | Blend tetap jadi, rak `shelvesPending` dan dihitung ulang pas dibuka |
| Data rusak | Restore dari `backup-pre-launch.sql` / backup harian Supabase. Terakhir, karena data user ikut mundur |
| Secret bocor | Rotate di dashboard asal (Supabase secret key, TMDB, Turnstile, OPS/CRON) → update env Vercel → redeploy |
| Hotfix | Branch dari `main` → PR → CI hijau → B/A approve → merge (deploy otomatis) → `pnpm smoke` |

## Lobi beta (15–21 Des) — A7, setelah B review PR #5 + izin owner per langkah

Kode server Lobi + konfirmasi umur ada di PR #5 (`a/hari-15-21`). Semua di belakang `LOBBY_ENABLED=false`.

1. ~~Merge PR #5~~ + 2. ~~migration A7~~: ikut H-2 (Sen 7 Des), karena PR B #9/#8 udah bawa isi #5. Kalau H-2 ternyata
   tanpa #5, jalanin di sini: merge #10 lalu #5 (CI hijau), lalu backup + `db push --dry-run` + `db push` buat `20261215000000_age`,
   `20261215000001_lobby`, `20261215000002_lobby_realtime`, `20261215000003_lobby_review_fix` (dari PR #10).
3. **Supabase → Realtime → Settings: matiin "Allow public access"** (cuma channel private). Cek: `pnpm attack <staging>` ›
   "channel publik ditolak" ✅ dan "B join kotak masuk A ditolak" ✅.
4. **`POST /api/me/age` langsung kepake** (nggak di belakang flag): halaman onboarding/pengaturan B nanya tahun lahir sekali.
5. **`LOBBY_ENABLED=true`** di Vercel → Redeploy, **cuma kalau halaman B7 udah siap**. Cek `GET /api/lobby` 200.
   **Cek event server → kotak masuk** (belum pernah dites ke Supabase asli, review 5 Des): dua akun dewasa, A kirim emote / minta
   chat ke B → B dapet notifikasinya tanpa refresh. Kalau nggak nyampe: log Vercel `lobby.broadcast` (server kirim pakai
   `apikey` secret key ke `/realtime/v1/api/broadcast`, `private: true`). Jangan buka Lobi ke umum sebelum ini jalan.
6. **Pantau tiap hari**: `/api/ops/summary` › `lobby` (`online`, `openReports`, `reports24h`, `mutedNow`) + `limited`
   (`chatSend`, `report`, `chatRequest`). Lonjakan laporan / mute = cek isi laporan (bawah).
7. **Kill switch**: `LOBBY_ENABLED=false` + Redeploy (semua route Lobi 404; data tetap).

### Moderasi (owner / A, SQL Editor Supabase)

Laporan masuk ke `public.reports` (`status = 'open'`). Auto-mute udah jalan sendiri (3 pelapor berbeda / 24 jam → 24 jam,
strike lagi dalam 30 hari → 7 hari). Yang manual:

```sql
-- Laporan terbuka, terbaru dulu (message_snapshot = salinan pesan yang dilaporin)
select r.id, r.created_at, r.context, r.reason, r.note, r.message_snapshot, t.username as target, p.username as reporter
from public.reports r join public.profiles t on t.id = r.target_id join public.profiles p on p.id = r.reporter_id
where r.status = 'open' order by r.created_at desc limit 50;

-- Tutup laporan (dihapus otomatis 180 hari setelah ditutup)
update public.reports set status = 'closed', closed_at = now() where id = '<id>';

-- Cabut mute yang salah sasaran / mute manual 7 hari
update public.lobby_mutes set muted_until = now() where user_id = '<uid>';
insert into public.lobby_mutes (user_id, muted_until) values ('<uid>', now() + interval '7 days')
  on conflict (user_id) do update set muted_until = excluded.muted_until, strikes = lobby_mutes.strikes + 1, last_strike_at = now();
```

Laporan `minor_safety` dibaca hari itu juga. Akun yang jelas jahat: hapus lewat Supabase → Authentication → Users (cascade).

**Salah isi tahun lahir** (review 5 Des): tahun lahir cuma bisa diisi sekali (`set_birth_year`), dan di bawah 13 tahunnya
nggak disimpan. Kalau ada yang minta dibenerin (mis. salah pilih 2015 padahal 1995), reset lewat SQL, lalu orangnya isi ulang
di Pengaturan. Catat di log moderasi siapa + kapan, dan jangan reset berulang buat akun yang sama tanpa alasan jelas:

```sql
update public.profiles set age_confirmed_at = null, birth_year = null, is_adult = false where id = '<uid>';
```

## Koin & paket koin (kostum film), setelah `BILLING_ENABLED=true`

Kostum film gratis 14 hari sejak daftar, sesudahnya dibeli pakai koin (docs/film-costumes.md). Tanpa paket koin aktif,
sheet Top up nampilin "segera hadir" dan trial tetap jalan. Nyalain cuma setelah izin komersial TMDB + cek hukum merek
(risiko di docs/film-costumes.md) + Polar setuju produknya. **Setup akun, token, webhook, fee, payout Polar: `docs/polar.md`
(A, branch `a/hari-15-21`); bagian ini cuma yang khusus paket koin.** Top up cuma 18+ (checkout nolak `adults_only`).

1. Polar → Products: 3 produk sekali bayar (bukan langganan): 300 / 650 / 1.400 koin, $4,99 / $9,99 / $19,99 (keputusan owner
   5 Des; ID produk sandbox ada di `docs/polar.md`). Harga di Polar yang ditagih.
2. SQL Editor (produksi), per paket:
   ```sql
   update public.products set polar_product_id = '<id produk Polar>', price_cents = <harga satuan terkecil>, currency = '<ISO>', active = true
   where sku = 'coins-300';
   ```
   `price_cents` cuma tampilan di sheet Top up; yang nentuin tagihan tetap Polar. Isi koin (`coins`) nggak bisa diubah lagi
   setelah `polar_product_id` keisi (`pack_coins_locked`): ganti isi = bikin SKU baru, nonaktifin yang lama.
3. Tes di sandbox Polar: beli paket → webhook `order.paid` → saldo naik sekali (`coin_ledger` reason `topup`, ref `polar:<order>`),
   kirim ulang event yang sama = saldo nggak dobel. Refund penuh → saldo dikurangi sebanyak top-up itu; kalau koinnya udah kepakai, kostum yang dibeli setelahnya dicabut
   (paling baru dulu) sampai saldo nggak minus. Akun di bawah 18 / umur belum dikonfirmasi → checkout 403 `adults_only`.
4. Pantau: `select reason, count(*), sum(delta) from coin_ledger group by 1;` dan `ops_events` route `me.items.buy`.

## Setelah launch (minggu itu)

- Cabut token Supabase/Vercel yang dipakai setup (Account → Access Tokens), termasuk PAT buat migration.
- Kalibrasi skor pakai 20 pasangan asli (`pnpm engine:calibrate`), docs/PROGRESS.md › Open items.
- ✅ Konfirmasi umur: `POST /api/me/age` (A7, PR #5). Halaman yang nanya tahun lahir = B.
- Polar: baru setelah izin komersial TMDB. Setup sandbox/produksi, alur uang, dan syarat nyala: `docs/polar.md`.
