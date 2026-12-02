# Moments — momen ketemu dua karakter

Dipakai Reveal (B3) lewat artboard `Duo` di `public/rive/character.riv` (docs/characters.md). Baris = tier dari `tierFor(score)`, kolom = relationship hasil kesepakatan (beda pilihan -> `bestie`). Nama tier di layar selalu dari `tierLabelKey(score, relationship)`.

| Skor | Nama tier (EN / ID) | Bestie | Partner | Rival | Family |
| --- | --- | --- | --- | --- | --- |
| 90–100 | Cinephile Duo / Duo Sinefil — mode Partner: Cinephile Couple / Couple Sinefil | Pelukan sambil loncat | Pelukan + cium pipi, hujan sobekan tiket | Hormat, lalu pelukan | Pelukan + tepuk punggung |
| 75–89 | Popcorn Buddies / Sobat Popcorn | Tos tinggi + bagi popcorn | Gandengan masuk studio | Fist bump | Rangkulan |
| 55–74 | Movie Pals / Temen Nobar | Fist bump | Senderan bahu di kursi bioskop | Salaman erat | Salaman |
| 35–54 | Wrong Theater / Salah Studio | Salaman canggung, terus ketawa | Bagi satu headphone | Adu panco | Salaman |
| 0–34 | Walkout / Bubar Jalan | Perang popcorn | Rebutan remote, terus pelukan | Duel tatapan ala western | Rebutan remote |

## Momen v1 (7) — nilai enum `moment` di artboard `Duo`

`hug`, `high-five-popcorn`, `fist-bump`, `handshake`, `popcorn-fight`, `cheek-kiss`, `shoulder-lean`. Sel yang belum punya klip sendiri pakai klip terdekat.

## Aturan

- `cheek-kiss` cuma boleh diputar kalau dua pihak milih `partner`. Maksimal cium pipi gaya kartun.
- Dua karakter ada di satu timeline artboard `Duo`, jadi otomatis sinkron dari frame 0.
- `prefers-reduced-motion` -> pose akhir diam, tanpa animasi (`still = true`).
- Kartu share pakai snapshot pose akhir + `tierLabelKey(score, relationship)`.
