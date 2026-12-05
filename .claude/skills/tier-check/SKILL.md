---
name: tier-check
description: Pastikan nama tier MovieBlend nggak ditulis langsung di kode, template share, OG image, seed, atau SQL. Pakai sebelum commit atau kalau nyentuh tampilan skor.
---

# /tier-check

1. Jalankan `pnpm tier:check`. Hasil yang benar: 0 temuan.
2. Kalau ada temuan, ganti teks itu dengan `t(tierLabelKey(score, relationship))` dari `lib/engine/tier.ts` (lihat `docs/naming.md`). Di SQL/seed: simpan `score` + `relationship`, jangan label.
3. Jalankan lagi sampai 0 temuan.
