# Tes manual di HP — 2 akun beneran

Buat owner (+ satu teman) setelah deploy H-2. Tujuannya nyari bug yang nggak ketangkep tes otomatis: email beneran, HP beneran,
Supabase + TMDB beneran. Tiap langkah ada **yang harus kejadian**. Kalau beda, catat pakai format di paling bawah.

## Siapin dulu

| | Akun 1 | Akun 2 |
| --- | --- | --- |
| Siapa | Owner | Teman (atau owner di HP / browser lain) |
| Perangkat | HP sendiri (Chrome Android atau Safari iPhone) | HP lain. Kalau nggak ada: laptop, jendela penyamaran |
| Login | Email magic link | Google |
| Letterboxd | Username sendiri + ZIP export | Username teman (atau ZIP aja) |

- ZIP Letterboxd: di Letterboxd → Settings → Data → Export your data. Simpan di HP. **Jangan dikirim ke siapa pun**, isinya review & bio.
- Alamat: https://movieblend.vercel.app
- Jam mulai dicatat (buat nyari log error di server).

## A. Halaman publik (tanpa login)

1. Buka `/en` dan `/id`. Adegan bioskop pixel muncul, tombol Sign in / Masuk ada, nggak ada yang kepotong ke samping.
2. Pencet logo GitHub + TikTok di kiri Sign in → panel Developer 1 / 2. Link TikTok buka aplikasi TikTok (kalau terpasang).
3. Ganti bahasa EN ↔ ID: halaman sama, bahasa ganti.
4. Buka About + Privacy dari footer: atribusi TMDB, label JustWatch ada.

## B. Akun 1: daftar sampai siap nge-blend

5. **Login email**: isi email → email nyampe (cek folder Spam/Promosi juga) dalam ≤ 2 menit → pencet link → halaman
   "Lanjut masuk" (logo + satu tombol) → pencet tombolnya → masuk. Link yang sama dibuka dua kali = halaman login + pesan link
   kedaluwarsa (itu benar).
   Harus langsung ke `/start` (akun baru). **Jangan screenshot email login** (link-nya = kunci akun).
6. `/start` langkah 1: di bawah judul ada "Masuk sebagai <email kamu>". Pilih warna selera, region, zona waktu, bahasa → lanjut.
7. Langkah 2, verifikasi Letterboxd: isi username → muncul kode `MB-XXXX`. Di Letterboxd bikin **list baru** berjudul persis kode itu
   (boleh kosong, publik) → balik → Verifikasi. Harus: terverifikasi + jumlah film dari RSS. Setelah itu list-nya boleh dihapus.
8. Langkah 3, ZIP: pilih file ZIP → progres jalan per tahap → hasil: jumlah film, serial TV dipisah, "perlu dicek", item yang kebuka.
   Catat angka filmnya (bandingin sama jumlah film di profil Letterboxd).
9. `/settings`: isi tahun lahir. Privasi ikut berubah sesuai umur. Pencet **Ekspor data** → file JSON keunduh.

## C. Undangan

10. Ajak Blend (`/blend/new`): pilih mode (coba **Partner**), centang Turnstile kalau muncul → link jadi → Bagikan ke WhatsApp Akun 2.
11. Di `/home` Akun 1: undangan pending kelihatan.

## D. Akun 2: dari link undangan

12. Buka link dari WhatsApp di HP Akun 2 (belum login): kartu pengundang (avatar + username) muncul, tanpa data film.
13. **Login Google** dari situ → balik lagi ke halaman undangan (bukan ke halaman lain). Kalau link undangan dibuka dari
    Instagram / TikTok / WhatsApp: tombol Google diganti petunjuk "buka di browser" + tombol salin link (bukan error Google).
14. Belum punya film → diarahin ke `/start`. Selesaiin (minimal ZIP atau verifikasi) → balik ke undangan.
15. Di halaman undangan ada "Masuk sebagai <email Akun 2>". Pilih mode (Partner juga) → **Setuju**.
16. **Reveal 12 detik**: hitung mundur pita film → dua avatar jalan masuk → skor muter → nama tier → momen berdua.
    Skor + tier sama di Akun 1 dan Akun 2. Mode Partner dua-duanya + skor ≥ 90 = boleh cium pipi; selain itu nggak boleh ada.
17. Tombol Lewati jalan. Putar reveal ulang jalan.

## E. Halaman hasil (cek di dua HP)

18. Akun 1 buka `/home` → blend baru ada → buka. Reveal main sekali juga buat Akun 1.
19. **Kenapa segini**: 3 alasan masuk akal. **Cara ngitungnya**: 3 angka.
20. **4 rak** (boleh nunggu ±30 detik pertama kali): Tonton Bareng, Satu Udah Satu Belum, Segera Tayang, Udah Ditonton Berdua.
    Cek: poster semua muncul, judul + tahun, sinopsis bahasa sesuai, alasan, link Letterboxd buka film yang bener,
    tanggal + platform (label JustWatch). Film yang udah kamu tonton **nggak boleh** ada di Tonton Bareng.
21. **Putar cerita** (ala Wrapped): tap kanan maju, kiri mundur, tahan = berhenti.
22. **Bagikan**: preview kartu muncul → Bagikan ke WhatsApp / IG Story → gambar kekirim. Unduh jalan.
23. Nyalain **publik** di Akun 1 → status "nunggu partner". Nyalain di Akun 2 → publik. Salin link `/b/...` → tempel di WhatsApp:
    preview gambar muncul. Buka link itu di browser yang nggak login: kartu + skor + tier, tanpa rating.

## F. Ruang Ganti + profil

24. `/wardrobe`: pasang rambut / outfit / aksesori → karakter langsung berubah, refresh → tetap.
25. Tab **Film**: coba satu kostum film (trial 14 hari) → kepasang, ada keterangan sisa hari.
26. Foto profil: **Bikin dari karakter** → Pakai. Lalu coba upload foto dari galeri → Pakai. Coba juga foto kamera asli
    (biasanya 3–10 MB): sempat muncul "Lagi nyiapin fotonya…", lalu draf tampil dan Pakai berhasil (bukan "terlalu besar").
27. Profil publik `/u/<username>`: karakter, PFP, tombol Blend with me. Buka dari browser lain yang nggak login.

## G. Lain-lain

28. iPhone: Settings → Accessibility → Motion → Reduce Motion **nyala** → buka reveal lagi: langsung pose akhir, nggak gerak.
    Android: Settings → Accessibility → Remove animations.
29. Hapus blend (di bawah halaman hasil) → hilang dari `/home` dua akun, link `/b/...` jadi 404.
30. Keluar → masuk lagi (email) → langsung ke `/home`.

## Format lapor bug

Kirim satu pesan per bug (boleh di chat Claude, nanti dibenerin B tiruan / A):

```
Langkah: 20
Akun: 2 · HP: iPhone 13, Safari
Jam: 7 Des 14:32
URL: https://movieblend.vercel.app/id/blend/…
Kejadian: poster rak Segera Tayang kosong 3 kotak
Harusnya: semua kartu ada poster
Bukti: screenshot / rekaman layar
```

- Jangan kirim: isi email login, password, kode dari email, file ZIP, atau screenshot halaman Pengaturan akun Google.
- Link undangan (`/invite/...`) jangan ditempel di tempat umum: siapa pun yang pegang bisa nerima undangannya.
- Error di server dicatat otomatis (tabel `ops_events` + log Vercel). Jam di laporan bikin nyarinya cepet.
