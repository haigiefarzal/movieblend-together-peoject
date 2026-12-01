# Recs — rekomendasi film berdasarkan Blend

Fitur inti kedua setelah skor. Empat rak selalu muncul di halaman hasil, berapa pun skornya. Skor rendah tetap dapat rekomendasi: justru jadi "jembatan" selera.

Kode: `lib/recs/` (Orang A). Urutan "Tonton Bareng" HANYA dari `togetherScore()` di `lib/recs/together.ts`.

## Empat rak

| Rak (key) | Isi | Kandidat | Urutan | Maks |
| --- | --- | --- | --- | --- |
| `watchTogether` | Film yang belum ditonton dua-duanya | Rekomendasi TMDB dari 20 film rating tertinggi tiap orang + discover dari genre/sutradara yang sama-sama disukai | `togetherScore(forA, forB)` = 0,6 × terendah + 0,4 × rata-rata | 12 |
| `oneHasSeen` | Film yang A kasih ≥ 4 bintang dan B belum nonton (dan sebaliknya) | Watch dengan rating ≥ 4 | Prediksi buat yang belum nonton (`forA` atau `forB`) | 6 per arah |
| `comingSoon` | Film yang rilis setelah hari ini di region masing-masing, bioskop dulu | TMDB upcoming + release dates per region | `togetherScore` | 12 |
| `seenTogether` | Irisan film yang udah ditonton berdua | Irisan watches | Badge dulu (In Sync, Biggest Fight, Telepathy), lalu rata-rata rating | Semua, dipaginasi |

## Prediksi suka (`forA`, `forB`, 0..1)

- Dari vektor DNA selera (D) orang itu × fitur film (genre, sutradara, dekade, negara, bahasa, keyword), dicampur sedikit rating rata-rata TMDB biar film jelek nggak naik.
- Kalau keyakinan blend `low` (data sedikit): pakai genre yang sama-sama disukai + film aman (rating TMDB tinggi dengan banyak vote), alasan `safePick`.

## Aturan wajib

- Buang film yang udah ditonton salah satu pihak (kecuali di `oneHasSeen` dan `seenTogether`).
- Buang film tanpa poster. Kartu tanpa poster nggak boleh tampil.
- Judul: `letterboxdTitle` kalau film itu pernah di-log; selain itu judul TMDB en-US + tahun.
- Sinopsis: bahasa sesuai locale pengguna dari TMDB, fallback en-US. Dipotong 2–3 baris di UI, bukan di data.
- Link: `letterboxdUrl(tmdbId)` -> `https://letterboxd.com/tmdb/<tmdbId>`.
- Region: `byRegion` berisi tanggal rilis dan platform buat region A dan B. Platform diberi label sumber JustWatch.
- Alasan (`why`) selalu `RecWhy` = key i18n `recWhy.<key>` + parameter. Jangan simpan kalimat jadi.
- Variasi: maksimal 2 film dari sutradara atau franchise yang sama per rak.
- Cache: hasil rak disimpan per blend 24 jam; `comingSoon` di-refresh harian.
- Privasi: rak cuma bisa dibaca dua orang di blend itu (RLS). Kartu share cuma bawa judul + poster, bukan rating detail.

## Movie Night (v1.1)

`MovieNightQuery` menyaring `watchTogether`: durasi maksimal, genre, dan `streamingOnly` (cuma platform yang ada di region A DAN B). Hasilnya 3 film + tombol kirim ke chat.

## Test minimal

- Film yang udah ditonton salah satu pihak nggak pernah muncul di `watchTogether`.
- Urutan `watchTogether` sama dengan `rankTogether()`.
- Film tanpa poster terbuang.
- Blend beda region: tiap kartu `comingSoon` punya dua entri `byRegion`.
- Orang di luar blend nggak bisa baca rak (tes RLS).
