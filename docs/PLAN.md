> Salinan doc konsep MovieBlend (1 Des 2026). Versi yang paling baru selalu di doc-nya:
> https://claude.ai/artifact/NKMRFpZuvAy4RhgKZ7RZJu
> Diagram dan mockup cuma ada di doc, di sini diganti tulisan [embedded content].

> **Perubahan 2 Des 2026 (Orang B, nunggu disetujui Orang A):** karakter jadi **2D pakai Rive**, bukan 3D Blender. Berlaku buat semua bagian di bawah yang nyebut "3D": karakter & skin, 7 animasi (sekarang momen di artboard `Duo`), reveal, kartu share, Ruang Ganti, dan Lobi (jadi isometrik 2D). Item "wujud 3D" jadi wujud di rig 2D. Kontraknya di `docs/characters.md`; pipeline 3D diarsip. Prompt B2, B3, B5, B7 dibaca dengan pengganti ini: React Three Fiber/GLB → Rive (.riv + data binding).

# MOVIEBLEND — Konsep Matang, Fitur Premium & Pembagian Tugas

Nov 29, 2026 · haigie & fadli

## TL;DR

MovieBlend itu Spotify Blend versi film. Dua profil Letterboxd digabung jadi satu angka kecocokan, satu momen 3D waktu karakter kalian ketemu, rak film buat ditonton bareng, dan kartu yang siap dipamerin di IG, X, dan WA. Di sisi lain, tiap orang punya profil yang bisa didandanin: PFP dengan dekorasi dan karakter 3D yang bisa ganti skin.

Tiga hal yang perlu dipegang dari awal:

- **"Login Letterboxd" nggak bisa dipakai.** API Letterboxd cuma lewat permohonan, dan mereka terang-terangan belum ngasih akses buat proyek rekomendasi, visualisasi, atau proyek pribadi ([Letterboxd API](https://letterboxd.com/api-beta/)). Gantinya dua jalur resmi: tempel username (baca RSS publik) atau upload file export ZIP. Detailnya di bagian Letterboxd.
- **Idenya udah ada yang bikin.** Ada [BoxdBlend](https://gh.r-mj.com/shayan-sethi/boxdblend), [CinemaBlend](https://cinemablend.vercel.app), dan [Blend di Product Hunt](https://www.producthunt.com/products/blend-10/reviews). Jadi kita menang di empat hal: persetujuan dua arah, momen 3D, rekomendasi yang terasa lokal di negara mana pun (jadwal rilis dan platform streaming ikut negara masing-masing), dan aset share yang keliatan mahal.
- **Versi 1 = 2 minggu, launch Senin 14 Desember 2026.** Isinya: blend 2 orang, skor + 3 sub-skor (Vibe nyusul di v1.1), 4 rak rekomendasi, 7 animasi 3D, profil publik + Ruang Ganti (PFP, dekorasi, skin karakter), reveal sinematik, dan kartu share dalam 3 ukuran. Produknya global dari hari pertama: UI bahasa Inggris, bahasa lain menyusul lewat terjemahan. Lobi (ruang nongkrong ala Hotel Hideaway) nyusul seminggu setelahnya sebagai fitur sampingan.

## Global dari hari pertama

MovieBlend dibikin buat pengguna Letterboxd di semua negara. Semua yang tergantung lokasi diambil dari negara masing-masing pengguna, nggak dikunci ke satu negara.

| Hal | Cara kerjanya | Pegang |
| --- | --- | --- |
| Negara | Dideteksi dari browser (locale + zona waktu), bisa diganti di pengaturan. Dipakai buat tanggal rilis, platform streaming, dan format tanggal | A |
| Bahasa | UI bahasa Inggris dulu. Bahasa lain lewat i18n (misal next-intl); urutannya ditentukan dari negara asal pengguna terbanyak setelah launch | B |
| Sinopsis & judul | Sinopsis pakai bahasa pengguna kalau ada di TMDB, kalau nggak ada pakai Inggris. Judul tetap ikut Letterboxd | A |
| Blend beda negara | Coming Soon nampilin dua tanggal rilis. Movie Night cuma nampilin platform yang ada di dua negara. Ajakan nonton bareng nampilin jam di zona waktu masing-masing | A + B |
| Privasi | Pakai standar yang ketat (misal GDPR buat pengguna Eropa): kebijakan privasi jelas, hapus data kapan aja, nggak jual data | A |
| Launch | Komunitas film global: X (Film Twitter), TikTok/Reels, Reddit, Product Hunt | B |

**Nama resmi di produk.** EN jadi default, ID terjemahannya. Versi lengkap dengan key i18n ada di docs/naming.md.

| Hal | EN | ID |
| --- | --- | --- |
| Tier skor (90–100 · 75–89 · 55–74 · 35–54 · 0–34) | Cinephile Duo, atau Cinephile Couple kalau mode Partner · Popcorn Buddies · Movie Pals · Wrong Theater · Walkout | Duo Sinefil, atau Couple Sinefil kalau mode Pasangan · Sobat Popcorn · Temen Nobar · Salah Studio · Bubar Jalan |
| Mode hubungan | Bestie · Partner · Rival · Family | Bestie · Pasangan · Rival · Keluarga |
| Rak rekomendasi | Watch Together Tonight · One Has Seen It · Coming Soon · Seen Together | Tonton Bareng Malam Ini · Satu Udah, Satu Belum · Segera Tayang · Udah Ditonton Berdua |
| Badge film bareng | In Sync · Biggest Fight · Telepathy | Paling Kompak · Paling Berantem · Telepati |
| Fitur lain | Ticket Stub · Movie Night · Living Blend · Group Blend | Tiket Kenangan · Malam Nonton · Blend Hidup · Tongkrongan Blend |
| Persona | A24 Devotee · Ghibli Guardian · Horror Gremlin · Festival Duo | Si Paling A24 · Penjaga Ghibli · Gremlin Horor · Duo Festival |
| Identitas | Wardrobe · Decoration · Backdrop · Aura · Duo Set · Taste Unlocks | Ruang Ganti · Dekorasi · Latar · Aura · Set Duo · Item Selera |
| Lobi | Lobby · Invite to Blend · Mutuals · Ask to chat · Film Shelf | Lobi · Ajak Blend · Mutual · Ajak ngobrol · Rak Film |

## Alur pengalaman

Dari A bikin blend sampai hasilnya dibagikan, nggak ada data siapa pun yang dibuka sebelum B bilang setuju.

[embedded content: alur blend · dari undangan sampai share]

A cuma butuh sekitar 1 menit buat nyiapin. B cukup klik link, pilih mode, sambungin, setuju, dan reveal langsung jalan buat dua-duanya.

## Sambung ke Letterboxd

Pakai dua jalur resmi yang Letterboxd sendiri sediain: RSS publik buat yang mau cepet, dan file export ZIP buat yang mau akurat. Jangan scraping halaman profil.

Kenapa: Letterboxd bilang data akun bisa diambil lewat fasilitas import/export dan RSS yang ada di tiap profil ([Letterboxd API](https://letterboxd.com/api-beta/)). Ketentuan mereka juga melarang bikin indeks dari sebagian besar konten tanpa izin tertulis ([Terms](https://letterboxd.com/terms)). Salah satu pembuat tool pihak ketiga nyatet, sejak Desember 2025 Letterboxd melarang scraper dan pasang pengaman ([letterboxd-export](https://git.aaronmanning.net/aaronmanning/letterboxd-export/src/branch/master/README.md)).

| Jalur | Cara buat pengguna | Data yang didapat | Plus | Minus |
| --- | --- | --- | --- | --- |
| **Cepat** (default) | Tempel username atau link profil | RSS `letterboxd.com/<username>/rss/`: sekitar 50 entri diary terbaru, rating, tanggal nonton, TMDB ID ([contoh](https://apify.com/ninhothedev/letterboxd-scraper), [blog](https://chocolat5-com.pages.dev/tips/display-latest-movies-using-letterboxd-rss)) | Jadi dalam 5 detik | Cuma 50 tontonan terakhir. Diary privat nggak kebaca |
| **Akurat** | Settings → Data → Export your data, lalu drop ZIP-nya ke MovieBlend | Semua CSV: watched, ratings, diary, watchlist, likes ([daftar file](https://github.com/Tetrax-10/letterboxd-csv-imdb-tmdb-mapper)) | Lengkap, sesuai aturan, bisa diproses 100% di browser | CSV nggak bawa TMDB ID, jadi dicocokkan lewat judul + tahun ([TMDB forum](https://www.themoviedb.org/talk/5cfe56afc3a36801a71ebb7a)) |
| **Nanti** | Login Letterboxd beneran | Lewat API resmi | Paling mulus | Saat ini kategori kita belum diterima |

**Alur yang disarankan:** mulai dari jalur Cepat biar orang langsung dapet angka. Habis itu munculin ajakan "Naikin akurasi" buat upload ZIP; skornya dapet badge *Akurasi tinggi*.

**Persetujuan dua arah (wajib):**

1. A bikin blend, dapet link undangan yang berlaku 7 hari.
2. B buka link, lihat siapa yang ngajak, pilih mode hubungan, sambungin Letterboxd-nya sendiri, lalu klik **Setuju nge-blend**.
3. Sebelum B setuju, nggak ada data A yang keliatan sama B, dan sebaliknya.
4. Masing-masing bisa hapus blend kapan aja. Data turunannya ikut kehapus.
5. Nggak ada fitur "blend profil orang" tanpa orangnya ikut setuju.

**Verifikasi pemilik profil (buat jalur Cepat):** jalur ZIP udah otomatis terbukti, karena cuma pemilik akun yang bisa export. Buat jalur username, minta pengguna bikin list kosong di Letterboxd berjudul kode unik (misal `MB-7K2Q`). RSS profil juga memuat list terbaru, jadi kodenya kebaca tanpa scraping. Setelah itu list boleh dihapus. Ini perlu dites dulu di hari 2–3.

## Mesin kecocokan: dari mana angka persennya

Persen akhirnya gabungan dari 4 sub-skor, terus dikalibrasi biar rasanya kayak Spotify Blend: kebanyakan pasangan dapet 40–80%, dan cuma yang beneran kembar yang tembus 90%.

| Sub-skor | Yang diukur | Bobot awal | Contoh kalimat di hasil |
| --- | --- | --- | --- |
| **R — Rating** | Seberapa mirip cara kalian ngasih bintang di film yang sama-sama ditonton | 0,35 | "Kalian sama-sama ngasih 5 bintang ke Past Lives" |
| **O — Irisan langka** | Film yang sama-sama ditonton, film yang jarang ditonton orang nilainya lebih gede | 0,20 | "Film ini cuma punya beberapa ratus vote di TMDB, dan kalian berdua udah nonton" |
| **D — DNA selera** | Kemiripan genre, sutradara, dekade, negara, bahasa, dan kata kunci yang kalian suka | 0,30 | "Kalian ketemu di horor Asia 2010-an" |
| **V — Vibe** | Kemiripan "rasa" film favorit dari sinopsis + kata kunci (embedding teks) | 0,15 | "Dua-duanya suka film yang pelan dan sedih" |

Rumus utama (σ = fungsi sigmoid, k dan c dikalibrasi):

```latex
S = 100\cdot\sigma\!\left(k\,\big(w_R R + w_O O + w_D D + w_V V - c\big)\right)
```

Rating, pakai korelasi Pearson yang ditarik ke tengah kalau film barengnya sedikit (n = jumlah film yang dirating berdua):

```latex
R = 0.5 + \frac{\rho_{AB}}{2}\cdot\frac{n}{n+10}
```

Irisan langka, pakai Jaccard berbobot (v\_f = jumlah vote film di TMDB):

```latex
O = \frac{\sum_{f \in A \cap B} \mathrm{idf}(f)}{\sum_{f \in A \cup B} \mathrm{idf}(f)}, \qquad \mathrm{idf}(f) = 1 + \ln\frac{v_{max}}{1 + v_f}
```

DNA selera, pakai cosine dari vektor fitur yang dibobot rating relatif tiap orang:

```latex
D = \cos(\vec d_A, \vec d_B), \qquad \vec d_U = \sum_f \big(r_{Uf} - \bar r_U\big)\,\vec x_f
```

**Aturan biar angkanya masuk akal**

- **Bobot adaptif.** Kalau film yang dirating berdua kurang dari 10, bobot R turun jadi 0,15 dan D naik jadi 0,45.
- **Label keyakinan.** Tinggi / Sedang / Rendah, tergantung jumlah data. Jalur ZIP hampir selalu Tinggi.
- **Uji waras.** A vs A harus 97–99%. Dua profil acak sekitar 40–50%.
- **Set kalibrasi.** Kumpulin 20 pasangan teman, minta mereka nilai sendiri "seberapa cocok" 1–10, lalu atur k dan c sampai urutan versi mesin sama dengan urutan versi manusia.
- **Tiga alasan selalu tampil.** Satu alasan cocok, satu alasan beda, satu fakta lucu. Angka tanpa alasan kerasa kayak asal.

**Mesinnya apa:** semua bisa ditulis di TypeScript (Next.js). Vektor V disimpan di Supabase pgvector, dihitung sekali per film lalu di-cache. V nyusul setelah launch, supaya 2 minggu pertama fokus ke Ruang Ganti dan reveal. Tiga sub-skor lainnya udah cukup buat angka yang meyakinkan.

## Rekomendasi: 4 rak film

Berapa pun skornya, hasilnya selalu ditutup 4 rak film. Spesifikasi teknisnya ada di docs/recs.md, dan urutan rak dihitung togetherScore() di lib/recs/together.ts. Skor rendah tetep dapet rekomendasi, malah lebih seru karena jadi "jembatan" selera kalian.

| Rak | Isinya | Cara milih | Label di kartu |
| --- | --- | --- | --- |
| **Tonton Bareng Malam Ini** | Film yang belum ditonton dua-duanya | Kandidat dari rekomendasi TMDB untuk 20 film rating tertinggi masing-masing + film dari genre/sutradara yang kalian sama-sama suka. Skor = 0,6 × prediksi terendah + 0,4 × rata-rata prediksi, biar nggak ada yang tersiksa | "Cocok buat A 92%, B 87%" |
| **Satu Udah, Satu Belum** | Film yang A kasih ≥ 4 bintang, B belum nonton, dan cocok sama DNA B (dan sebaliknya) | Prediksi rating B dari vektor D | "A wajib nunjukin ini ke B" |
| **Segera Tayang** | Film yang rilis setelah hari ini di negara masing-masing (bioskop dulu, lalu streaming) | TMDB upcoming + tanggal rilis per negara pengguna, lalu diranking pakai model yang sama. Kalau A dan B beda negara, tampil dua tanggal | "Tayang 14 Feb — Ingetin kami" |
| **Udah Kalian Tonton Berdua** | Irisan film yang udah ditonton berdua | Ditampilin rating A dan B berdampingan | "Paling kompak", "Paling berantem", "Telepati" |

**Isi tiap kartu film (wajib lengkap)**

- Poster dari CDN gambar TMDB, sinopsis 2–3 baris (bahasa pengguna kalau ada, kalau nggak ada pakai Inggris), durasi, sutradara.
- Judul + tahun. Buat film yang pernah di-log, pakai judul persis dari RSS/CSV Letterboxd. Buat film lain, pakai judul TMDB bahasa Inggris, karena daftar film Letterboxd memang bersumber dari TMDB ([Wikipedia](https://www.Wikipedia.com/wiki/Letterboxd)). Jadi hasilnya hampir selalu sama.
- Tombol **Buka di Letterboxd** ke `letterboxd.com/tmdb/<id>`. Letterboxd punya rute ini sendiri buat nyari film dari ID TMDB ([contoh](https://letterboxd.com/tmdb/916590)).
- Chip "Streaming di Netflix / Prime" sesuai negara masing-masing, dari data watch providers TMDB. Data ini dari JustWatch dan wajib dikasih atribusi JustWatch ([TMDB docs](https://developer.themoviedb.org/reference/tv-season-watch-providers)).
- Satu kalimat "kenapa cocok" yang diambil dari sub-skor.

**Momen spesial di rak "Udah Kalian Tonton Berdua"**

- **Paling kompak:** film dengan bintang yang persis sama.
- **Paling berantem:** selisih bintang paling gede, misalnya "A ★★★★★ vs B ★½".
- **Telepati:** film yang kalian tonton di minggu yang sama tanpa janjian (dari tanggal diary).

## Identitas: PFP, dekorasi, dan karakter 3D

MovieBlend punya dua sisi: **Blend** buat ngitung kecocokan, dan **Identitas** berupa profil yang bisa didandanin. Konsepnya gabungan avatar decoration Discord dan profil Bitmoji 3D Snapchat. Bedanya, semua item bertema film, dan sebagian cuma bisa didapet dari selera film kamu sendiri.

[embedded content: mockup profil publik · 7 bagian yang bisa diatur]

Bagian dengan warna yang sama (skin, aura, bingkai PFP) = item dari Ruang Ganti. Bingkai di PFP (5) dan aura di karakter (3) itu satu item yang sama.

**Lima lapisan profil**

| Lapisan | Apa itu | Mirip apa | Contoh di MovieBlend |
| --- | --- | --- | --- |
| 1. Latar | Pemandangan di belakang karakter | Background profil Snapchat | Barisan kursi bioskop, layar drive-in, marquee neon |
| 2. Karakter 3D | Badan utuh + pose | Bitmoji 3D | Pose mikir sambil megang dagu, pose megang popcorn |
| 3. Skin | Rambut, outfit, aksesori, aura | Baju Bitmoji | Hoodie gelap, topi sutradara, kacamata 3D |
| 4. PFP | Foto bulat | Foto profil Discord/Snapchat | Foto upload sendiri, atau headshot otomatis dari karakter 3D |
| 5. Dekorasi | Bingkai animasi yang nempel di PFP | Avatar decoration Discord | Bingkai pita film muter, tiket robek, lampu marquee |

**Satu item, dua wujud (ini pembeda utamanya)**

Tiap dekorasi punya wujud 2D buat PFP dan wujud 3D buat karakter. Pasang sekali, dua-duanya ikut berubah.

- **Pita Film:** di PFP jadi bingkai pita film yang muter; di karakter jadi pita film yang melayang ngelilingin badan.
- **Popcorn Tumpah:** di PFP jadi bingkai popcorn berhamburan; di karakter jadi ember popcorn di tangan.
- **Lampu Marquee:** di PFP jadi bingkai bohlam kedip; di karakter jadi papan nama bercahaya di atas kepala.

**Cara dapet item**

| Sumber | Cara dapet | Contoh | Versi |
| --- | --- | --- | --- |
| Starter | Gratis pas daftar | 6 rambut, 6 outfit, 4 latar, 4 dekorasi | v1 |
| Selera film | Otomatis dari data Letterboxd kamu | 50 film horor → hoodie Horror Gremlin. 100 film bintang 4+ → kacamata Critic Eye. 10 film seminggu → mata panda Marathoner. Film dari 5 dekade → jam pasir Time Traveler | v1 |
| Set Duo | Didapet berdua setelah blend ≥ 75% | Bingkai Tiket Robek: A dapet sobekan kiri, B sobekan kanan. Waktu PFP kalian sejajar di halaman hasil, jadi satu tiket utuh | v1.1 |
| Musiman | Rilis terbatas ikut kalender film | Halloween, musim penghargaan, Wrapped akhir tahun | v1.1 |
| Toko | Beli kosmetik | Dekorasi & latar premium | v2, setelah urusan izin TMDB beres |

**Item tampil di mana aja**

- **Profil publik** (misal `movieblend.app/@username`): latar + karakter berpose + PFP berdekorasi + top 4 film + persona + badge + tombol **Blend with me**. Tiap profil yang dibagi jadi pintu masuk undangan.
- **Reveal blend:** dua karakter masuk pakai skin dan aura masing-masing.
- **Kartu share:** PFP berdekorasi di tiket kenangan, karakter berpose di story.
- **Halaman undangan:** B lihat karakter dan PFP A sebelum setuju. Data film A tetap tersembunyi.

**Ruang Ganti (Wardrobe)**

- Dibuka dari ikon gantungan baju di profil.
- Preview 3D yang bisa diputer, dengan tab Rambut · Outfit · Aksesori · Aura · Pose · Latar · PFP · Dekorasi.
- Item yang masih kekunci tampil dengan gembok + syaratnya, misalnya "Nonton 12 film horor lagi".
- Tiap item punya kartu info: nama, kelangkaan, dan tanggal didapet.
- Tombol **Bikin PFP dari karakter** buat render headshot karakter jadi PFP.
- Bisa nyimpen sampai 3 set outfit buat ganti cepet.

**Cara bikinnya**

- Dekorasi 2D = gambar animasi (APNG, WebP animasi, atau Lottie) seukuran sekitar 1,2× PFP, ditumpuk di atas PFP bulat. Ada versi diam buat mode hemat gerak.
- Item 3D = file GLB kecil yang ditempel ke soket di rig: kepala, wajah, punggung, tangan kiri, tangan kanan, kaki, dan aura.
- Satu item di database nyimpen dua wujud sekaligus. Kontraknya ada di Prompt pack.
- Semua desain original. Jangan niru dekorasi Discord, Bitmoji Snapchat, atau kostum karakter film terkenal.

## Animasi 3D: dua karakter ketemu

Karakternya dibikin sendiri di Blender, nggak pakai layanan avatar. Ready Player Me, yang dulu jadi pilihan standar, udah tutup 31 Januari 2026 setelah dibeli Netflix ([TechCrunch](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/)).

**Sistem karakter "Kru MovieBlend"**

- Satu badan chibi bergaya, sekitar 6–8 ribu poligon biar enteng di HP. Semua karakter pakai satu kerangka (rig) yang sama, jadi animasi berdua bisa pas sinkron.
- Kustomisasi v1: 6 rambut, 6 outfit, 4 warna kulit, 6 aksesori (kacamata 3D, topi sutradara, syal, headphone, kamera, popcorn).
- **Warna selera:** tiap orang dapet satu warna tanda tangan, diambil dari warna dominan poster film rating tertingginya. Warna ini nempel di outfit dan jadi gradasi di kartu share.
- Outfit bisa disaranin dari persona (penggemar horor dapet hoodie gelap, romansa dapet cardigan). Jangan niru kostum karakter film terkenal.
- Animasi dasar (diam, jalan, duduk) boleh pakai Mixamo. Mixamo bisa dipakai bebas royalti di proyek komersial selama ditanam di produk, bukan dijual sebagai file ([Adobe Community](https://community.adobe.com/t5/mixamo-discussions/mixamo-characters-for-commercial-games/m-p/11815020)). Animasi interaksi berdua dibikin sendiri di Blender.
- Animasi berdua dibuat dalam satu adegan Blender berisi dua rig, lalu diekspor jadi dua klip yang panjang dan titik awalnya sama. Di web tinggal diputar barengan.
- Di browser: React Three Fiber + drei, file GLB dikompres. HP lemah atau mode hemat gerak otomatis dapet video yang udah dirender.

**Momen ketemu: tier skor × mode hubungan**

Mode dipilih masing-masing waktu gabung. Kalau pilihan A dan B beda, pakai **Bestie**. Animasi cium cuma muncul kalau dua-duanya milih **Pasangan**, dan maksimal cium pipi.

| Skor | Nama tier | Bestie | Pasangan | Rival | Keluarga |
| --- | --- | --- | --- | --- | --- |
| 90–100 | Cinephile Duo · mode Pasangan: Cinephile Couple | Pelukan sambil loncat | Pelukan + cium pipi, hujan sobekan tiket | Hormat, lalu pelukan | Pelukan + tepuk punggung |
| 75–89 | Popcorn Buddies | Tos tinggi + bagi popcorn | Gandengan masuk studio | Fist bump | Rangkulan |
| 55–74 | Movie Pals | Fist bump | Senderan bahu di kursi bioskop | Salaman erat | Salaman |
| 35–54 | Wrong Theater | Salaman canggung, terus ketawa | Bagi satu headphone | Adu panco | Salaman |
| 0–34 | Walkout | Perang popcorn | Rebutan remote, terus pelukan | Duel tatapan ala western | Rebutan remote |

Versi ID: Duo Sinefil / Couple Sinefil, Sobat Popcorn, Temen Nobar, Salah Studio, Bubar Jalan. Label di layar dan kartu share selalu keluar dari `tierLabelKey(score, relationship)`; skor dibulatkan dulu, jadi angka yang tampil dan tier-nya selalu sama.

**Set animasi v1 (7 klip):** pelukan, tos tinggi + popcorn, fist bump, salaman, perang popcorn, cium pipi, senderan bahu. Sel lain di tabel sementara pakai klip terdekat, lalu ditambah setelah launch.

## Fitur premium & arah desain

Kesan mahal datang dari tiga hal: momen reveal yang dikoreografi, tipografi yang tenang, dan detail kecil yang konsisten. Jumlah fitur nggak ngaruh.

**Arah desain "Midnight Premiere"**

- **Warna:** latar arang hampir hitam, teks putih gading, satu aksen per orang (warna selera). Gradasi blend = warna A melebur ke warna B, mirip sampul Spotify Blend.
- **Huruf:** serif display buat judul dan angka besar (misal Instrument Serif atau Fraunces), monospace buat data ala tiket bioskop.
- **Tekstur:** grain film halus, letterbox hitam atas-bawah yang menutup waktu masuk reveal, kedip proyektor tipis.
- **Gerak:** pelan dan berat, kayak kamera dolly. Nggak ada yang mantul-mantul murahan.
- **Suara (opsional):** klik proyektor, dengung lampu bioskop. Default mati, nyala dengan satu ketukan.

**Daftar fitur premium**

| Fitur | Pengalamannya | Versi |
| --- | --- | --- |
| Reveal sinematik 12 detik | Lampu meredup → hitungan mundur ala pita film 3-2-1 → dua karakter jalan masuk → angka berputar kayak penghitung tiket → animasi ketemu | v1 |
| Persona film | Tiap orang dapet persona ("Si Paling A24", "Penjaga Ghibli", "Gremlin Horor") + persona duo ("Duo Festival") | v1 |
| Kompak vs Berantem | Film dengan rating paling sama dan paling beda, ditampilin kayak poster versus | v1 |
| Telepati | "Kalian nonton Perfect Days di minggu yang sama tanpa janjian" | v1 |
| Tiket kenangan | Kartu PNG berbentuk tiket bioskop: nomor kursi = skor, barcode = QR ke hasil blend | v1 |
| Peta selera | Radar genre, garis dekade, peta negara asal film, dua warna bertumpuk | v1 |
| Blend Reel | Video 10 detik dari reveal buat IG story | v1.1 |
| Malam Nonton | Filter durasi, mood, platform; tombol kirim ke chat (WhatsApp, iMessage, DM) berisi 3 pilihan film | v1.1 |
| Blend hidup | Sinkron ulang bulanan: "Kecocokan kalian naik 4% bulan ini" | v1.1 |
| Tongkrongan Blend | Blend 3–6 orang, karakter foto bareng di kursi bioskop | v2 |

**Detail kecil yang bikin beda:** skeleton loading berbentuk poster, getar halus di HP waktu angka berhenti, mode hemat gerak buat yang sensitif animasi, dan halaman 404 berupa layar bioskop "Film tidak ditemukan".

## Brand & logo

Logo resmi MovieBlend adalah monogram "mb" yang membentuk segitiga mirip tombol play, dengan gradasi oranye → magenta → ungu → teal, ditambah wordmark huruf kecil "movieblend". Gradasinya pas banget sama konsep blend: oranye itu sisi orang A, teal sisi orang B.

Dua file di `public/brand/` itu gambar asli yang dikirim, nggak diedit sama sekali. Latarnya arang `#212830`, sama persis dengan latar web, jadi logonya nyatu tanpa kotak keliatan. Tanda bintang Gemini kecil di pojok kanan bawah masih ada di file, tapi nggak pernah ditampilkan karena logo selalu dipotong ke kotaknya.

| File di `public/brand/` | Isi | Kotak logo buat crop (x1, y1 → x2, y2) |
| --- | --- | --- |
| `movieblend-logo.png` | Monogram + wordmark, 1792 × 2400 | 247, 649 → 1555, 1641 |
| `movieblend-mark.png` | Monogram aja, 1792 × 2400 | 287, 673 → 1503, 1644 |

| Warna | Hex | Peran |
| --- | --- | --- |
| Arang | `#212830` | Latar utama |
| Gading | `#F0EFED` | Teks utama, "movie" di wordmark |
| Abu wordmark | `#B7BBC2` | "blend" di wordmark, teks sekunder |
| Oranye | `#ED7524` | Ujung kiri gradasi, sisi orang A |
| Merah | `#E9462E` | Gradasi |
| Magenta | `#A12A7B` | Gradasi |
| Ungu | `#663698` | Gradasi |
| Biru | `#2C5C8B` | Gradasi |
| Teal | `#198294` | Ujung kanan gradasi, sisi orang B |

**Aturan pakai**

- File aslinya jangan diedit, ditimpa, atau digambar ulang. Di web tampilkan pakai crop (CSS `object-position` atau `sharp` waktu build).
- Favicon, apple-touch-icon, ikon PWA 192/512, dan OG image diturunin dari `movieblend-mark.png` lewat script crop + resize. Yang di-commit script-nya.
- Gradasi warna-warni itu milik logo dan momen blend (skor, reveal, kartu share). UI sehari-hari tetap tenang: arang + gading + satu aksen.
- Kalau dua pengguna udah punya warna selera, kartu share pakai warna mereka. Kalau belum, pakai gradasi logo.
- Logo selalu di atas arang. Di latar terang, taruh di dalam kotak arang bersudut bulat.
- Jangan diwarnain ulang, diputer, dikasih efek, atau wordmark-nya diketik ulang pakai font lain.
- Ruang kosong di sekeliling logo minimal setinggi lubang huruf "b". Ukuran monogram minimal 24 px.
- Di atas poster atau foto, kasih lapisan gelap dulu.

**Di repo:** dua PNG asli ada di `public/brand/`, dan isi section ini ada di `docs/brand.md` (di-@import dari CLAUDE.md, jadi Claude Code baca tiap sesi).

## Share ke IG, X, WA, atau download PNG

Satu tombol **Bagikan**. Di HP, tombol ini buka menu share bawaan sambil bawa file gambarnya; kalau browser nggak dukung, otomatis jadi download ([web.dev](https://web.dev/patterns/files/share-files)).

| Format | Ukuran | Isi | Cara kirim |
| --- | --- | --- | --- |
| Story IG | 1080 × 1920 PNG | Dua karakter + skor besar + persona duo + 3 poster rekomendasi | Menu share HP → Instagram → Story |
| Blend Reel (v1.1) | 1080 × 1920 MP4, 10 detik | Potongan reveal: karakter ketemu, angka berputar | Menu share HP atau download |
| Post / feed | 1080 × 1350 PNG | Tiket kenangan + Kompak vs Berantem | Menu share atau download |
| X | 1200 × 675 PNG + link | Skor + gradasi blend + satu kalimat lucu | Tombol "Post ke X" dengan teks terisi |
| WA | Link + preview otomatis | Preview link menampilkan kartu skor | Tombol "Kirim ke WA" dengan teks terisi |
| Download | PNG resolusi 2× | Semua format di atas | Tombol download |

**Catatan teknis**

- Kartu digambar di server dari template (`next/og`), jadi hasilnya identik di semua HP. Pose 3D diambil dari render diam karakter.
- Preview link (OG image) dibikin otomatis per blend, jadi link yang dikirim ke WA atau X langsung keliatan cakep.
- Sebelum share, ada saklar privasi: "Sembunyikan rating detail" dan "Sembunyikan username".
- Logo TMDB dan teks atribusinya ada di halaman "Tentang". Kalau kartu memuat info tempat streaming, tulis "Data streaming: JustWatch".

## Lobi: ruang nongkrong (fitur sampingan)

Lobi itu ruangan isometrik ala Hotel Hideaway: karakter 3D kamu bisa jalan-jalan, ketemu orang lain, terus ngobrol atau saling follow. Tujuannya cuma satu: nemuin orang baru buat di-blend. Blend tetap fitur utama, jadi Lobi rilis seminggu setelah launch dan semua jalannya balik ke tombol **Ajak Blend**.

[embedded content: alur Lobi · 4 aksi, semua balik ke Blend]

Garis putus-putus = jalan balik: dari profil, mutual, atau chat, orang selalu bisa langsung ngajak Blend.

**Ruangan di versi pertama (4)**

| Ruang | Suasananya | Gunanya |
| --- | --- | --- |
| Lobi Utama | Lobi bioskop klasik: karpet merah, loket tiket, poster | Tempat muncul pertama kali. Ada papan "Blend paling tinggi minggu ini" |
| Ruang Trailer | Studio kecil dengan layar | Nonton trailer bareng, play/pause sinkron. Trailer dari data video TMDB |
| Lounge Genre | Pojok tematik yang ganti tiap minggu (Horor, Romansa, Animasi, Festival) | Ketemu orang yang seleranya mirip |
| Studio Duo | Ruang privat buat dua orang yang udah nge-blend | Pajang Set Duo, milih film buat Movie Night |

**Yang bisa dilakuin**

- **Jalan & gaya:** tap lantai, karakter jalan ke sana. Bisa duduk di kursi bioskop dan pakai emote (lambai, tos, lempar popcorn).
- **Tap orang lain** buat buka kartu profil mini: PFP + dekorasi, nama, persona, top 4, badge, dan "Perkiraan cocok \~78%". Angka perkiraan ini cuma dari data publik (top 4 + persona); angka aslinya cuma keluar lewat Blend.
- **Aksi di kartu, urut dari yang paling penting:**
  1. **Ajak Blend** — tombol paling besar.
  2. **Ikuti** — jadi **Mutual** kalau dua-duanya saling ikut.
  3. **Ajak ngobrol** — chat privat baru kebuka setelah orangnya nerima.
  4. **Lihat profil + Rak Film** — Rak Film itu koleksi film orangnya (diary, rating, top 4, watchlist) yang dipajang kayak rak poster. Pemiliknya yang milih: publik, mutual aja, atau privat.
- **Chat di ruangan:** gelembung pendek di atas kepala, otomatis difilter.

**Aturan main & keamanan**

- Masuk Lobi itu pilihan. Saklar "Tampilkan aku di Lobi" default-nya mati.
- Pengguna di bawah 18 tahun cuma bisa pakai emote + Ajak Blend. Mereka nggak bisa chat sama orang asing, dan Rak Film-nya otomatis privat.
- Ada blokir, lapor, dan mute di semua kartu. Kalau satu akun dapet banyak laporan, otomatis di-mute sementara, lalu masuk antrean moderasi.
- Filter kata kasar multi-bahasa, batas kirim pesan, dan chat v1.1 nggak bisa kirim foto atau file.
- Lokasi asli pengguna nggak pernah ditampilin.

**Teknis singkat**

- Tampilan isometrik pakai React Three Fiber dengan kamera ortografik. Karakternya file GLB yang sama dari Ruang Ganti, ruangannya low-poly.
- Kehadiran dan posisi lewat Supabase Realtime (Presence + Broadcast). Satu ruang dipecah jadi beberapa instance, masing-masing maksimal sekitar 30 orang.
- Posisi dikirim tiap sekitar 100 ms dan dihaluskan di HP. Karakter yang jauh dirender lebih sederhana biar HP tetap enteng.
- Follow, ajakan ngobrol, chat, dan laporan lewat API server yang ada rate limit-nya. Client nggak bisa nentuin sendiri siapa mutual siapa.

**Biar Lobi nggak nyedot fokus**

- Lobi rilis di minggu ke-3, setelah Blend launch, dan bisa dimatiin pakai feature flag.
- Angka utama yang dipantau: berapa persen kunjungan Lobi berakhir jadi Blend. Kalau rendah, Lobi yang dibenerin, bukan Blend yang dikorbankan.

## Stack & arsitektur

Satu aplikasi Next.js + Supabase. Bagian berat 3D jalan di HP pengguna, bagian berat data jalan di server.

[embedded content: arsitektur MovieBlend · siapa pegang apa]

Warna kotak = siapa yang pegang. Letterboxd RSS abu-abu karena itu sumber luar yang cuma dibaca.

| Bagian | Pilihan | Kenapa |
| --- | --- | --- |
| Web | Next.js (App Router) + TypeScript + Tailwind + next-intl | Satu repo buat halaman dan API, siap multi-bahasa |
| 3D | React Three Fiber + drei, GLB terkompres | Model dari Blender langsung jalan di browser; dipakai juga di Lobi |
| Data | Supabase: Postgres + RLS, pgvector, Storage | Profil, cache film, inventori, gambar kartu |
| Realtime (Lobi) | Supabase Realtime: Presence + Broadcast | Posisi dan kehadiran tanpa bikin server game sendiri |
| Film | TMDB API | Poster, sinopsis, rekomendasi, tanggal rilis per negara, platform streaming, video trailer |
| Kartu share | `next/og` (ImageResponse) | Gambar identik di semua HP, plus preview link |
| Pembayaran | Paddle atau Polar (Merchant of Record) | Stripe akun Indonesia belum bisa terima transaksi internasional; MoR ngurus pembayaran dan pajak global |
| Anti-bot & pantau error | Cloudflare Turnstile, Sentry | Lindungin daftar/undangan/chat, ketahuan kalau ada yang aneh |
| Embedding (V) | Model embedding teks, dihitung sekali per film | Nyusul setelah launch |
| Hosting | Vercel + Supabase | Cukup buat launch; naik paket kalau rame |

## Keamanan & fitur berbayar

Nggak ada sistem yang 100% nggak bisa dibobol. Targetnya dua: nggak ada jalan pintas buat dapet item premium tanpa bayar, dan data orang nggak pernah bocor ke orang lain.

**Pembayaran.** Stripe akun Indonesia cuma bisa nerima IDR dan nggak dukung transaksi internasional ([Stripe](https://support.stripe.com/questions/supported-payment-methods-currencies-and-businesses-for-stripe-accounts-in-indonesia)). Jadi pakai Merchant of Record: [Polar](https://polar.sh/docs/merchant-of-record/supported-countries) bisa bayar ke penjual di Indonesia lewat Stripe Connect Express, dan [Paddle](https://developer.paddle.com/concepts/sell/supported-countries-locales) jualan ke 200+ negara sekaligus ngurus pajaknya. Dua-duanya perlu approval produk dulu. Fitur berbayar baru dinyalain setelah urusan izin komersial TMDB beres (lihat Risiko).

**Checklist keamanan (wajib lolos sebelum launch)**

- [ ] RLS nyala di semua tabel, default tolak. Ada tes otomatis yang nyoba baca data orang lain (IDOR) dan harus gagal.
- [ ] Hasil blend cuma bisa dibaca dua orang di dalamnya, plus versi publik yang mereka setujui buat dibagi.
- [ ] Service role key dan secret cuma di server. Repo di-scan buat secret yang bocor.
- [ ] Harga dan SKU cuma dari server; client cuma ngirim ID produk.
- [ ] Entitlement cuma ditulis webhook yang tanda tangannya diverifikasi. Webhook idempotent: event ID dicatat, kiriman ulang ditolak.
- [ ] Refund atau chargeback otomatis nyabut item.
- [ ] Pasang item lewat RPC yang ngecek inventori di server. Loadout dari client selalu divalidasi ulang.
- [ ] Aset premium disimpan di bucket privat dan dikirim pakai URL bertanda tangan yang cepat kedaluwarsa.
- [ ] Rate limit + Turnstile di daftar, bikin undangan, chat, dan lapor.
- [ ] Semua input divalidasi pakai zod. Header keamanan + CSP. Upload PFP dicek tipe dan ukurannya, data EXIF dibuang.
- [ ] Tiap PR lewat `/security-review` di Claude Code + scan dependency. Hari 12–13 ada satu sesi khusus "serang aplikasi sendiri".
- [ ] Log + alert buat error dan lonjakan yang aneh.

## Pembagian tugas yang adil

Bebannya dibagi rata, masing-masing 76 poin, dan dua-duanya pegang satu bagian yang "kelihatan" sama satu bagian yang berat. A = **Otak** (data, mesin, rekomendasi, pipeline share). B = **Wajah** (desain, 3D, reveal, halaman). Karena Blender ada di laptop lu, saran gua lu pegang B.

| Orang A — Otak | Poin | Orang B — Wajah | Poin |
| --- | --- | --- | --- |
| Import RSS + parser ZIP di browser | 8 | Design system Midnight Premiere + logo & aset brand | 6 |
| Pencocokan judul+tahun ke TMDB, cache film | 6 | Halaman hasil + alur undangan (layar) | 8 |
| Mesin skor R, O, D + kalibrasi + tier (V nyusul) | 10 | Karakter 3D: model, rig, soket item | 10 |
| 4 rak rekomendasi + Coming Soon per negara | 10 | 7 animasi berpasangan | 10 |
| Undangan, persetujuan, hapus data (backend) | 6 | Reveal sinematik 12 detik | 8 |
| Pipeline render kartu PNG + OG image + video | 6 | Template visual kartu share (6 format) | 4 |
| Analitik, deploy, monitoring | 4 | Landing page + i18n + launch global (X, TikTok, Reddit, Product Hunt) | 4 |
| Inventori item + aturan unlock dari data film | 8 | Ruang Ganti: preview 3D, tab, kartu item | 6 |
| Profil publik: API, upload PFP, render headshot | 4 | Item pertama: 4 dekorasi (2D + 3D), 4 latar, 6 item selera | 6 |
| Pembayaran & keamanan: entitlement, webhook, checklist keamanan | 6 | Item premium + halaman beli + tampilan item terkunci | 6 |
| Lobi server: realtime, follow/mutual, chat, moderasi | 8 | Lobi tampilan: ruang isometrik, jalan, kartu mini, Rak Film | 8 |
| **Total** | **76** | **Total** | **76** |

**Dikerjain berdua (di luar poin):** kontrak data di hari 1, set kalibrasi 20 pasangan teman, copywriting persona & alasan, QA di 5 HP berbeda, launch.

**Aturan biar tetep adil**

- Tiap orang jadi reviewer wajib buat PR orang lain. Nggak ada merge tanpa dilihat partner.
- Ada **kolam bersama** berisi tugas kecil (ikon, teks error, halaman 404, atribusi). Siapa yang kelar duluan, ambil dari sini.
- Tiap malam, 10 menit hitung ulang sisa poin. Kalau selisih lebih dari 8 poin, pindahin satu tugas.
- Nama di halaman "Tentang" ditulis sejajar: "Dibuat oleh A & B".

## Timeline ngebut: 2 minggu + 1 minggu Lobi

Mulai Selasa 1 Desember 2026. Launch v1 (Blend + Identitas) Senin 14 Desember, terus Lobi beta 15–21 Desember. Bisa secepat ini karena tiap orang jalanin 2–3 sesi Claude Code paralel; caranya ada di Prompt pack.

[embedded content: timeline ngebut · 14 hari + 1 minggu Lobi]

AI bisa bikin kodenya cepet, tapi ada tiga hal yang tetap butuh waktu manusia: bentuk dan gaya karakter 3D, kalibrasi bareng 20 pasangan teman, dan tes di HP beneran. Gerbang "Angka pertama masuk akal" sama "Lolos checklist keamanan" nggak boleh dilewatin. Kalau belum lolos, launch-nya yang digeser.

## Prompt pack: tinggal tempel

Urutannya: tempel `CLAUDE.md` dan `lib/types.ts` di hari 1, lalu jalanin prompt sesuai harinya di timeline. Tiap prompt minta rencana dulu, jadi kalian sempet koreksi sebelum Claude nulis kode.

**0. Mode ngebut Claude Max (baca dulu)**

- **Paralel:** tiap orang jalanin 2–3 sesi Claude Code sekaligus, masing-masing di git worktree sendiri; satu fitur, satu worktree ([worktrees](https://code.claude.com/docs/en/worktrees.md)). Contoh buat A: sesi 1 import, sesi 2 mesin skor, sesi 3 nulis test.
- **Memori proyek:** `CLAUDE.md` dibikin pendek, terus nge-import `docs/naming.md`, `docs/moments.md`, dan `docs/PROGRESS.md` pakai `@` ([memory](https://code.claude.com/docs/en/memory.md)). Aturan khusus per folder taruh di `.claude/rules/`. PROGRESS.md diupdate tiap tugas selesai, jadi sesi baru langsung nyambung walaupun proyeknya panjang.
- **Subagent:** bikin tiga: *reviewer* (baca diff, cari bug), *tester* (nulis test), *security* (cek RLS, IDOR, webhook) ([subagents](https://code.claude.com/docs/en/sub-agents.md)).
- **Hooks:** tiap Claude selesai ngedit file, lint + typecheck + test jalan otomatis ([hooks](https://code.claude.com/docs/en/hooks-guide.md)).
- **Skill sendiri:** `/ship` (lint, test, security review, update PROGRESS, commit) dan `/tier-check` (cari nama tier lama, hasilnya harus nol) ([skills](https://code.claude.com/docs/en/skills.md)).
- **Keamanan:** `/security-review` tiap PR, plus plugin security guidance yang ngecek tiap edit ([security guidance](https://code.claude.com/docs/en/security-guidance.md)).
- **3D:** pakai Blender MCP yang udah ada di laptop lu, biar Claude bisa nulis script Blender (export GLB, bikin soket, LOD) ([MCP](https://code.claude.com/docs/en/mcp.md)). Bentuk dan gaya karakter tetap B yang mutusin.
- **Kuota Max:** tetap ada batas pemakaian. Tugas berat (refactor besar, generate aset) jangan dijalanin barengan di semua sesi.
- **Prompt 0:** buat repo yang udah jalan, ganti nama tier pakai `PROMPT-0-ganti-tier.md` di movieblend-update.zip.

**1. `CLAUDE.md` (taruh di root repo)**

> Isi lengkap CLAUDE.md ada di file `CLAUDE.md` di root repo.

**2. Kontrak data `lib/types.ts`**

> Kontrak tipe dasar ada di `lib/types.ts`.

Lanjutan kontrak: Identitas, Lobi, dan Pembayaran (file yang sama):

> Tipe identitas, Lobi, dan pembayaran ada di `lib/types.ts`.

**2b. `lib/engine/tier.ts`** — satu-satunya sumber nama tier (versi lengkap + test ada di movieblend-update.zip):

> Helper tier ada di `lib/engine/tier.ts` (plus test-nya).

**3. Prompt Orang A**

```text
A1 — Import (hari 2–3)
Baca CLAUDE.md dan lib/types.ts. Bikin lib/import/: (1) fetchRss(username) yang baca letterboxd.com/<username>/rss/ dan ubah jadi Watch[] (ambil judul, tahun, rating, tanggal, tmdbId), cache 6 jam; (2) parseZip(file) yang jalan di browser, baca watched/ratings/diary/likes CSV, gabungin per film. Lalu lib/tmdb/match.ts yang cocokin judul+tahun ke TMDB search, simpan hasil ke tabel films. Target: >= 95% film dari ZIP contoh ketemu TMDB ID-nya; sisanya masuk daftar "perlu dicek". Kasih rencana dulu, tunggu aku setuju.
```

```text
A2 — Mesin skor + tier (hari 4–5)
Implementasikan lib/engine/score.ts sesuai rumus di docs/engine.md: R (Pearson + shrinkage n/(n+10)), O (Jaccard berbobot idf dari vote_count TMDB), D (cosine vektor genre/sutradara/dekade/negara/bahasa/keyword dibobot rating relatif), V opsional. Bobot adaptif kalau film bareng < 10. Kalibrasi sigmoid dengan k dan c dari config. Hasilkan BlendResult lengkap termasuk reasons. Tier pakai tierFor(score) dari lib/engine/tier.ts; label UI pakai tierLabelKey(score, relationship), jangan tulis nama tier langsung. Tulis test: A vs A >= 97, dua profil acak 35-55, dan snapshot untuk 3 pasangan contoh di fixtures/.
```

```text
A3 — Rekomendasi (hari 6–7)
Bikin lib/recs/ untuk 4 rak di BlendResult.shelves. Kandidat dari TMDB recommendations untuk 20 film rating tertinggi tiap orang + discover dari genre/sutradara bersama. Buang yang sudah ditonton. Skor = 0.6*min(predA,predB) + 0.4*mean. comingSoon pakai release dates di region masing-masing pengguna (bioskop dulu) dan rilis setelah hari ini; kalau A dan B beda region, isi byRegion untuk dua-duanya. Tiap Rec wajib punya poster, sinopsis (locale pengguna, fallback en-US), why, dan link letterboxd.com/tmdb/<id>. Providers per region pengguna dengan label JustWatch; Movie Night cuma pakai platform yang ada di dua region. Maks 12 per rak.
```

```text
A4 — Undangan & share (hari 8–11)
Bikin alur undangan di app/api/: create blend (link berlaku 7 hari), accept dengan pilihan relationship, decline, delete (hapus semua data turunan). Hitung blend hanya setelah accept. Lalu lib/share/render/: endpoint gambar next/og untuk 6 format di docs/share.md, plus OG image per blend. Test: pihak B tidak pernah menerima data A sebelum accept.
```

```text
A5 — Inventori, unlock, profil publik (hari 8–11)
Bikin lib/items/: katalog item (tabel items), inventori per user, dan evaluator unlock yang jalan tiap import RSS/ZIP. Aturan v1: genre:<g>:watched, rating4plus:count, decades:distinct, week:watched:max. Kalau target tercapai, masukin item ke inventori dengan acquiredAt; kirim progres ke UI buat teks "tinggal 12 lagi". Siapin hook Set Duo (dua pihak dapet item saat blend >= 75) tapi matiin lewat flag sampai v1.1. API GET /api/u/[username] cuma ngeluarin data publik: loadout, top 4, persona, badge, bukan riwayat tontonan. Upload PFP: crop bulat 512px ke Storage. Test pakai fixture ZIP.
```

```text
A6 — Pembayaran & keamanan (hari 10–13)
Bikin lib/billing/ pakai [Paddle atau Polar, pilih satu]. Checkout dibuat di server dari SKU di tabel products; client cuma kirim productId. Webhook: verifikasi tanda tangan, idempotent (simpan providerEventId, tolak duplikat), lalu tulis tabel entitlements pakai service role. Refund/chargeback -> status revoked + cabut item. Item premium cuma bisa dipasang lewat RPC equip_item yang ngecek inventori + entitlement. Aset premium di bucket privat dengan URL bertanda tangan 5 menit. Test wajib: client nggak bisa insert/update entitlements (RLS), webhook palsu ditolak, webhook dobel nggak bikin item dobel, IDOR ke blend orang lain gagal. Lalu jalankan /security-review dan beresin semua temuan. Semua fitur bayar di belakang flag BILLING_ENABLED=false sampai izin komersial TMDB beres.
```

```text
A7 — Lobi server (hari 15–21)
Bikin lib/lobby/server/: channel Supabase Realtime per room + instance (maks 30 orang). Presence buat siapa yang ada, Broadcast buat posisi (throttle 100 ms) dan emote. Follow/mutual, ChatRequest (pending/accepted/declined/blocked), chat 1-on-1, block, report lewat app/api dengan zod + rate limit. Filter kata kasar multi-bahasa; auto-mute sementara kalau laporan numpuk. Aturan umur: isAdult=false -> cuma emote + Ajak Blend, nggak bisa chat non-mutual, Rak Film privat. MiniProfileCard cuma data publik; estimatedMatch dari top 4 + persona aja. Semua di belakang flag LOBBY_ENABLED. Test: user yang diblokir nggak bisa kirim apa pun; user di bawah 18 nggak bisa buka chat dengan orang asing.
```

**4. Prompt Orang B**

```text
B1 — Design system (hari 1)
Baca CLAUDE.md. Bikin design system "Midnight Premiere": token warna (latar arang, teks gading, aksen per orang via CSS variable), serif display untuk angka besar, mono untuk data tiket, grain overlay, komponen PosterCard, TicketStub, ScoreDial, Chip, Sheet. Halaman /styleguide yang nampilin semua. Logo MovieBlend udah ada di public/brand/ (movieblend-logo.png, movieblend-mark.png; gambar asli, aturan & warna di docs/brand.md): pakai itu, jangan edit, timpa, atau gambar ulang. Tampilkan selalu dipotong ke kotak logo di docs/brand.md, jadi tanda bintang Gemini di pojok nggak pernah keliatan. Bikin script sharp yang nurunin favicon (app/icon.png), apple-touch-icon (app/apple-icon.png), ikon PWA 192/512, dan OG image dari movieblend-mark.png: crop + resize aja. Token warna dari palet logo di docs/brand.md: arang #212830 (sama dengan latar logo), gading #F0EFED, gradasi oranye #ED7524 -> teal #198294. Kasih 2 arah visual dulu dalam bentuk mockup yang nyatu sama logonya, aku pilih satu.
```

```text
B2 — Pipeline karakter 3D (hari 1–3)
Aku punya model chibi GLB dari Blender di public/models/ dengan satu rig bersama. Bikin three/Character.tsx (React Three Fiber + drei) yang bisa ganti rambut/outfit/aksesori lewat props, warnai outfit pakai signatureColor, dan putar klip animasi by name. Kompres GLB (meshopt/Draco), lazy load, dan fallback ke video MP4 kalau perangkat lemah atau prefers-reduced-motion. Target 60 fps di HP kelas menengah.
```

```text
B3 — Reveal & momen ketemu (hari 4–7)
Bikin three/Reveal.tsx: urutan 12 detik (lampu meredup, hitungan mundur pita film 3-2-1, dua karakter jalan masuk, angka skor berputar ala penghitung tiket, lalu klip interaksi sesuai tabel tier x relationship di docs/moments.md). Dua klip berpasangan diputar sinkron dari frame 0. Ada tombol lewati. Ambil snapshot PNG pose akhir buat kartu share.
```

```text
B4 — Halaman hasil & template share (hari 8–11)
Bikin app/[locale]/blend/[id]/page.tsx dari BlendResult: skor + keyakinan, 3 alasan, persona, peta selera, In Sync vs Biggest Fight, Telepathy, 4 rak film (poster, judul+tahun, sinopsis 2-3 baris, chip platform, tombol Buka di Letterboxd). Template kartu share untuk 6 format di docs/share.md. Tombol Bagikan pakai navigator.share dengan file, fallback download.
```

```text
B5 — Ruang Ganti & profil publik (hari 8–11)
Bikin app/[locale]/wardrobe: preview karakter 3D yang bisa diputer, tab Rambut/Outfit/Aksesori/Aura/Pose/Latar/PFP/Dekorasi. Item kekunci tampil pakai gembok + syarat dari Item.unlock dan progres dari API. Kartu info item: nama, kelangkaan, tanggal didapet. Komponen <AvatarWithDecoration> numpuk frame2d (sekitar 1.2x) di atas PFP bulat; versi diam kalau prefers-reduced-motion. Dekorasi yang dipasang juga muncul sebagai aura di karakter lewat mesh3d. Tombol "Bikin PFP dari karakter" render headshot 512px. Halaman app/[locale]/u/[username]: latar + karakter berpose + PFP berdekorasi + top 4 + persona + badge + tombol Blend with me. Semua desain item original.
```

```text
B6 — Item premium & halaman beli (hari 10–11)
Tampilan item premium di Ruang Ganti (badge premium, preview, gembok) dan halaman beli yang manggil checkout dari server (A6). Setelah balik dari checkout, ambil status dari server, jangan percaya parameter URL. Kalau BILLING_ENABLED=false, tombol beli disembunyikan. Semua teks lewat messages/en.json + id.json.
```

```text
B7 — Lobi tampilan (hari 15–21)
Bikin app/[locale]/lobby: ruang isometrik low-poly (Lobi Utama, Ruang Trailer, Lounge Genre, Studio Duo) pakai React Three Fiber kamera ortografik. Karakter GLB dari Ruang Ganti; tap lantai buat jalan (pathfinding grid), duduk, emote. Tap karakter lain -> kartu profil mini (PFP + dekorasi, persona, top 4, badge, perkiraan cocok) dengan urutan tombol: Ajak Blend (paling besar), Ikuti, Ajak ngobrol, Lihat profil + Rak Film. Rak Film nampilin poster kayak rak, ikut izin pemiliknya. Gelembung chat pendek. LOD buat karakter jauh, 60 fps di HP kelas menengah. Tiap layar di Lobi wajib punya jalan ke Ajak Blend.
```

## Risiko & aturan main

Risiko terbesarnya bukan di kode, tapi di aturan data: Letterboxd soal scraping, TMDB soal monetisasi.

| Risiko | Kenapa penting | Cara jaga | Pegang |
| --- | --- | --- | --- |
| Melanggar aturan Letterboxd | Scraping dilarang, API belum terbuka buat kategori ini | Cuma RSS + ZIP. Nggak pakai logo Letterboxd. Tulis "Tidak berafiliasi dengan Letterboxd" | A |
| Letterboxd bikin fitur serupa | Mereka nggak mau API dipakai buat fitur yang nyaingin langganan berbayar mereka ([API](https://letterboxd.com/api-beta/)) | Fokus ke yang mereka nggak bakal bikin: momen 3D, reveal sinematik, blend lintas negara, dan aset share | Berdua |
| Monetisasi kena aturan TMDB | API TMDB gratis buat non-komersial dengan atribusi; proyek yang tujuan utamanya cari uang butuh perjanjian komersial ([TMDB FAQ](https://developer.themoviedb.org/docs/faq)) | v1 gratis total. Sebelum ada "Blend Pass" atau toko kosmetik berbayar, hubungi TMDB dulu | A |
| Atribusi kelupaan | TMDB wajib atribusi + logo resmi; data streaming wajib atribusi JustWatch | Halaman Tentang + label kecil di chip platform | B |
| Privasi | Riwayat tontonan itu data pribadi | ZIP diproses di browser, hapus blend = hapus data, persetujuan dua arah, kebijakan privasi yang lolos aturan ketat seperti GDPR | A |
| Konten mesra & pengguna muda | Sebagian pengguna masih remaja, dan norma tiap negara beda | Cium cuma kalau dua-duanya pilih Pasangan, maksimal cium pipi gaya kartun | B |
| Hak cipta visual | Kostum/adegan film terkenal, dekorasi Discord, dan Bitmoji itu milik orang lain | Karakter, skin, dekorasi, dan latar original; poster cuma dari TMDB | B |
| HP kentang | 3D berat bikin orang kabur | Fallback video, GLB dikompres, tes di 5 HP | B |
| Kompetitor udah ada | BoxdBlend, CinemaBlend, Blend | Menang di polesan, momen 3D, dan launch global yang cepat | Berdua |

## Sumber

- [Letterboxd — API Access](https://letterboxd.com/api-beta/)
- [Letterboxd — Terms and conditions of use](https://letterboxd.com/terms)
- [letterboxd-export README (catatan soal larangan scraper, Des 2025)](https://git.aaronmanning.net/aaronmanning/letterboxd-export/src/branch/master/README.md)
- [Display latest movies using Letterboxd RSS](https://chocolat5-com.pages.dev/tips/display-latest-movies-using-letterboxd-rss)
- [Letterboxd RSS scraper (isi feed: rating, tanggal, TMDB ID)](https://apify.com/ninhothedev/letterboxd-scraper)
- [letterboxd-csv-imdb-tmdb-mapper (daftar CSV di export)](https://github.com/Tetrax-10/letterboxd-csv-imdb-tmdb-mapper)
- [TMDB forum — CSV Letterboxd tanpa TMDB ID](https://www.themoviedb.org/talk/5cfe56afc3a36801a71ebb7a)
- [Letterboxd — rute /tmdb/\<id>](https://letterboxd.com/tmdb/916590)
- [Wikipedia — Letterboxd (data film dari TMDB)](https://www.Wikipedia.com/wiki/Letterboxd)
- [TMDB — Developer FAQ](https://developer.themoviedb.org/docs/faq)
- [TMDB — API Terms of Use](https://themoviedb.org:443/api-terms-of-use)
- [TMDB — Watch Providers (atribusi JustWatch)](https://developer.themoviedb.org/reference/tv-season-watch-providers)
- [TechCrunch — Netflix beli Ready Player Me](https://techcrunch.com/2025/12/19/netflix-acquires-gaming-avatar-maker-ready-player-me/)
- [Adobe Community — Mixamo buat proyek komersial](https://community.adobe.com/t5/mixamo-discussions/mixamo-characters-for-commercial-games/m-p/11815020)
- [web.dev — How to share files](https://web.dev/patterns/files/share-files)
- [BoxdBlend](https://gh.r-mj.com/shayan-sethi/boxdblend) · [CinemaBlend](https://cinemablend.vercel.app) · [Blend di Product Hunt](https://www.producthunt.com/products/blend-10/reviews)

* [Stripe — akun Indonesia (IDR saja, tanpa transaksi internasional)](https://support.stripe.com/questions/supported-payment-methods-currencies-and-businesses-for-stripe-accounts-in-indonesia)
* [Polar — Merchant of Record, negara penjual yang didukung](https://polar.sh/docs/merchant-of-record/supported-countries)
* [Paddle — negara yang didukung](https://developer.paddle.com/concepts/sell/supported-countries-locales)
* [Claude Code — memory & CLAUDE.md](https://code.claude.com/docs/en/memory.md) · [worktrees](https://code.claude.com/docs/en/worktrees.md) · [subagents](https://code.claude.com/docs/en/sub-agents.md) · [hooks](https://code.claude.com/docs/en/hooks-guide.md) · [skills](https://code.claude.com/docs/en/skills.md) · [security guidance](https://code.claude.com/docs/en/security-guidance.md) · [MCP](https://code.claude.com/docs/en/mcp.md)
