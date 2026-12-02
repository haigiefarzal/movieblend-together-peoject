/**
 * Cek gerbang "Data masuk": berapa persen film dari export ZIP Letterboxd yang ketemu TMDB ID-nya.
 *
 *   TMDB_READ_TOKEN=... pnpm match:report ~/Downloads/letterboxd-<user>-<tanggal>.zip
 *   (atau isi TMDB_READ_TOKEN di .env.local)
 *
 * Cuma baca ZIP di mesin sendiri dan nanya TMDB (judul + tahun). Nggak nulis ke database.
 * Serial TV (anime, drama) yang ada di katalog Letterboxd dipisah dan nggak dihitung sebagai film.
 * Exit 0 kalau >= 95% film ketemu, exit 1 kalau di bawahnya.
 */
import { existsSync, readFileSync } from 'node:fs';
import { parseZip } from '../lib/import/zip';
import { createTmdbClient } from '../lib/tmdb/client';
import { matchFilms, MATCH_THRESHOLD } from '../lib/tmdb/match';

const TARGET = 0.95;

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const [zipPath] = process.argv.slice(2);
const token = process.env.TMDB_READ_TOKEN;

if (!zipPath || !token) {
  console.error('Pakai: TMDB_READ_TOKEN=<token> pnpm match:report <path ke export.zip>');
  process.exit(2);
}

const { films, stats } = await parseZip(readFileSync(zipPath));
console.log(`ZIP: ${stats.films} film unik (${stats.watched} watched, ${stats.rated} dirating, ${stats.diaryEntries} entri diary, ${stats.liked} like)`);

const tmdb = createTmdbClient({ token });
let done = 0;
const results = await matchFilms(films, {
  concurrency: 4,
  search: (params) => tmdb.searchMovie(params),
  searchTv: (params) => tmdb.searchTv(params),
  alternativeTitles: (id) => tmdb.alternativeTitles(id),
  cache: {
    async get() {
      return new Map();
    },
    async set(rows) {
      done += rows.length;
    },
  },
});

const matched = results.filter((r) => r.status === 'matched');
const tv = results.filter((r) => r.status === 'tv');
const review = results.filter((r) => r.status === 'needs_review');
const movies = films.length - tv.length;
const rate = movies ? matched.length / movies : 0;

console.log(`\nFilm ketemu: ${matched.length}/${movies} = ${(rate * 100).toFixed(1)}% (target ${TARGET * 100}%, ambang skor ${MATCH_THRESHOLD}, dicari ${done})`);
if (tv.length) {
  console.log(`\nSerial TV (nggak dihitung sebagai film): ${tv.length}`);
  for (const r of tv) console.log(`  - ${r.name} (${r.year ?? '?'}) -> tmdb tv ${r.tvId}`);
}
if (review.length) {
  console.log('\nPerlu dicek:');
  for (const r of review) console.log(`  - ${r.name} (${r.year ?? '?'})${r.score !== null ? `  skor terbaik ${r.score}` : '  nggak ada kandidat'}`);
}
const weak = matched.filter((r) => r.score < 1);
if (weak.length) {
  console.log('\nKetemu tapi skornya < 1 (cek manual kalau sempat):');
  for (const r of weak) console.log(`  - ${r.name} (${r.year ?? '?'}) -> tmdb ${r.tmdbId}  skor ${r.score}`);
}
process.exit(rate >= TARGET ? 0 : 1);
