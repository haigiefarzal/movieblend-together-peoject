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
