# Brand — logo & warna MovieBlend

Logo resmi = monogram "mb" yang membentuk segitiga (kayak tombol play), gradasi oranye → merah → magenta → ungu → biru → teal, plus wordmark huruf kecil "movieblend": "movie" putih gading, "blend" abu.

## File di `public/brand/`

File ini gambar ASLI dari pemilik project. Jangan diedit, ditimpa, digambar ulang, atau diganti.

| File | Isi | Ukuran |
| --- | --- | --- |
| `movieblend-logo.png` | Monogram + wordmark "movieblend" | 1792 × 2400, latar arang `#212830` |
| `movieblend-mark.png` | Monogram saja | 1792 × 2400, latar arang `#212830` |

Dua gambar ini punya ruang kosong lebar dan tanda bintang Gemini kecil di pojok kanan bawah (sekitar x 1632–1727, y 2240–2335). Jangan tampilkan area itu. Waktu dipakai, potong ke kotak logonya:

| File | Kotak logo (x1, y1 → x2, y2) |
| --- | --- |
| `movieblend-logo.png` | 247, 649 → 1555, 1641 |
| `movieblend-mark.png` | 287, 673 → 1503, 1644 |

- Di halaman web: tampilkan pakai crop (CSS `object-fit` + `object-position`, atau `sharp` waktu build), jangan bikin file logo baru dengan tangan.
- Favicon, apple-touch-icon, ikon PWA 192/512, dan OG image: diturunin otomatis dari `movieblend-mark.png` lewat script crop + resize (`sharp`), hasilnya masuk `app/` atau `public/icons/`. Script-nya yang di-commit, gambar aslinya tetap utuh.

## Warna dari logo

| Nama | Hex | Peran |
| --- | --- | --- |
| Arang | `#212830` | Latar utama (Midnight Premiere). Sama persis dengan latar gambar logo, jadi logo nyatu tanpa kotak keliatan |
| Gading | `#F0EFED` | Teks utama, "movie" di wordmark |
| Abu wordmark | `#B7BBC2` | "blend" di wordmark, teks sekunder |
| Oranye | `#ED7524` | Ujung kiri gradasi = sisi orang A |
| Merah | `#E9462E` | Gradasi |
| Magenta | `#A12A7B` | Gradasi |
| Ungu | `#663698` | Gradasi |
| Biru | `#2C5C8B` | Gradasi |
| Teal | `#198294` | Ujung kanan gradasi = sisi orang B |

**Gradasi blend default** = oranye → teal (lewat magenta & ungu). Kalau dua pengguna udah punya warna selera sendiri, kartu share pakai warna mereka; kalau belum, pakai gradasi ini.

Warna gradasi itu milik logo dan momen "blend" (skor, kartu share, reveal). UI sehari-hari tetap tenang: arang + gading + satu aksen.

## Aturan pakai

- Logo selalu di atas latar arang `#212830`. Di halaman atau kartu berlatar terang, taruh logo di dalam kotak arang bersudut bulat.
- Jangan diwarnain ulang, diputer, dikasih efek (glow, bayangan, outline), atau dipotong masuk ke area logonya.
- Wordmark jangan diketik ulang pakai font lain.
- Ruang kosong di sekeliling logo minimal setinggi lubang huruf "b".
- Ukuran minimum monogram 24 px. Favicon 16 px cukup bentuk segitiganya.
- Di atas poster atau foto: kasih lapisan gelap dulu sebelum naruh logo.
