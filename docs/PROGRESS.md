# PROGRESS — MovieBlend

Log kerja bareng. Claude Code update file ini tiap selesai satu tugas, jadi sesi baru langsung tahu posisi terakhir.

## Status sekarang

- Hari ke: 1 dari 14 (launch v1: Senin 14 Des 2026; Lobi beta: 15–21 Des 2026)
- Gerbang berikutnya: Fondasi jalan (repo, Supabase, RLS, auth, CI)

## Selesai

- [x] Ganti nama tier ke Cinephile Duo/Couple, Popcorn Buddies, Movie Pals, Wrong Theater, Walkout (lib/engine/tier.ts)
- [x] Kontrak rekomendasi berdasarkan Blend: Shelves, Rec, RecWhy, MovieNightQuery (lib/types.ts), togetherScore + rankTogether (lib/recs/together.ts), spesifikasi docs/recs.md

## Keputusan

- Tier dihitung dari score + relationship saat dibaca; label tidak disimpan di database.
- Rak "Tonton Bareng" diurut pakai 0.6 x prediksi terendah + 0.4 x rata-rata, biar nggak ada yang tersiksa.

## TODO berikutnya

- Orang A:
- Orang B:
