# Privasi — data apa yang disimpan, di mana, berapa lama

Bahan halaman Privasi (B) dan jawaban kalau ada yang nanya. Sumber kebenaran tetap kodenya: migration di `supabase/migrations/`, retensi di `cleanup_expired()`, ekspor & hapus di `lib/profile/me.server.ts`.

## Prinsip

- **Minimal:** cuma data yang dipakai buat ngitung Blend dan nampilin profil.
- **File export Letterboxd nggak pernah keluar dari browser.** ZIP diurai di browser. Ke server cuma dikirim judul + tahun (buat dicocokin ke TMDB), lalu `tmdbId` + rating + tanggal + like. Review, bio, link, `profile.csv` nggak pernah dikirim.
- **Data satu orang nggak keliatan ke orang lain sebelum dua-duanya setuju** (RLS, docs/recs.md) Pengecualian cuma yang kamu buka sendiri: Rak Film "Semua orang" (top 4 di profil publik + "Juga nonton", tanpa rating).
- **Default tertutup:** `showInLobby: false`, Rak Film `private`, chat `mutuals`. Pengguna dianggap di bawah 18 tahun (`is_adult = false`) sampai dikonfirmasi server.
- **Umur = tahun lahir aja**, diisi sekali. Di bawah 13 tahun: tahun lahirnya **nggak disimpan**, cuma dicatat "udah dijawab" (Lobi tertutup, Blend tetap bisa).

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
| Tahun lahir + waktu konfirmasi umur (nggak disimpan kalau di bawah 13) | `profiles.birth_year`, `age_confirmed_at` | Pemilik, server | Akun dihapus |
| Tontonan: `tmdbId`, rating, like, tanggal, jumlah nonton, judul versi Letterboxd | `watches` | Pemilik. Kalau Rak Film = "Semua orang" (18+, terverifikasi): pengguna dewasa lain yang login bisa lihat **bahwa** kamu nonton film itu ("Juga nonton", Beranda), tanpa rating, like, tanggal | Akun dihapus (atau dihapus sendiri) |
| Klaim verifikasi username (kode `MB-XXXX`) | `letterboxd_claims` | Pemilik | Berhasil diverifikasi atau kedaluwarsa (2 jam) |
| Undangan & hasil Blend: skor, relationship, alasan (key i18n), setelan share | `blends`, `blend_shelves` | Dua anggota blend (yang diundang baru bisa lihat setelah setuju) | Salah satu anggota hapus blend / akun. Undangan kedaluwarsa atau ditolak: 30 hari |
| Item kosmetik | `inventory` | Pemilik | Akun dihapus |
| Koin kostum film: saldo + buku besar (jumlah, alasan, item yang dibeli, waktu; ref id order Polar) | `coin_wallets`, `coin_ledger` | Pemilik, server. Ikut ekspor data (tanpa ref) | Akun dihapus (retensi buat sengketa pembayaran: lihat catatan Open items, nunggu keputusan A) |
| Pembelian (SKU, status, id order Polar) | `entitlements`, `webhook_events` | Pemilik (`entitlements`), server | Akun dihapus (`webhook_events` = id event saja, buat idempotensi) |
| Foto profil | Storage `pfp/<uid>/` (publik) | Siapa aja yang punya link | Diganti foto baru (yang lama dihapus) / akun dihapus |
| Kartu share publik | Dirender saat diminta, nggak disimpan | Siapa aja (kalau `share.public` nyala) | Mati begitu dimatiin; cache CDN maks 5 menit |
| Lobi: ruang yang lagi dimasukin (ruang, instance, persona) | `lobby_sessions` | Pemilik; orang satu instance cuma lihat avatar | Keluar ruang / 2 menit tanpa heartbeat; baris dibersihin 1 hari |
| Lobi: follow | `follows` | Dua pihak | Unfollow / blokir / akun dihapus |
| Lobi: blokiran | `blocks` | Yang ngeblokir aja (yang diblokir nggak dikasih tahu) | Buka blokir / akun dihapus |
| Lobi: permintaan chat | `chat_requests` | Dua pihak (yang diblokir disembunyiin dari dua-duanya) | Ditolak / nggak dijawab: 30 hari. Diterima: sampai blokir / akun dihapus |
| Lobi: isi chat (udah disaring: kata kasar & link disamarkan sebelum disimpan) | `chat_messages` | Dua anggota obrolan yang aktif | 90 hari |
| Lobi: laporan (alasan, catatan pelapor, salinan pesan yang dilaporin) | `reports` | Pelapor (laporannya sendiri), tim moderasi | 180 hari setelah ditutup |
| Lobi: status mute (sampai kapan, jumlah strike) | `lobby_mutes` | Pemilik, server | 30 hari setelah strike terakhir & mute selesai |
| Kunci rate limit (HMAC dari id user / IP, **bukan IP mentah**) | `rate_limits` | Server | 2 hari |
| Log error (sumber, status, pesan yang udah disaring: email, query string, token dibuang) | `ops_events` | Server | 30 hari |
| Event produk (nama event + properti kecil, **tanpa IP, email, judul film, isi chat**) | `events` | Server | 400 hari; `user_id` jadi kosong pas akun dihapus |
| Log runtime Vercel | Vercel | Tim | Sesuai paket Vercel (singkat) |
| Di perangkat: cookie sesi Supabase, cookie `mb_tz` (zona waktu perangkat, cadangan selama Profile belum punya zona waktu), flag localStorage kecil (`mb.reveal.<blendId>` = reveal udah ditonton) | Browser pengguna | Pengguna (server cuma baca `mb_tz` buat format tanggal) | `mb_tz` 1 tahun; flag sampai storage dibersihin |

Katalog film (`films`, `film_texts`, `film_matches`) = data publik TMDB, bukan data pribadi.

## Pihak ketiga

| Layanan | Buat apa | Data yang mereka terima |
| --- | --- | --- |
| Supabase | Database, login, file, Realtime (Lobi: posisi avatar, emote, notifikasi chat) | Semua data di atas |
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
| Konfirmasi umur (sekali) | `POST /api/me/age` `{ birthYear }` | Salah isi = hubungi tim (nggak bisa diubah sendiri) |
| **Unduh semua data** | `GET /api/me/export` | JSON: profil (+ tahun lahir), tontonan, blend (username partner + hasil), item, pembelian, Lobi (follow, follower, blokiran, obrolan, **pesan yang lu kirim**, laporan yang lu bikin, status mute). Pesan dari orang lain = data mereka, nggak ikut. Maks 3/hari |
| Blokir / buka blokir | `POST` / `DELETE /api/lobby/block/<userId>` | Follow dua arah putus, obrolan disembunyiin |
| **Hapus akun** | `DELETE /api/me` body `{ "confirm": "delete-my-account" }` | Langsung dan permanen: foto profil dihapus, lalu user Auth dihapus. Semua data di atas ikut terhapus (cascade), termasuk blend bareng orang lain dan semua data Lobi (obrolan dua arah, laporan yang lu bikin maupun tentang lu). Event analitik jadi anonim. Maks 3/hari |
| Hapus satu blend | `DELETE /api/blends/<id>` | Hilang buat dua anggota |
| Matiin kartu publik | `POST /api/blends/<id>/share` `{ public: false }` | Cache CDN maks 5 menit |

Backup database (kalau paket Supabase punya) ikut kehapus sesuai jadwal rotasi backup Supabase.

## Yang harus ada di halaman Privasi (B)

- Ringkasan tabel di atas dalam bahasa sehari-hari (en + id).
- Tombol "Unduh data saya" dan "Hapus akun" (konfirmasi dua langkah, ketik ulang atau centang).
- Atribusi TMDB ("This product uses the TMDB API but is not endorsed or certified by TMDB") dan label JustWatch, sesuai CLAUDE.md (di About).
- Kontak buat pertanyaan privasi (email tim, diputusin owner).
