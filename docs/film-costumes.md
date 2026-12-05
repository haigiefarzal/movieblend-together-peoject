# Kostum film — koleksi Ruang Ganti + trial 14 hari + koin

Permintaan owner (haigie), 4 Des 2026. Dikerjain **Orang B tiruan (haigie)** di branch `b/kostum-film` (dari `b/hari-15-21`).
Status: **selesai 5 Des** (41 item, 21 film; gelombang 1–3). File bareng (butuh approve A + B lewat PR). Belum jalan di produksi:
migration nunggu H-2, paket koin nunggu `BILLING_ENABLED` + runbook docs/launch.md › Koin & paket koin.

## Keputusan owner

| Topik | Keputusan |
| --- | --- |
| Isi | Baju, pakaian, aksesori dari film. Wajib: **Fight Club**, **Little Miss Sunshine**, **film superhero**; sisanya bebas, film cinephile |
| Nama | `Karakter – Film`, mis. "Tyler Durden – Fight Club" (en & id sama, nama diri nggak diterjemahin) |
| Gaya | **Persis kayak di film**: emblem & kostum yang dikenali (perisai S, logo kelelawar, tiara, jaket kulit merah) |
| Trial | **14 hari per akun sejak daftar** (`profiles.created_at`): semua kostum film bisa dipakai gratis |
| Setelah trial | Kostum yang belum dibeli dilepas otomatis. Beli satu per satu pakai **koin**; koin di-top-up (paket koin lewat Polar) |

### Aturan CLAUDE.md yang berubah

`Semua item kosmetik desain original. Jangan niru dekorasi Discord, Bitmoji, atau kostum karakter film.` →
pengecualian **khusus koleksi film** (`items.collection = 'film'`), atas keputusan owner. Dekorasi Discord/Bitmoji tetap dilarang.
Perubahan CLAUDE.md masuk PR yang sama, butuh approve A.

### Risiko (dicatat, bukan penghalang build)

- **Merek & hak cipta**: emblem superhero (DC, Marvel) dan kostum ikonik itu merek dagang / karya berhak cipta studio. Jual sebagai item
  berbayar = risiko klaim, dan Merchant of Record (Polar) bisa nolak produk yang melanggar IP.
- **Sebelum `BILLING_ENABLED=true`**: cek hukum + kebijakan Polar. Cadangan kalau ditolak: ganti emblem jadi versi terinspirasi
  (warna & siluet sama, tanpa logo), cukup ubah gambar pixel di `components/character/pixel/film.ts`, slug & DB tetap.
- Izin komersial TMDB juga masih nunggu (lihat PROGRESS › Open items › Polar).

## Daftar kostum (41 item, 21 film)

Slug = `<karakter>-<film>` (huruf kecil, tanda hubung). `kind` / soket ikut kontrak `rig2d` (docs/characters.md). Harga koin sementara:
umum 80, langka 120, epik 200, legendaris 300 (diatur di migration, bisa diubah lewat SQL tanpa deploy).

### Gelombang 1 (wajib) ✅

| Slug | Nama | Jenis / soket | Isi pixel |
| --- | --- | --- | --- |
| `tyler-durden-fight-club` | Tyler Durden – Fight Club | outfit | Jaket kulit merah kerah lebar, kemeja motif, celana gelap |
| `the-narrator-fight-club` | The Narrator – Fight Club | outfit | Kemeja putih + dasi longgar, celana bahan |
| `marla-singer-fight-club` | Marla Singer – Fight Club | outfit | Mantel bulu gelap, gaun hitam |
| `soap-bar-fight-club` | Soap Bar – Fight Club | accessory · handR | Sabun pink |
| `olive-hoover-little-miss-sunshine` | Olive Hoover – Little Miss Sunshine | outfit | Baju kontes merah + selempang |
| `olive-glasses-little-miss-sunshine` | Olive's Glasses – Little Miss Sunshine | accessory · face | Kacamata besar bingkai tebal |
| `dwayne-hoover-little-miss-sunshine` | Dwayne Hoover – Little Miss Sunshine | outfit | Kaos polos pucat, celana jins |
| `hoover-bus-little-miss-sunshine` | Hoover Bus – Little Miss Sunshine | backdrop | Bus kuning di jalan gurun |
| `superman-justice-league` | Superman – Justice League | outfit + `back` | Biru, perisai S, jubah merah |
| `batman-justice-league` | Batman – Justice League | outfit + `hood` + `back` | Abu gelap, logo kelelawar, cowl, jubah |
| `wonder-woman-justice-league` | Wonder Woman – Justice League | outfit | Armor merah-biru, ikat pinggang emas |
| `wonder-tiara-justice-league` | Wonder Woman's Tiara – Justice League | accessory · head | Tiara emas bintang merah |
| `the-flash-justice-league` | The Flash – Justice League | outfit + `hood` | Merah, petir emas di dada |
| `aquaman-justice-league` | Aquaman – Justice League | outfit | Sisik oranye, celana hijau |
| `cyborg-justice-league` | Cyborg – Justice League | outfit | Pelat logam perak, lampu merah |

### Gelombang 2 (superhero lain) ✅

| Slug | Nama | Jenis / soket |
| --- | --- | --- |
| `miles-morales-into-the-spider-verse` | Miles Morales – Spider-Man: Into the Spider-Verse | outfit + `hood` |
| `arthur-fleck-joker` | Arthur Fleck – Joker | outfit (jas merah, rompi oranye) |
| `iron-man-avengers` | Iron Man – The Avengers | outfit |
| `thor-hammer-avengers` | Mjölnir – The Avengers | accessory · handR |
| `black-panther-black-panther` | Black Panther – Black Panther | outfit + `hood` |

### Gelombang 3 (cinephile) ✅

Aksesori tambahan (item sendiri): `alex-bowler-a-clockwork-orange` (head), `zissou-beanie-the-life-aquatic` (head),
`holly-sunglasses-breakfast-at-tiffanys` (face), `neo-sunglasses-the-matrix` (face), `beatrix-katana-kill-bill` (back),
`jack-axe-the-shining` (handR). Rambut bob Mia Wallace = tudung kostumnya (`hood`), bukan item rambut terpisah.

| Slug | Nama | Jenis / soket |
| --- | --- | --- |
| `the-dude-the-big-lebowski` | The Dude – The Big Lebowski | outfit (jubah mandi + kaos) |
| `mia-wallace-pulp-fiction` | Mia Wallace – Pulp Fiction | outfit (kemeja putih) + hair bob hitam |
| `vincent-vega-pulp-fiction` | Vincent Vega – Pulp Fiction | outfit (jas hitam, dasi tipis) |
| `travis-bickle-taxi-driver` | Travis Bickle – Taxi Driver | outfit (jaket tentara) |
| `alex-delarge-a-clockwork-orange` | Alex DeLarge – A Clockwork Orange | outfit (putih, suspender) + accessory head (topi bowler) |
| `margot-tenenbaum-the-royal-tenenbaums` | Margot Tenenbaum – The Royal Tenenbaums | outfit (mantel bulu) |
| `steve-zissou-the-life-aquatic` | Steve Zissou – The Life Aquatic | outfit (biru muda) + accessory head (beanie merah) |
| `holly-golightly-breakfast-at-tiffanys` | Holly Golightly – Breakfast at Tiffany's | outfit (gaun hitam) + accessory face (kacamata hitam) |
| `driver-drive` | Driver – Drive | outfit (jaket satin, kalajengking) |
| `neo-the-matrix` | Neo – The Matrix | outfit (mantel hitam panjang) + accessory face (kacamata) |
| `beatrix-kiddo-kill-bill` | The Bride – Kill Bill | outfit (baju kuning garis hitam) + accessory back (katana) |
| `ellen-ripley-alien` | Ellen Ripley – Alien | outfit (seragam kru) |
| `mia-dolan-la-la-land` | Mia Dolan – La La Land | outfit (gaun kuning) |
| `chihiro-spirited-away` | Chihiro – Spirited Away | outfit (baju kerja bathhouse) |
| `jack-torrance-the-shining` | Jack Torrance – The Shining | outfit (jaket + kemeja) + accessory handR (kapak) |

## Desain teknis

### Mesin avatar pixel ✅

- `Outfit.colors` / `Accessory.colors`: angka `0`–`9` di gambar → hex. `compose.ts` ngubah angka jadi kunci `<slug>:<angka>`
  (`colorKey`), `palette.ts` nyatuin `ITEM_COLORS`. Jadi dua kostum nggak rebutan warna, dan semua pemakai palet (SVG, canvas,
  Lobi, preview) otomatis kebagian.
- `Outfit.back`: digambar sebelum badan (jubah). `Outfit.hood` (udah ada) dipakai buat cowl / topeng.
- Lengan (`sleeve`) ikut namespace, jadi pose & momen pakai warna lengan kostum.
- `film.ts` cuma boleh `import type` dari art.ts (impor muter). Bikin helper layer sendiri di sana.
- Tes `tests/unit/pixel-avatar.test.ts` perlu: terima kunci `<slug>:<angka>` yang ada di `ITEM_COLORS`, parse migration kostum juga
  (bukan cuma seed v1), dan tiap kostum film punya wujud.

### Database (migration `20261216000001_film_costumes.sql`, wilayah A)

- `items` + `price_coins int`, `collection text` (`'film'`), `film text` (slug film), `tmdb_id int`. Kostum film: `source = 'shop'`,
  **`premium = false`** (diputusin pas ngerjain: kepemilikan kostum film = baris `inventory` yang ditulis `buy_item_with_coins`, bukan
  entitlement Polar per item; check constraint `items_coins_shop` + `items_film_collection` jaga aturannya).
- `products`: `item_id` boleh null + kolom `coins int`; check: tepat satu dari `item_id` / `coins`. Paket koin seed **nonaktif**
  `coins-300` / `coins-650` / `coins-1400` = 300 / 650 / 1.400 koin, $4,99 / $9,99 / $19,99 (keputusan owner 5 Des; paket 120 koin
  dibuang karena fee Polar ±32%). Owner isi `polar_product_id` + aktifin (runbook, `docs/polar.md` punya A). **Isi paket dikunci**
  begitu `polar_product_id` keisi (trigger `products_coins_locked`): ganti isi = SKU baru.
- `coin_wallets (user_id pk, balance int)` + `coin_ledger (id, user_id, delta, reason, ref unique, created_at)`. RLS: baca punya
  sendiri, client nggak bisa nulis.
- RPC `buy_item_with_coins(p_user, p_item_id)` (security definer, **cuma service role**: dipanggil `POST /api/me/items/buy`): kunci
  baris wallet, cek item `price_coins` + belum punya + saldo cukup → potong saldo, tulis ledger, masukin inventory. Satu transaksi.
- `equip_item`: kostum film boleh kalau ada di inventory **atau** masih trial (`costume_trial_ends(user) > now()`, = `created_at + 14 hari`).
  Item premium lama tetap butuh entitlement.
- Trial habis: kostum film yang nggak dimiliki dilepas `release_expired_trials()` di `cleanup_expired()` (cron harian) +
  `release_trial_items(user)` tiap Ruang Ganti dibuka (sebelum loadout dibaca).
- `billing_grant`: paket koin nambah saldo sekali per order (idempotent per event). `billing_revoke` (refund / chargeback paket koin):
  - Saldo dikurangi sebanyak baris `topup` order itu di buku besar (bukan isi paket sekarang).
  - Kalau saldo jadi minus, item yang dibeli pakai koin **setelah** top-up itu dicabut + dilepas, paling baru dulu. Harganya
    dibalikin (`adjust`, ref `revoke:<id purchase>`) sampai saldo nggak minus. Ini prinsip A6: refund penuh = barangnya dicabut.
    Diganti 5 Des, hasil audit: sebelumnya item tetap dipegang, jadi beli paket → belanjain → refund = kostum gratis.
  - Item yang dicabut bisa dibeli lagi: ref pembelian `<user>:<item>:<n>`.
  - Refund penuh setelah refund sebagian cuma narik sisa koin yang belum ditarik.
- `billing_partial_refund` (refund sebagian, status Polar `partially_refunded`): koin ditarik ceil(koin top-up × `refunded_amount` /
  `net_amount`), dua-duanya tanpa pajak dalam sen. Kumulatif per order (ref `polar:<order>:<total refund>`), jadi event dobel / telat
  nggak narik dua kali. Saldo minus → aturan cabut yang sama (`coin_settle_negative`). Item premium: tetap dipunya (A6).
- `billing_grant` / `billing_revoke` / `billing_partial_refund` ngunci order (`pg_advisory_xact_lock`), jadi `order.paid` dan
  `order.refunded` yang nyampe barengan diproses satu-satu.
- Checkout cuma 18+ (`purchaseAgeError`, lib/billing/age.ts, punya A): `age_required` (tahun lahir belum diisi) / `adults_only`.
  Sheet Top up ngikut: belum isi = ajakan konfirmasi di Pengaturan tanpa nyebut 18, di bawah 18 = kalimat 18+. Kode diskon Polar
  dimatiin (`allow_discount_codes: false`).
- Tes DB: orang lain nggak bisa baca wallet/ledger, client nggak bisa update saldo, beli dobel / saldo kurang ditolak, trial habis
  = equip ditolak, webhook paket koin idempotent.

### API (wilayah A)

- `wardrobeFor` balikin `coins`, `trial { endsAt, active, daysLeft }`, dan per item `priceCoins`, `collection`, `film`, `tmdbId`, `wearable`.
- `POST /api/me/items/buy` `{ itemId }` lewat `route()` (auth, Origin, rate limit `coinBuy` 30/jam, zod). Error: `insufficient_coins` 402,
  `already_owned` 409, `not_for_sale` 404. Balikin `{ balance, itemId, slug }`.
- `GET /api/billing/status` + saldo koin. Checkout: paket koin dilewatin dari cek `already_owned`.

### UI (wilayah B)

- Ruang Ganti: tab **Film** (dikelompokin per film, judul + tahun), nama item `Karakter – Film`.
- Banner trial: "Trial kostum film: N hari lagi" / "Trial selesai". Badge trial di kartu item.
- "Tiket" trial (14 sel = 14 hari) + saldo koin + Sheet top-up (daftar paket, paket yang cukup disorot; billing mati = "segera hadir").
- Tombol: Pakai (trial / punya) · Buka pakai N koin (konfirmasi dulu, habis beli langsung dipakai) · Top-up (saldo kurang).
  Harga koin di bawah nama tile (bukan di atas gambar, biar aksesori tangan nggak ketutup). `CheckoutReturn` ngerti paket koin
  (saldo server naik dibanding sebelum checkout, bukan dari URL).
- Tetap ada jalan ke Ajak Blend. i18n en + id (`wardrobe.film.*`, `coins.*`, `trial.*`, `item.<slug>`).
- Fixture `/styleguide/views/wardrobe-film*` (trial aktif, trial habis + saldo, saldo kurang) + screenshot 390 / 1440, en / id.

### Docs yang ikut diubah

CLAUDE.md (pengecualian koleksi film), `docs/naming.md` (Koin / Trial / Koleksi Film), `docs/characters.md` (slug baru buat
enum `character.riv` Fadli), `docs/launch.md` (bikin produk paket koin di Polar), `docs/PROGRESS.md`.

## Urutan kerja (semua ✅ 5 Des)

1. Mesin avatar ✅ (WIP) → update tes pixel-avatar.
2. Gambar gelombang 1 (15 item), cek pakai `pnpm avatar:preview <folder>`.
3. Migration + tes DB.
4. API + tes.
5. UI Ruang Ganti + i18n.
6. Gelombang 2 + 3.
7. Fixture + QA screenshot, docs, PROGRESS, PR (base `b/hari-15-21`), lalu lanjut sisa perbaikan review B7 bagian 2.
