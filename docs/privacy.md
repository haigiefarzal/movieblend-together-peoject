# Privasi — data apa yang disimpan, di mana, berapa lama

Bahan halaman Privasi (B) dan jawaban kalau ada yang nanya. Sumber kebenaran tetap kodenya: migration di `supabase/migrations/`, retensi di `cleanup_expired()`, ekspor & hapus di `lib/profile/me.server.ts`.

## Prinsip

- **Minimal:** cuma data yang dipakai buat ngitung Blend dan nampilin profil.
- **File export Letterboxd nggak pernah keluar dari browser.** ZIP diurai di browser. Ke server cuma dikirim judul + tahun (buat dicocokin ke TMDB), lalu `tmdbId` + rating + tanggal + like. Review, bio, link, `profile.csv` nggak pernah dikirim.
- **Data satu orang nggak keliatan ke orang lain sebelum dua-duanya setuju** (RLS, docs/recs.md).
- **Default tertutup:** `showInLobby: false`, Rak Film `private`, chat `mutuals`. Pengguna dianggap di bawah 18 tahun (`is_adult = false`) sampai dikonfirmasi server.

## Lokasi

| Apa | Di mana |
| --- | --- |
| Database + file (Supabase Postgres & Storage) | Singapura (`ap-southeast-1`) |
| Server aplikasi (Vercel Functions) | Singapura (`sin1`) |
| Halaman & gambar statis | CDN Vercel (global) |

## Data yang disimpan

| Data | Tabel / tempat | Siapa yang bisa baca | Disimpan sampai |
| --- | --- | --- | --- |
| Email, waktu login (Supabase Auth). Kalau login Google: nama & foto akun Google di metadata Auth (nggak disalin ke profil) | `auth.users` | Server | Akun dihapus |
| Profil: username Letterboxd terverifikasi, region, bahasa, zona waktu, warna selera, setelan privasi, loadout | `profiles` | Pemilik. Profil publik cuma nampilin username terverifikasi, loadout, top 4, persona, badge | Akun dihapus |
| Tontonan: `tmdbId`, rating, like, tanggal, jumlah nonton, judul versi Letterboxd | `watches` | Pemilik saja | Akun dihapus (atau dihapus sendiri) |
| Klaim verifikasi username (kode `MB-XXXX`) | `letterboxd_claims` | Pemilik | Berhasil diverifikasi atau kedaluwarsa (2 jam) |
| Undangan & hasil Blend: skor, relationship, alasan (key i18n), setelan share | `blends`, `blend_shelves` | Dua anggota blend (yang diundang baru bisa lihat setelah setuju) | Salah satu anggota hapus blend / akun. Undangan kedaluwarsa atau ditolak: 30 hari |
| Item kosmetik | `inventory` | Pemilik | Akun dihapus |
| Pembelian (SKU, status, id order Polar) | `entitlements`, `webhook_events` | Pemilik (`entitlements`), server | Akun dihapus (`webhook_events` = id event saja, buat idempotensi) |
| Foto profil | Storage `pfp/<uid>/` (publik) | Siapa aja yang punya link | Diganti foto baru (yang lama dihapus) / akun dihapus |
| Kartu share publik | Dirender saat diminta, nggak disimpan | Siapa aja (kalau `share.public` nyala) | Mati begitu dimatiin; cache CDN maks 5 menit |
| Kunci rate limit (HMAC dari id user / IP, **bukan IP mentah**) | `rate_limits` | Server | 2 hari |
| Log error (sumber, status, pesan yang udah disaring: email, query string, token dibuang) | `ops_events` | Server | 30 hari |
| Event produk (nama event + properti kecil, **tanpa IP, email, judul film**) | `events` | Server | 400 hari; `user_id` jadi kosong pas akun dihapus |
| Log runtime Vercel | Vercel | Tim | Sesuai paket Vercel (singkat) |
| Di perangkat: cookie sesi Supabase, cookie `mb_tz` (zona waktu perangkat, cadangan selama Profile belum punya zona waktu), flag localStorage kecil (`mb.reveal.<blendId>` = reveal udah ditonton) | Browser pengguna | Pengguna (server cuma baca `mb_tz` buat format tanggal) | `mb_tz` 1 tahun; flag sampai storage dibersihin |

Katalog film (`films`, `film_texts`, `film_matches`) = data publik TMDB, bukan data pribadi.

## Pihak ketiga

| Layanan | Buat apa | Data yang mereka terima |
| --- | --- | --- |
| Supabase | Database, login, file | Semua data di atas |
| Vercel | Hosting | Request HTTP (IP, user agent) |
| Cloudflare Turnstile | Anti-bot di login & bikin undangan | Sinyal browser + IP (dari widget) |
| Google (opsional) | Login | Proses login Google |
| Google (Gmail SMTP, akun khusus MovieBlend) — nanti Resend pas ada domain | Kirim email login | Alamat email |
| Polar (merchant of record, kalau pembayaran nyala) | Bayar item premium | Data pembayaran langsung ke Polar; kita cuma terima id order + SKU |
| TMDB | Data film | `tmdbId` / judul + tahun film. **Bukan** data pengguna |
| Letterboxd | RSS publik (username yang diverifikasi pemiliknya) | Request ke RSS publik |
| JustWatch (lewat TMDB) | Data platform streaming per region | Kode region |

## Hak pengguna (API sudah ada, halaman di B)

| Aksi | Endpoint | Catatan |
| --- | --- | --- |
| Lihat status akun | `GET /api/me` | |
| **Unduh semua data** | `GET /api/me/export` | JSON: profil, tontonan, blend (username partner + hasil), item, pembelian. Maks 3/hari |
| **Hapus akun** | `DELETE /api/me` body `{ "confirm": "delete-my-account" }` | Langsung dan permanen: foto profil dihapus, lalu user Auth dihapus. Semua data di atas ikut terhapus (cascade), termasuk blend bareng orang lain. Event analitik jadi anonim. Maks 3/hari |
| Hapus satu blend | `DELETE /api/blends/<id>` | Hilang buat dua anggota |
| Matiin kartu publik | `POST /api/blends/<id>/share` `{ public: false }` | Cache CDN maks 5 menit |

Backup database (kalau paket Supabase punya) ikut kehapus sesuai jadwal rotasi backup Supabase.

## Yang harus ada di halaman Privasi (B)

- Ringkasan tabel di atas dalam bahasa sehari-hari (en + id).
- Tombol "Unduh data saya" dan "Hapus akun" (konfirmasi dua langkah, ketik ulang atau centang).
- Atribusi TMDB ("This product uses the TMDB API but is not endorsed or certified by TMDB") dan label JustWatch, sesuai CLAUDE.md (di About).
- Kontak buat pertanyaan privasi (email tim, diputusin owner).
