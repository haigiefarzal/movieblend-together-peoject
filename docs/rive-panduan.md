# Panduan bikin `character.riv` di editor Rive

Langkah demi langkah buat bikin karakter 2D yang cocok sama kontrak di [characters.md](characters.md). Nama-nama di bawah (artboard, view model, properti, nilai enum) **harus persis sama**, termasuk huruf besar-kecilnya. Kalau beda satu huruf, kode nggak bisa nemu.

Dicek 2 Des 2026. Fitur dan harga Rive bisa berubah, jadi kalau ada menu yang beda, cari namanya di [docs Rive](https://rive.app/docs).

---

## 0. Sebelum mulai

- **Akun**: daftar di [rive.app](https://rive.app), terus buka editor (di browser atau aplikasi desktop).
- **Paket**:
  - Paket Free bisa export `.riv`, tapi file-nya nampilin **splash screen Rive**. Buat ngetes di lab nggak masalah.
  - Buat dirilis tanpa splash, minimal paket Cadet ($9/seat/bulan). Detail: [pricing](https://rive.app/pricing), [exporting](https://rive.app/docs/editor/exporting).
  - Putusin bareng Orang A sebelum rilis, karena ini biaya.
- **Desain original**: jangan niru Bitmoji, dekorasi Discord, atau kostum karakter film (aturan CLAUDE.md).
- **File sumber**: file kerja Rive (`.rev`) disimpan di luar repo, mis. `C:\Users\fadli\Downloads\Agies\MovieBlend-rive\`. Yang masuk repo cuma hasil export `.riv`.

## 1. Target pertama: versi minimum

Jangan langsung bikin semuanya. Bikin versi kecil dulu, pastiin muncul di lab, baru ditambah.

| Yang dibikin | Isi versi minimum |
| --- | --- |
| Artboard | `Character` |
| Rambut | 2 pilihan: `default`, `bob` |
| Outfit | 1 pilihan: `default` |
| Gerakan | `idle` dan `wave` |
| Warna | `skin` dan `signature` |
| Pose diam | `still` |
| Aksesori | belum (soket boleh nggak ada dulu) |

Properti yang belum ada di file nggak bikin error. Kode cuma ngelewatin properti itu, dan di lab pilihannya nggak muncul.

## 2. Bikin artboard

1. File baru → pakai artboard yang ada, rename jadi **`Character`**.
2. Ukuran **500 × 700**.
3. Karakter berdiri tegak, **telapak kaki pas di tepi bawah artboard**. Di web artboard ditaruh rata bawah-tengah, jadi kalau ada ruang kosong di bawah kaki, karakternya kelihatan melayang.
4. Sisain ruang di atas kepala dan di samping buat topi, aura, dan tangan yang melambai.

## 3. Gambar karakternya

Susun hierarchy kayak gini. Nama grup bebas, tapi bikin rapi biar gampang dicari nanti.

```
Character (artboard)
└─ Root
   ├─ Back            ← soket back (nanti)
   ├─ Legs
   │  ├─ LegL, LegR   ← isi: bentuk kulit + celana
   ├─ OutfitSolo      ← SOLO: isinya satu grup per outfit
   │  └─ default
   ├─ ArmL, ArmR      ← titik putar (origin) di bahu
   ├─ Head            ← titik putar di leher
   │  ├─ Face (mata, mulut)
   │  ├─ HairSolo     ← SOLO: isinya satu grup per rambut
   │  │  ├─ default
   │  │  └─ bob
   │  └─ (soket head & face nanti di sini)
   └─ (soket handL/handR di ujung lengan, feet di kaki, aura paling belakang)
```

Tips:
- **Solo** itu grup yang cuma nampilin satu isi dalam satu waktu. Bikinnya: pilih beberapa grup → klik kanan → *Solo*. Rambut, outfit, dan tiap soket aksesori masing-masing jadi satu Solo.
- **Rig yang paling gampang**: putar grup (lengan, kepala, kaki), bukan pakai bones. Atur origin tiap grup di sendinya (bahu, leher, pinggul). Bones baru perlu kalau mau badan yang melengkung.
- **Bagian kulit** (muka, tangan, kaki) pakai fill sendiri. Nanti fill ini disambung ke warna `skin`.
- **Bagian warna selera** (mis. hoodie): fill-nya nanti disambung ke `signature`.
- **Bayangan dan highlight jangan dicampur di fill yang disambung.** Warna yang disambung bakal ditimpa total sama warna dari kode. Jadi bikin bayangan sebagai bentuk terpisah di atasnya: hitam atau putih dengan opacity rendah. Dengan begitu, warna apa pun yang dipilih user tetap kelihatan ada bayangannya.
- Gambar dan font yang dipakai harus **embedded**. Cek di panel Assets: jangan pilih "Hosted" / CDN, soalnya kode sengaja nggak ngambil aset dari CDN Rive.

## 4. Bikin data (enum + view model)

Buka panel **Data** (data binding).

### 4a. Enum

Bikin enum ini. **Nilai pertama = nilai default.**

| Nama enum (bebas) | Nilai |
| --- | --- |
| `Hair` | `default`, `bob` |
| `Outfit` | `default` |
| `Clip` | `idle`, `walk`, `sit`, `wave` (yang belum dianimasiin boleh ditambah nanti) |
| `HeadItem` (nanti) | `none`, `director-cap`, … |

Nilai enum = id/slug yang sama dengan database (`Loadout.hair`, `Loadout.outfit`, slug item). Tulis huruf kecil, pakai tanda hubung, tanpa spasi.

### 4b. View model `Character`

Bikin view model namanya **`Character`**, isinya:

| Properti | Tipe | Pakai enum |
| --- | --- | --- |
| `hair` | Enum | `Hair` |
| `outfit` | Enum | `Outfit` |
| `skin` | Color | |
| `signature` | Color | |
| `clip` | Enum | `Clip` |
| `still` | Boolean | |
| `head` `face` `back` `handL` `handR` `feet` `aura` | Enum | satu enum per soket, nilai pertama `none` (tambah nanti) |

Terus **sambungin view model ke artboard**: pilih artboard `Character`, lalu di inspector pilih view model `Character`.

## 5. Sambungin warna

1. Pilih bentuk kulit pertama → di inspector, klik kanan warna **Fill** → **Data bind** → pilih `skin`.
2. Ulangi buat tiap bentuk kulit lain.
3. Lakuin hal yang sama buat bagian outfit, tapi pilih `signature`.

Cara ngecek: ganti nilai `skin` di panel Data. Semua bagian kulit harus ikut berubah.

## 6. Bikin animasi

Pindah ke mode **Animate**. Tiap animasi = satu timeline. Klik ikon jam di samping properti buat bikin keyframe.

**Gerakan badan:**

| Animasi | Isi | Loop |
| --- | --- | --- |
| `idle` | Napas pelan: badan naik-turun 2–4 px, kedip sesekali. Durasi ±2 detik. | Loop |
| `wave` | Lengan kanan naik, melambai 2–3 kali | Loop |
| `walk` | Jalan di tempat (kaki dan lengan gantian) | Loop |
| `sit` | Turun ke posisi duduk, terus diam | One shot |
| `pose_still` | 1 frame: pose netral, mata kebuka, senyum. Dipakai buat mode diam, PFP, kartu share. | One shot |

**Ganti rambut / outfit** (masing-masing cuma 1 frame):
- `hair_default`: key Solo `HairSolo` → aktif `default`
- `hair_bob`: key Solo `HairSolo` → aktif `bob`
- `outfit_default`: key Solo `OutfitSolo` → aktif `default`
- (nanti) `head_none`, `head_director-cap`, dst.

Kenapa lewat animasi? Solo belum bisa disambung langsung ke enum (per thread [komunitas Rive](https://community.rive.app/c/support/can-solos-be-data-bound)). Solusi yang disaranin tim Rive: pakai enum sebagai kondisi transisi di state machine. Kalau versi editor lu ternyata udah bisa *Data bind* Solo ke enum, pakai itu aja, nggak perlu animasi `hair_*` / `outfit_*`.

## 7. State machine `Character`

Bikin state machine namanya **`Character`**. Tiap **layer** jalan barengan, jadi gerakan, rambut, dan outfit bisa diatur sendiri-sendiri.

### Layer `Body`

- `Entry` → `idle`
- `Any State` → `pose_still`, kondisi: `still` == true
- `Any State` → `idle`, kondisi: `clip` == `idle` **dan** `still` == false
- `Any State` → `wave`, kondisi: `clip` == `wave` **dan** `still` == false
- (sama buat `walk`, `sit`)
- Durasi transisi ±150 ms biar perpindahannya halus.

Kondisi transisi bisa langsung pakai properti view model (pilih properti `clip`, terus pilih nilainya). Lihat [Transitions](https://rive.app/docs/editor/state-machine/transitions).

### Layer `Hair`

- `Entry` → `hair_default`
- `Any State` → `hair_default`, kondisi `hair` == `default`
- `Any State` → `hair_bob`, kondisi `hair` == `bob`
- Durasi transisi **0**, biar langsung ganti tanpa fade.

### Layer `Outfit` dan tiap soket

Polanya sama kayak `Hair`.

> Kalau animasi keulang terus dari frame 0 padahal nilainya nggak berubah: transisi `Any State` lagi masuk ke state yang sama berkali-kali. Cari opsi di transisi itu yang nyegah pindah ke state yang lagi aktif, atau ganti pakai transisi antar-state biasa.

## 8. Tes di editor

1. Tekan **Play** di state machine `Character`.
2. Di panel Data, ganti-ganti nilainya: `hair` → `bob`, `clip` → `wave`, `still` → true, terus ganti warna `skin` dan `signature`.
3. Semua harus langsung kelihatan berubah. Kalau di sini belum jalan, di web juga nggak bakal jalan.

## 9. Export ke repo

1. **Export → For runtime** (file `.riv`).
2. Simpan ke `C:\Users\fadli\Downloads\Agies\movieblend\public\rive\character.riv`, timpa yang lama kalau ada.
3. Jalanin `pnpm dev`, lalu buka `/id/styleguide/character` dan refresh.
4. Cek di lab:
   - Karakter muncul, kakinya nempel di bawah.
   - Tombol rambut, outfit, dan klip nampilin nilai dari enum lu.
   - Swatch warna selera dan kulit ngubah warna.
   - Tombol *Diam* nampilin `pose_still` terus berhenti.

## 10. Nambah rambut / outfit / aksesori baru

1. Gambar grupnya di dalam Solo yang sesuai.
2. Tambah nilainya di enum (pakai slug yang sama dengan database).
3. Bikin animasi 1 frame (`hair_<id>` dst.) yang ngaktifin grup itu.
4. Tambah transisi `Any State` → animasi itu, dengan kondisi enum == nilai baru.
5. Export ulang. Lab langsung nampilin pilihan baru tanpa ubah kode.

Buat aksesori: grupnya ditaruh di tempat soketnya (topi di dalam `Head`, barang di tangan di ujung lengan), biar ikut gerak sama bagian badannya.

## 11. Artboard `Duo` (nanti, B3)

Garis besarnya aja dulu. Detailnya ditulis pas ngerjain B3.

- Artboard `Duo` (lebih lebar, mis. 1000 × 700), isinya dua **nested artboard** `Character`: kiri dan kanan. Yang kanan dibalik (scale X −1) biar saling hadap.
- View model `Duo`: `a` dan `b` (tipe view model `Character`, sambungin ke masing-masing nested artboard), `moment` (Enum: `hug`, `high-five-popcorn`, `fist-bump`, `handshake`, `popcorn-fight`, `cheek-kiss`, `shoulder-lean`), `play` (Trigger), `ended` (Trigger).
- Karena dua karakter ada di satu timeline, gerakan berdua otomatis sinkron.
- `cheek-kiss` cukup cium pipi kartun yang sopan. Kode yang mastiin momen ini cuma muncul kalau dua-duanya pilih partner.

## Kalau ada masalah

| Gejala di lab | Penyebab yang paling mungkin |
| --- | --- |
| "Belum ada file Rive" | File belum ada di `public/rive/character.riv`, atau namanya salah |
| "Gagal dimuat" | Nama artboard / state machine bukan `Character`, atau file rusak. Export ulang. |
| Karakter muncul tapi tombol rambut/outfit kosong | View model bukan `Character`, belum disambung ke artboard, atau nama properti beda (`Hair` ≠ `hair`) |
| Ganti rambut nggak ngefek | Transisi layer `Hair` belum ada, atau kondisinya salah nilai |
| Warna nggak berubah | Fill belum di-*Data bind* ke `skin` / `signature` |
| Karakter melayang / kepotong | Kaki nggak nempel tepi bawah artboard, atau ada bagian di luar artboard |
| Ada logo Rive sebentar di awal | Splash screen paket Free (lihat bagian 0) |
| Gambar/font hilang | Aset belum di-embed (bagian 3) |
