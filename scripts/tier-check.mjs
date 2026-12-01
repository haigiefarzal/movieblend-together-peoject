#!/usr/bin/env node
// Nama tier cuma boleh ada di messages/, docs/, CLAUDE.md, dan lib/engine/tier*.ts.
// Di tempat lain (komponen, template share, OG image, seed, SQL) harus lewat tierLabelKey(score, relationship).
import { execFileSync } from 'node:child_process';

const NAMES = [
  'Cinephile Duo', 'Cinephile Couple', 'Popcorn Buddies', 'Movie Pals', 'Wrong Theater', 'Walkout',
  'Duo Sinefil', 'Couple Sinefil', 'Sobat Popcorn', 'Temen Nobar', 'Salah Studio', 'Bubar Jalan',
];
const ALLOWED = [/^messages\//, /^docs\//, /^CLAUDE\.md$/, /^README\.md$/, /^lib\/engine\/tier(\.test)?\.ts$/, /^scripts\/tier-check\.mjs$/, /^\.claude\//];

let out = '';
try {
  out = execFileSync('git', ['grep', '--untracked', '-n', '-I', '-F', ...NAMES.flatMap((n) => ['-e', n])], { encoding: 'utf8' });
} catch (error) {
  if (error.status !== 1) throw error; // 1 = nggak ada yang cocok
}

const hits = out.split('\n').filter(Boolean).filter((line) => !ALLOWED.some((re) => re.test(line.split(':')[0])));
if (hits.length) {
  console.error('Nama tier ditulis langsung (pakai tierLabelKey + t(key)):\n' + hits.join('\n'));
  process.exit(1);
}
console.log('tier-check: 0 nama tier di luar tempat yang diizinkan.');
