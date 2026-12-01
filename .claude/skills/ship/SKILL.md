---
name: ship
description: Beresin satu tugas MovieBlend sampai siap di-review - lint, typecheck, test, tes RLS, tier-check, security review, update docs/PROGRESS.md, lalu commit. Pakai kalau user bilang "ship", "beresin", atau tugas udah selesai.
---

# /ship

Jalankan berurutan. Berhenti dan laporkan kalau ada langkah yang gagal; jangan lanjut commit.

1. `pnpm lint && pnpm typecheck && pnpm tier:check && pnpm test`
2. Kalau ada perubahan di `supabase/` atau `tests/db/`: `pnpm test:db` (butuh `DATABASE_URL` ke Postgres lokal; lihat `docs/PROGRESS.md`).
3. Jalankan `/security-review` buat perubahan di branch ini. Beresin temuan yang valid.
4. Update `docs/PROGRESS.md`: centang yang selesai, tulis keputusan baru, dan TODO berikutnya buat Orang A dan B.
5. Cek `git status`: jangan commit `.env*`, export Letterboxd asli, atau data pribadi lain.
6. Commit dengan pesan singkat yang jelas (bahasa Indonesia santai), lalu tanya user mau push / buka PR atau nggak.
