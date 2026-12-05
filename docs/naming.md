# Naming — MovieBlend

Sumber resmi nama fitur. Teks UI selalu diambil dari `messages/<locale>.json` lewat key di kolom paling kanan; tabel ini cuma referensi. Default locale: `en`.

## Tier skor

Nama tier selalu dihitung dari `tierLabelKey(score, relationship)` di `lib/engine/tier.ts`. Jangan tulis nama tier langsung di komponen, template share, OG image, seed, atau database.

| Skor | Kondisi | EN | ID | Key i18n | `Tier` |
| --- | --- | --- | --- | --- | --- |
| 90–100 | relationship = `partner` | Cinephile Couple | Couple Sinefil | `tier.cinephileCouple` | `cinephile` |
| 90–100 | relationship = `bestie`, `rival`, `family` | Cinephile Duo | Duo Sinefil | `tier.cinephileDuo` | `cinephile` |
| 75–89 | semua mode | Popcorn Buddies | Sobat Popcorn | `tier.popcornBuddies` | `popcorn-buddies` |
| 55–74 | semua mode | Movie Pals | Temen Nobar | `tier.moviePals` | `movie-pals` |
| 35–54 | semua mode | Wrong Theater | Salah Studio | `tier.wrongTheater` | `wrong-theater` |
| 0–34 | semua mode | Walkout | Bubar Jalan | `tier.walkout` | `walkout` |

Aturan: skor dibulatkan dulu (`normalizeScore`), jadi angka yang tampil dan tier-nya selalu sama.

## Mode hubungan

| Key | EN | ID |
| --- | --- | --- |
| `bestie` | Bestie | Bestie |
| `partner` | Partner | Pasangan |
| `rival` | Rival | Rival |
| `family` | Family | Keluarga |

Kalau A dan B milih mode berbeda, pakai `bestie`.

## Rak rekomendasi

| Key | EN | ID |
| --- | --- | --- |
| `shelf.watchTogether` | Watch Together Tonight | Tonton Bareng Malam Ini |
| `shelf.oneHasSeen` | One Has Seen It | Satu Udah, Satu Belum |
| `shelf.comingSoon` | Coming Soon | Segera Tayang |
| `shelf.seenTogether` | Seen Together | Udah Ditonton Berdua |

## Alasan rekomendasi (`recWhy.<key>`)

| Key | EN | ID |
| --- | --- | --- |
| `sharedGenre` | You both love {genre} | Kalian sama-sama suka {genre} |
| `sharedDirector` | From {director}, a favorite of you both | Dari {director}, sutradara favorit kalian berdua |
| `sharedFavorite` | Close to {title}, which you both rated highly | Mirip {title} yang kalian berdua kasih bintang tinggi |
| `oneLoved` | {name} loved this. Show it to {other} | {name} suka banget film ini. Tunjukin ke {other} |
| `similarTo` | Feels like {title} | Rasanya mirip {title} |
| `safePick` | Highly rated and easy to agree on | Rating tinggi, gampang disepakati |
| `releaseIn` | In theaters {date} | Tayang di bioskop {date} |

## Badge film bareng

| Key | EN | ID |
| --- | --- | --- |
| `badge.inSync` | In Sync | Paling Kompak |
| `badge.biggestFight` | Biggest Fight | Paling Berantem |
| `badge.telepathy` | Telepathy | Telepati |

## Identitas

| Key | EN | ID |
| --- | --- | --- |
| `identity.wardrobe` | Wardrobe | Ruang Ganti |
| `identity.decoration` | Decoration | Dekorasi |
| `identity.backdrop` | Backdrop | Latar |
| `identity.aura` | Aura | Aura |
| `identity.duoSet` | Duo Set | Set Duo |
| `identity.tasteUnlocks` | Taste Unlocks | Item Selera |

## Kostum film (Ruang Ganti)

Spesifikasi: [film-costumes.md](film-costumes.md). Nama item = `Karakter – Film` (nama diri, en & id sama; aksesori boleh
diterjemahin: "Soap Bar – Fight Club" / "Sabun – Fight Club"). Judul film = `wardrobe.film.titles.<key>`.

| Key | EN | ID |
| --- | --- | --- |
| `wardrobe.tabs.film` | Film | Film |
| `wardrobe.source.film` | Film Collection | Koleksi Film |
| `wardrobe.film.trialTitle` | Free costume trial | Trial kostum gratis |
| `wardrobe.film.coinsUnit` | coins | koin |
| `wardrobe.coins.title` | Top up coins | Top up koin |
| `wardrobe.rarity.legendary` | Legendary | Legendaris |

## Kontak developer

| Key | EN | ID |
| --- | --- | --- |
| `contact.open` | Contact the developers | Hubungi developer |
| `contact.developer` | Developer {n} | Developer {n} |

## Lobi (fitur sampingan)

| Key | EN | ID |
| --- | --- | --- |
| `lobby.title` | Lobby | Lobi |
| `lobby.inviteToBlend` | Invite to Blend | Ajak Blend |
| `lobby.follow` | Follow | Ikuti |
| `lobby.mutuals` | Mutuals | Mutual |
| `lobby.requestChat` | Ask to chat | Ajak ngobrol |
| `lobby.filmShelf` | Film Shelf | Rak Film |

## Fitur lain

| EN | ID |
| --- | --- |
| Ticket Stub | Tiket Kenangan |
| Movie Night | Malam Nonton |
| Living Blend | Blend Hidup |
| Group Blend | Tongkrongan Blend |
| A24 Devotee · Ghibli Guardian · Horror Gremlin · Festival Duo | Si Paling A24 · Penjaga Ghibli · Gremlin Horor · Duo Festival |
