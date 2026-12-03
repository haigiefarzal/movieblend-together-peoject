# Engine — mesin kecocokan MovieBlend

Kode: `lib/engine/` (Orang A). Hasilnya `BlendResult` (lib/types.ts). Konsep & alasan rumusnya: bagian "Mesin kecocokan" di docs/PLAN.md.

## Input

Per orang: daftar `watches` (tmdbId, rating 0.5–5 opsional, liked, watchedOn) + katalog `films` yang udah diperkaya
(`lib/tmdb/details.ts`: genre, sutradara, negara, bahasa, keyword, studio, vote_count). Serial TV nggak ikut (lihat PROGRESS).

## Sub-skor (semua 0..1)

| Sub | Rumus | Catatan implementasi |
| --- | --- | --- |
| R — Rating | `0.5 + ρ/2 · n/(n+10)` | ρ = Pearson rating film yang dirating berdua, n = jumlahnya. n < 2 atau variansi 0 → ρ = 0 (R = 0.5). |
| O — Irisan langka | `Σ_{A∩B} idf / Σ_{A∪B} idf`, `idf(f) = 1 + ln(v_max / (1 + v_f))` | v = `vote_count` TMDB, v_max = terbesar di gabungan. Film tanpa vote_count dianggap 0 (paling langka). |
| D — DNA selera | `(cos(d_A, d_B) + 1) / 2` | `d_U = Σ_f w_Uf · x_f`. Lihat bobot di bawah. |
| V — Vibe | – | Nyusul setelah launch (embedding). Selama belum ada, bobotnya dibagi rata ke yang lain. |

**Vektor fitur film `x_f`** (sparse, `lib/engine/features.ts`):

| Fitur | Bobot |
| --- | --- |
| `genre:<id>` | 1.0 |
| `director:<id>` | 1.5 |
| `decade:<1990>` | 0.5 |
| `country:<ISO>` | 0.5 |
| `lang:<iso639>` | 0.5 |
| `keyword:<id>` | 0.25 (maks 15 keyword per film) |
| `company:<id>` | 0.25 |

**Bobot tontonan `w_Uf`** = `(r_Uf − r̄_U)` kalau dirating, + 0.3 tiap film yang ditonton (minat), + 0.5 kalau di-like.
Tambahan 0.3 itu keputusan implementasi: tanpa itu, orang yang ngasih semua film 4★ punya vektor nol.

## Gabungan + kalibrasi

```latex
S = 100\cdot\sigma\!\left(k\,\big(\textstyle\sum_i \hat w_i s_i - c\big)\right)
```

- Bobot awal `R .35 · O .20 · D .30 · V .15`; film yang dirating berdua < 10 → `R .15 · D .45`.
  `ŵ` = bobot dinormalisasi ulang ke sub-skor yang ada (V belum ada → dibagi ke R, O, D).
- `k`, `c` di `lib/engine/config.ts`. Nilai sementara `k = 8`, `c = 0.51` dipilih dari 200 pasangan sintetis
  (A vs A ≥ 97; pasangan acak median ~45, mayoritas 35–55; pasangan "teman" ~70+). Kalibrasi asli pakai `pnpm engine:calibrate` + 20 pasangan teman (format di bawah).
- Skor yang ditampilkan dan tier sama-sama dari `normalizeScore` (dibulatkan), jadi `Math.round(score)` = angka di layar.

## Keyakinan

| Label | Syarat |
| --- | --- |
| `high` | ≥ 30 film dirating berdua, atau dua-duanya import ZIP dan ≥ 15 dirating berdua |
| `medium` | ≥ 10 film dirating berdua, atau dua-duanya ≥ 40 film |
| `low` | selain itu |

## Alasan & persona

Selalu key i18n + parameter (`{ key, params }`), teks di `messages/<locale>.json`. Copywriting persona & alasan = tugas bareng.

- `reasons.match`: `reason.match.bothLoved` (film yang dua-duanya kasih ≥ 4.5) → `sharedDirector` → `sharedGenre`.
- `reasons.differ`: `reason.differ.biggestFight` (selisih rating terbesar ≥ 2) → `genreSplit` → `fewShared`.
- `reasons.fun`: `reason.fun.telepathy` (film yang ditonton di minggu ISO yang sama) → `rareOverlap` (film bareng paling langka) → `sharedCount`.
- Persona per orang (`persona.*`): `ghibliGuardian` (≥ 4 film Studio Ghibli), `a24Devotee` (≥ 6 film A24), `horrorGremlin` (≥ 25% horor), selain itu `eclectic`.
- Persona duo (`duoPersona.*`): `festivalDuo` (dua-duanya ≥ 35% film non-Inggris dengan < 5.000 vote), `same` (persona sama, param `persona`), selain itu `eclectic`.

## Kalibrasi asli

`pnpm engine:calibrate <pairs.csv>` dengan `TMDB_READ_TOKEN`. CSV:

```csv
a,b,human
~/exports/letterboxd-ayu.zip,~/exports/letterboxd-budi.zip,8
rss:ayu,rss:citra,4
```

`human` = nilai "seberapa cocok" 1–10 versi pasangan itu. Skrip nyari `k`, `c` dengan korelasi Spearman tertinggi terhadap
nilai manusia, dengan syarat tiap orang vs dirinya sendiri ≥ 97, lalu nyetak nilai baru buat `lib/engine/config.ts`.
Export ZIP teman = data pribadi: simpan di luar repo, jangan di-commit.
