# Polar — pembayaran paket koin MovieBlend

Dicek ke docs resmi Polar 5 Des 2026 (link di bagian Sumber). Kode: `lib/billing/`, `app/api/billing/*` (A6). Konsep koin + kostum film:
`docs/film-costumes.md` (branch `b/kostum-film`).

**Yang dijual lewat Polar cuma paket koin.** Kostum dibeli pakai koin di dalam aplikasi (`buy_item_with_coins`), bukan produk Polar.
Polar = Merchant of Record: Polar yang jadi penjual resmi ke pembeli, narik + nyetor pajak (PPN/VAT/sales tax), ngurus refund dan
chargeback, lalu bayar ke kita.

Fitur bayar tetap mati (`BILLING_ENABLED=false`) sampai 4 syarat di bagian "Sebelum nyala di produksi" beres.

## Alur uang

```
Pembeli bayar paket koin (kartu, USD)            Polar narik pajak + fee per transaksi
  -> saldo Polar (USD), ditahan 7 hari            org baru (dibuat >= 12 Mei 2026)
  -> owner tarik manual di Finance -> Payouts     minimal $10, maks sekali per 24 jam
  -> Stripe Connect Express                       fee payout + konversi kurs
  -> rekening bank Indonesia (IDR)                4–7 hari kerja
```

Bersamaan di aplikasi: Polar kirim webhook `order.paid` → `/api/billing/webhook` (tanda tangan dicek) → `billing_grant` → koin masuk
`coin_wallets` sekali per order. Refund penuh (`order.refunded`, status `refunded`) → `billing_revoke` → koin top-up order itu ditarik
(jumlah dari buku besar). Refund sebagian (`partially_refunded`) → `billing_partial_refund` → koin ditarik sebanding uang yang balik.
Kalau saldo jadi minus, kostum yang dibeli pakai koin setelah top-up itu dicabut (paling baru dulu) sampai saldo nggak minus
(`coin_settle_negative`, `b/kostum-film`). Satu order diproses satu-satu (advisory lock).

## Biaya (org baru, paket Starter gratis)

| Biaya | Besar | Kapan |
| --- | --- | --- |
| Per transaksi | 5% + $0,50 | Tiap penjualan, dipotong otomatis dari saldo. Dihitung dari total yang dibayar pembeli (termasuk pajak) |
| Kartu non-AS | +1,5% | Hampir semua pembeli Indonesia kena |
| Sengketa (chargeback) | $15 per kasus | Menang atau kalah |
| Payout | 0,25% + $0,25 per payout | Tiap tarik dana |
| Konversi / lintas negara | 0,25% (EU) sampai ±1–1,25% | Tiap tarik dana (USD → IDR). Angka pasti lihat di dashboard pas tarik |
| Akun payout aktif | $2 per bulan | Bulan yang ada payout |

Paket berbayar Polar (Pro $20/bulan 3,8% + $0,40, dst.) baru masuk akal kalau omzet udah gede.

**Contoh** paket `coins-650` $9,99, pembeli kartu Indonesia: fee ±$0,65 (5% + 1,5%) + $0,50 = ±$1,15 → masuk saldo ±$8,84.
Paket termurah awalnya 120 koin $1,99: fee ±$0,63 = **±32% hilang**. **Keputusan owner 5 Des: jadi `coins-300`, 300 koin $4,99**
(fee ±$0,82 = ±16%; 60 koin per dolar, sedikit di bawah paket 650 yang 65 koin per dolar). Seed di migration kostum film
(`b/kostum-film`) ikut jadi `('coins-300', null, null, 300, 499, 'USD', false)`. Harga di Polar bisa diubah kapan aja tanpa deploy;
`price_cents` cuma tampilan, samain kalau harga Polar berubah.

## Sebelum nyala di produksi

| Syarat | Kenapa | Siapa |
| --- | --- | --- |
| Izin komersial TMDB | Sumber data film; jualan tanpa izin = melanggar ketentuan TMDB | Owner |
| Kostum film versi "terinspirasi" (tanpa logo/emblem studio) | Kebijakan Polar (berlaku 1 Okt 2026) melarang produk yang melanggar HAKI pihak lain. Emblem superhero persis = risiko akun dibekukan dan saldo ditahan. Cadangan udah disiapin di `docs/film-costumes.md` (cukup ganti gambar pixel, slug tetap) | Owner putusin, B ganti gambar |
| Top-up koin cuma 18+ (`is_adult`) | Kebijakan Polar melarang layanan yang ditujukan ke anak. Pengguna 13–17 tetap bisa pakai trial kostum 14 hari, tapi nggak bisa top-up (nggak ada sumber koin selain bayar) | ✅ A, 5 Des: `POST /api/billing/checkout` balikin 403 `age_required` (tahun lahir belum diisi) / `adults_only` (di bawah 18), logika di `lib/billing/age.ts` |
| Nggak ada item acak (gacha, loot box, kotak misteri) | Dilarang Polar (dihitung judi) | Semua: harga koin selalu per item yang kelihatan |

## Status sandbox (5 Des 2026)

Org `MovieBlend Project` (slug `movieblend-project`) di <https://sandbox.polar.sh/dashboard/movieblend-project>. Tiga produk
one-time udah dibikin (langkah 1–2 di bawah beres). Token + webhook **belum**: dibikin pas staging Supabase / preview Vercel ada
(webhook butuh alamat https publik, token sandbox dibatasi 90 hari).

| SKU | Produk sandbox | Harga | ID produk sandbox |
| --- | --- | --- | --- |
| `coins-300` | MovieBlend Coins — 300 | $4,99 | `3519c8d9-bdc6-42bd-89a0-cf06e030221c` |
| `coins-650` | MovieBlend Coins — 650 | $9,99 | `d012b3df-a597-40d8-a8a1-e2f2ed38f812` |
| `coins-1400` | MovieBlend Coins — 1400 | $19,99 | `f975a56f-01d4-4878-b4e3-01894cc257a6` |

SQL buat database **staging** (setelah migration kostum film jalan di sana). Jangan dijalanin di produksi:

```sql
update public.products set polar_product_id = '3519c8d9-bdc6-42bd-89a0-cf06e030221c', price_cents = 499, active = true where sku = 'coins-300';
update public.products set polar_product_id = 'd012b3df-a597-40d8-a8a1-e2f2ed38f812', active = true where sku = 'coins-650';
update public.products set polar_product_id = 'f975a56f-01d4-4878-b4e3-01894cc257a6', active = true where sku = 'coins-1400';
```

## Setup sandbox (sekarang, buat tes)

Sandbox = Polar terpisah buat tes (akun, org, produk, token, webhook sendiri). Kartu tes: `4242 4242 4242 4242`, tanggal kedaluwarsa
kapan aja di masa depan, CVC bebas. Email ke pembeli cuma dikirim ke anggota org.

1. **Owner:** daftar / masuk di <https://sandbox.polar.sh/start> (saran: akun Gmail proyek). Bikin organization `MovieBlend`.
2. **Produk** (Products → New product), satu per paket, **one-time purchase**, harga USD, deskripsi ≥ 30 karakter, nama umum tanpa
   nama karakter film:

   | SKU di `products` | Nama di Polar | Harga sandbox |
   | --- | --- | --- |
   | `coins-300` | MovieBlend Coins — 300 | $4,99 |
   | `coins-650` | MovieBlend Coins — 650 | $9,99 |
   | `coins-1400` | MovieBlend Coins — 1400 | $19,99 |

3. **Access token** (Settings → Access Tokens → Create token): nama `movieblend-sandbox`, kedaluwarsa 90 hari, scope cuma
   `checkouts:write` (+ `products:read` kalau mau ngecek produk lewat API). Token cuma muncul sekali, awalan `polar_oat_`.
   **Owner yang nyalin langsung** ke env server (lihat langkah 5). Jangan ditempel ke chat, issue, atau commit.
4. **Webhook** (Settings → Webhooks → Add Endpoint), dibikin setelah ada alamat https publik (staging / preview Vercel):
   - URL `https://<alamat>/api/billing/webhook`, format **Raw**, API version terbaru (2026-10).
   - Event: `order.paid` dan `order.refunded`.
   - Secret dibikin Polar, awalan `whsec_` → owner salin ke `POLAR_WEBHOOK_SECRET`.
   - Lokal (tanpa alamat publik): `polar webhook listen` dari Polar CLI buat nerusin ke `localhost`.
5. **Env** di server staging / preview (bukan produksi):

   ```
   BILLING_ENABLED=true
   POLAR_SERVER=sandbox
   POLAR_ACCESS_TOKEN=        # dari langkah 3, sensitive
   POLAR_WEBHOOK_SECRET=      # dari langkah 4, sensitive
   ```

6. **Sambungin produk ke database** staging (SQL Editor). ID produk ada di URL halaman produk Polar / tombol copy ID:

   ```sql
   update public.products set polar_product_id = '<id produk Polar 300>',  price_cents = 499,  active = true where sku = 'coins-300';
   update public.products set polar_product_id = '<id produk Polar 650>',  price_cents = 999,  active = true where sku = 'coins-650';
   update public.products set polar_product_id = '<id produk Polar 1400>', price_cents = 1999, active = true where sku = 'coins-1400';
   ```

   ID produk sandbox dan produksi beda. Jangan pernah nyampur: database produksi cuma boleh berisi ID produksi.
7. **Tes**: login → top-up → bayar pakai `4242…` → balik ke `/wardrobe?checkout_id=…` → saldo koin naik (dibaca dari
   `GET /api/billing/status`, bukan dari URL) → beli kostum pakai koin. Lalu refund penuh dari dashboard sandbox → saldo turun.
   Cek juga kiriman ulang webhook yang sama nggak nambah koin dua kali (Settings → Webhooks → Deliveries → Redeliver).

## Setup produksi (setelah syarat di atas beres + owner bilang "lanjut")

1. **Owner:** daftar di <https://polar.sh>, bikin org `MovieBlend` (org baru = paket Starter).
2. **Akun payout** (Finance → Account): pilih perorangan (negara tinggal Indonesia) atau badan usaha (negara pajak). Stripe Connect
   Express minta identitas, data usaha, dan **rekening bank di Indonesia dalam IDR** (rekening virtual multi-mata uang sering ditolak
   Stripe). Indonesia ada di daftar negara payout Polar. Stripe kadang nampilin tulisan "invite-only"; kata Polar payout tetap jalan.
3. **Review akun** (otomatis, ±1–2 menit), syaratnya:
   - minimal 1 produk aktif, deskripsi ≥ 30 karakter;
   - checkout siap (API key + webhook);
   - identitas owner lewat Stripe Identity (paspor / KTP / SIM + selfie, ±5 menit);
   - akun payout tersambung;
   - website `https://` yang kebuka < 5 detik;
   - email support diverifikasi pakai kode.

   Tanpa lolos review, tombol tarik dana bilang "Withdrawals are currently unavailable".
4. Ulangi langkah sandbox 2–6 di produksi: produk, token (scope `checkouts:write`), webhook ke
   `https://movieblend.vercel.app/api/billing/webhook` (atau domain baru), env Vercel **Production** dengan `POLAR_SERVER=production`,
   SQL `polar_product_id` produksi. Env produksi cuma diubah setelah owner bilang "lanjut".
5. Tes sekali beli beneran (paket termurah), cek koin masuk, lalu refund dari dashboard.

## Catatan teknis

- **Tanda tangan webhook**: Standard Webhooks (`webhook-id`, `webhook-timestamp`, `webhook-signature`). Secret yang dibikin
  ≥ 8 Sep 2026 dipakai apa adanya: buang awalan `whsec_`, sisanya base64 → kunci HMAC. Itu yang dilakuin
  `lib/billing/signature.ts`. Secret lama (sebelum 8 Sep 2026) pakai cara lain; kalau suatu saat dapet secret lama, bikin ulang aja.
- Webhook dianggap sukses kalau balas 2xx < 10 detik. Gagal → dicoba ulang 10 kali (jeda sampai 20 menit); 10 event gagal
  berturut-turut → endpoint dimatiin Polar. Idempotensi kita pakai `webhook-id` (`webhook_events`).
- Checkout: `POST /v1/checkouts/` dengan `products`, `external_customer_id` (= user id), `customer_email`,
  `success_url` (`?checkout_id={CHECKOUT_ID}`), `metadata`. Harga & produk selalu dari server (tabel `products`), client cuma kirim SKU.
- Token tiap environment beda: token sandbox nggak jalan di produksi dan sebaliknya.

## Sumber

- [Pricing](https://polar.sh/resources/pricing), [Fees](https://polar.sh/docs/merchant-of-record/fees.md)
- [Payouts](https://polar.sh/docs/features/finance/payouts), [Payout accounts](https://polar.sh/docs/features/finance/accounts),
  [Supported countries](https://polar.sh/docs/merchant-of-record/supported-countries)
- [Review checklist](https://polar.sh/docs/merchant-of-record/review-checklist.md),
  [Acceptable use](https://polar.sh/docs/merchant-of-record/acceptable-use)
- [Sandbox](https://polar.sh/docs/integrate/sandbox.md), [Access tokens](https://polar.sh/docs/integrate/oat.md)
- [Webhook endpoints](https://polar.sh/docs/integrate/webhooks/endpoints), [Events](https://polar.sh/docs/integrate/webhooks/events.md),
  [Delivery](https://polar.sh/docs/integrate/webhooks/delivery.md)
- [Create checkout session](https://polar.sh/docs/api-reference/checkouts/create-session.md)
