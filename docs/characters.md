# Characters — karakter 2D "Kru MovieBlend" (Rive)

Keputusan 2 Des 2026 (Orang B): karakter **2D pakai Rive**, buat semua tempat (profil, Ruang Ganti, reveal, kartu share, Lobi). Pipeline 3D diarsip (bagian paling bawah).

Kode: `components/character/rive-contract.ts` (nama-nama di file .riv), `RiveCharacter.tsx` (runtime), `Character2D.tsx` (pintu masuk buat halaman). Lab: `/en/styleguide/character`. Cara bikin file-nya di editor Rive, langkah demi langkah: [rive-panduan.md](rive-panduan.md).

## Alur

```
Editor Rive (rive.app, gratis) → file sumber .rev di luar repo
  → Export → "Download for runtime" (.riv)
  → public/rive/character.riv                 # di-commit
  → <Character2D hair="bob" outfit="hoodie" signatureColor="#ED7524" clip="idle" />
```

Buka `/en/styleguide/character` buat ngecek: semua pilihan (rambut, outfit, klip, aksesori) dibaca langsung dari enum di file. Kalau nama nggak cocok, halaman nampilin pesan gagal.

## Kontrak file `character.riv`

Semua yang diubah dari kode lewat **data binding (view model)**. State machine input udah deprecated di Rive, jangan dipakai.

### Artboard `Character` (satu karakter)

- State machine: `Character`. View model: `Character` (bind ke artboard ini).
- Artboard tegak, kaki di tepi bawah (runtime pakai `Fit.Contain` + `BottomCenter`). Saran ukuran 500 × 700.

| Properti view model | Tipe | Isi | Dipakai buat |
| --- | --- | --- | --- |
| `hair` | Enum | id rambut, mis. `default`, `bob`, `curly` | Nyalain grup rambut yang cocok (Solo / visibility binding) |
| `outfit` | Enum | id outfit, mis. `default`, `hoodie`, `cardigan` | Sama, buat baju |
| `skin` | Color | warna kulit | Bind ke fill kulit |
| `signature` | Color | warna selera | Bind ke fill bagian outfit yang ikut warna selera |
| `clip` | Enum | `idle`, `walk`, `sit`, `wave` | Transisi state machine ke animasi solo |
| `still` | Boolean | true = pose diam | State machine lompat ke pose diam (prefers-reduced-motion) |
| `head` `face` `back` `handL` `handR` `feet` `aura` | Enum | `none` + slug item, mis. `director-cap` | Aksesori per soket (soket = `Socket` di lib/types.ts) |

- Nilai enum = id/slug yang sama dengan database (`Loadout.hair`, `Loadout.outfit`, slug item). Nilai pertama di enum = default.
- Warna dasar bagian yang di-bind `signature` sebaiknya netral, biar warna apa pun kebaca.
- Aset (gambar, font) **di-embed** di .riv. Runtime sengaja nggak ambil aset dari CDN Rive.

### Artboard `Duo` (momen ketemu, buat B3)

- State machine `Duo`, view model `Duo`, isinya dua **nested artboard** `Character` (kiri & kanan).
- Properti: `a` dan `b` (view model `Character`, jadi tiap karakter tetap pakai rambut/outfit/warna sendiri), `moment` (Enum: `hug`, `high-five-popcorn`, `fist-bump`, `handshake`, `popcorn-fight`, `cheek-kiss`, `shoulder-lean`), `play` (Trigger), `ended` (Trigger, ditembak Rive pas momen selesai).
- Karena dua karakter ada di **satu timeline**, momen berdua otomatis sinkron dari frame 0 (nggak perlu nyamain dua klip kayak di 3D).
- `cheek-kiss` cuma boleh kalau dua pihak milih `partner`. Penjaga di kode: `safeMoment()`; di file, gaya maksimal cium pipi kartun (docs/moments.md).

## Cadangan sementara: avatar pixel (4 Des 2026, owner)

Selama `character.riv` belum ada, semua halaman pakai **avatar pixel** yang digambar lewat kode (Orang B tiruan, haigie).
Pintu masuknya tetap satu: `components/character/Avatar.tsx`.

| Env | Yang tampil |
| --- | --- |
| `NEXT_PUBLIC_RIVE_CHARACTER` kosong (default) | Avatar pixel (SVG, tanpa JS, bisa dirender server) |
| `NEXT_PUBLIC_RIVE_CHARACTER=1` | Karakter Rive lewat `Character2D`; avatar pixel jadi cadangan kalau .riv gagal dimuat |

- Kode: `components/character/pixel/` (`art.ts` gambar ASCII per lapisan, `compose.ts` nyusun loadout → grid, `PixelAvatar.tsx` SVG,
  `canvas.ts` buat Lobi + headshot PFP). Grid 22 × 28 sel, kaki di baris 26.
- Lapisan: aura belakang → badan → outfit → pose → klip → rambut/tudung → wajah → tangan → aura depan → garis luar otomatis.
- Pakai **slug yang sama** dengan katalog item (`supabase/migrations/20261209000001_items_seed.sql`) dan enum di .riv. Tes
  `tests/unit/pixel-avatar.test.ts` gagal kalau ada item tanpa wujud (rambut/outfit/pose/aksesori/aura di avatar, latar di
  `public/art/backdrops/`, dekorasi di `public/items/frames/`).
- Klip = frame CSS `steps` (`idle` 2, `walk` 4, `sit` 2, `wave` 2). `prefers-reduced-motion` → frame pertama aja (CSS).
- Aset dunia (`public/art/*`, `public/items/frames/*`) dibikin `pnpm art:build` (`scripts/art/`), lembar kontak avatar `pnpm avatar:preview <folder>`.
- Saran buat Fadli pas bikin .riv: tepi tegas + palet terbatas biar nyambung sama dunia pixel; pakai avatar pixel sebagai acuan proporsi.
- **Momen berdua (B3) versi pixel**: `components/reveal/DuoStage.tsx` + `choreography.ts`. Panggung 72 × 48 sel, 20 sel
  docs/moments.md punya koreografi sendiri (pose lengan `ARMS` di `art.ts`, kepala miring `lean`, efek sprite). Buat Fadli:
  lab `/en/styleguide/reveal` (lembar kontak 20 pose akhir) bisa jadi acuan gerak artboard `Duo`. Nilai `moment` yang dikirim
  ke Rive = `momentFor(score, relationship).moment` (7 klip v1, sel tanpa klip sendiri pakai klip terdekat).

### Koleksi Film (kostum film, 5 Des)

Spesifikasi: [film-costumes.md](film-costumes.md). Gambar pixel di `components/character/pixel/film.ts`, slug = daftar di migration
`supabase/migrations/20261216000001_film_costumes.sql` (41 item, 21 film). Buat enum di `character.riv`, slug-nya sama persis:

- `outfit`: semua slug kostum (mis. `tyler-durden-fight-club`, `iron-man-avengers`, `neo-the-matrix`). Sebagian kostum punya
  **tudung/topeng** (`hood`: Batman, Flash, Cyborg, Miles, Joker, Iron Man, Black Panther, Mia Wallace) yang nutup rambut, dan
  **jubah** (`back`: Superman, Batman) yang digambar di belakang badan. Di Rive: grup tudung/jubah ikut nyala bareng outfit-nya.
- `head`: `wonder-tiara-justice-league`, `alex-bowler-a-clockwork-orange`, `zissou-beanie-the-life-aquatic`.
- `face`: `olive-glasses-little-miss-sunshine`, `holly-sunglasses-breakfast-at-tiffanys`, `neo-sunglasses-the-matrix`.
- `handR`: `soap-bar-fight-club`, `thor-hammer-avengers`, `jack-axe-the-shining`. Aksesori tangan cuma muncul di tangan kulit:
  kostum bersarung tangan (Batman, Iron Man, Miles, Black Panther, Holly) otomatis nyembunyiin.
- `back`: `beatrix-katana-kill-bill` (di belakang badan, gagang di atas bahu).
- `backdrop`: `hoover-bus-little-miss-sunshine` (`public/art/backdrops/`).
- Warna per kostum: angka `0`–`9` di gambar → `colors` item (kunci `<slug>:<angka>` di palet), jadi dua kostum nggak rebutan warna.

## Mode diam & fallback

| Kondisi | Yang tampil |
| --- | --- |
| Normal | Rive bergerak; render loop berhenti sendiri pas di luar layar |
| `prefers-reduced-motion` / Save-Data | `still = true`, lalu render loop di-pause (pose diam) |
| File .riv gagal dimuat | `fallbackImage` (PNG pose) kalau dikasih, kalau nggak kosong |

Rive 2D ringan di HP kelas bawah, jadi nggak ada fallback video lagi.

## Teknis

- Runtime: `@rive-app/react-canvas` (renderer canvas, paling kecil). WASM-nya di-host sendiri: `scripts/copy-rive-wasm.mjs` nyalin ke `public/rive/runtime/` tiap `pnpm dev` / `pnpm build` (di-gitignore).
- Komponen Rive selalu client-only lewat `next/dynamic({ ssr: false })` di `Character2D`.
- Tiap karakter bikin instance view model baru (`useNew`), jadi dua karakter di satu halaman nggak saling ganggu.
- Snapshot buat kartu share / headshot PFP: canvas Rive bisa diambil pakai `canvas.toDataURL()` setelah pose diam.

## Tugas bareng (butuh PR disetujui berdua)

- ~~`lib/types.ts` → `Item.mesh3d` jadi `rig2d`~~: **disetujui & dikerjain A (3 Des, A5).** `Item.rig2d = { socket, value }`,
  `socket` = soket aksesori (`Socket`) atau properti `hair` / `outfit` / `pose` / `backdrop`; `value` = slug item = nilai enum di .riv.
  Daftar slug resmi ada di migration `supabase/migrations/20261209000001_items_seed.sql`: enum di `character.riv` harus pakai slug yang sama.

## Arsip: pipeline 3D (diparkir)

Kode tetap ada dan lolos build, tapi nggak dipakai halaman mana pun selain `/en/styleguide/character-3d`: `three/Character.tsx`, `three/CharacterCanvas.tsx`, `three/contract.ts`, `three/device.ts`, `components/character/CharacterStage.tsx`, `scripts/optimize-glb.ts` (`pnpm models:optimize`). Ringkasnya: GLB rig Mixamo, varian `hair_<id>`/`outfit_<id>`, material `Mat_Outfit*`, empty `socket_*`, kompres meshopt; diuji pakai `Raka_Character_Rigged.glb` (39.748 → 7.946 segitiga, 240 KB). Kalau 3D resmi ditinggal, hapus file-file itu plus paket `three`, `@react-three/*`, `@gltf-transform/*`, `meshoptimizer`.
