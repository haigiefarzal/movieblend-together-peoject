/**
 * Kalibrasi k & c mesin skor dari pasangan teman asli (docs/engine.md).
 *   TMDB_READ_TOKEN=... pnpm engine:calibrate pairs.csv
 * CSV: a,b,human  (a/b = path ZIP export atau rss:<username>, human = 1..10)
 * Hasilnya dicetak; salin k & c ke lib/engine/config.ts kalau masuk akal.
 */
import { existsSync, readFileSync } from 'node:fs';
import Papa from 'papaparse';
import { ENGINE_CONFIG } from '../lib/engine/config';
import { fitCalibration } from '../lib/engine/calibrate';
import { calibrated, rawScore, subScores } from '../lib/engine/score';
import type { EngineProfile, FilmFeatures } from '../lib/engine/types';
import { loadProfile, tmdbFromEnv } from './lib-profile';

if (existsSync('.env.local')) process.loadEnvFile('.env.local');
const [csvPath] = process.argv.slice(2);
if (!csvPath) {
  console.error('Pakai: pnpm engine:calibrate <pairs.csv>  (kolom: a,b,human)');
  process.exit(2);
}

const rows = Papa.parse<{ a: string; b: string; human: string }>(readFileSync(csvPath, 'utf8'), { header: true, skipEmptyLines: true }).data;
const tmdb = tmdbFromEnv();
const catalog = new Map<number, FilmFeatures>();
const profiles = new Map<string, EngineProfile>();
const load = async (spec: string) => {
  const key = spec.trim();
  if (!profiles.has(key)) profiles.set(key, await loadProfile(key, tmdb, catalog));
  return profiles.get(key) as EngineProfile;
};

const pairs: { label: string; raw: number; human: number }[] = [];
for (const row of rows) {
  const human = Number(row.human);
  if (!row.a || !row.b || !(human >= 1 && human <= 10)) {
    console.warn('Baris dilewati (kolom kurang atau human bukan 1..10):', row);
    continue;
  }
  const a = await load(row.a);
  const b = await load(row.b);
  const { sub, coRatedCount } = subScores(a, b, catalog);
  pairs.push({ label: `${row.a} × ${row.b}`, raw: rawScore(sub, coRatedCount), human });
}
const selfRaws = [...profiles.values()].map((p) => {
  const { sub, coRatedCount } = subScores(p, p, catalog);
  return rawScore(sub, coRatedCount);
});

const fit = fitCalibration(pairs, selfRaws);
console.log(`\n${pairs.length} pasangan, ${profiles.size} profil, ${catalog.size} film`);
console.log(`Spearman urutan mesin vs manusia: ${fit.spearman.toFixed(2)} (di bawah ~0.5 = bobot R/O/D perlu dicek, bukan k/c)`);
console.log(`Sekarang  k=${ENGINE_CONFIG.k} c=${ENGINE_CONFIG.c}`);
console.log(`Usulan    k=${fit.k} c=${fit.c}  (rata-rata meleset ${fit.rmse.toFixed(1)} poin)\n`);
for (const p of pairs) {
  console.log(`${p.label}: manusia ${p.human * 10} | sekarang ${calibrated(p.raw).toFixed(0)} | usulan ${calibrated(p.raw, fit).toFixed(0)}`);
}
