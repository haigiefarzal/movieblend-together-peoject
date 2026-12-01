import { describe, expect, it } from 'vitest';
import { buildZip, SAMPLE_CSV } from '@/tests/fixtures/letterboxd';
import { parseZip, ZipImportError } from './zip';

describe('parseZip', () => {
  it('gabungin watched, ratings, diary, likes per judul + tahun', async () => {
    const { films, stats } = await parseZip(buildZip());
    const byName = Object.fromEntries(films.map((f) => [f.name, f]));

    expect(stats).toMatchObject({ watched: 4, diaryEntries: 4, liked: 1, films: 5, skippedRows: 0 });

    // Rating dari ratings.csv menang; tanggal = tontonan diary terbaru; 2 entri diary = 2x nonton.
    expect(byName.Parasite).toEqual({ name: 'Parasite', year: 2019, rating: 4.5, liked: false, watchedOn: '2025-02-28', watchCount: 2 });
    // Judul berkoma tetap utuh; like kebaca.
    expect(byName['Girl, Interrupted']).toMatchObject({ year: 1999, rating: 3, liked: true, watchCount: 1 });
    // Rating rusak (7) di ratings.csv diabaikan, pakai rating diary.
    // Watched Date rusak -> pakai tanggal log entri diary itu.
    expect(byName['Amélie']).toMatchObject({ rating: 3.5, watchedOn: '2025-03-02' });
    // Film yang cuma ada di diary tetap masuk.
    expect(byName['Diary Only']).toMatchObject({ year: 2010, rating: 2.5, watchedOn: '2025-03-01' });
    expect(byName['Unrated Film']).toMatchObject({ rating: undefined, watchCount: 1 });
  });

  it('nggak pernah baca reviews, profile, atau deleted/', async () => {
    const { films } = await parseZip(buildZip());
    const names = films.map((f) => f.name);
    expect(names).not.toContain('Secret');
    expect(names).not.toContain('Deleted Film');
    expect(JSON.stringify(films)).not.toContain('private@example.com');
    expect(JSON.stringify(films)).not.toContain('PRIVATE REVIEW');
  });

  it('bisa baca export yang dibungkus satu folder', async () => {
    const { stats } = await parseZip(buildZip(SAMPLE_CSV, 'letterboxd-someone-2026/'));
    expect(stats.films).toBe(5);
  });

  it('nerima Blob (alur browser)', async () => {
    const { stats } = await parseZip(new Blob([buildZip() as BlobPart]));
    expect(stats.films).toBe(5);
  });

  it('nolak file yang bukan ZIP atau bukan export Letterboxd', async () => {
    await expect(parseZip(new TextEncoder().encode('bukan zip'))).rejects.toMatchObject({ code: 'not_zip' });
    await expect(parseZip(buildZip({ 'random.csv': 'a,b' }))).rejects.toBeInstanceOf(ZipImportError);
    await expect(parseZip(buildZip({ 'random.csv': 'a,b' }))).rejects.toMatchObject({ code: 'not_letterboxd' });
  });

  it('baris tanpa judul dilewati dan dihitung', async () => {
    const { stats } = await parseZip(buildZip({ 'watched.csv': 'Date,Name,Year,Letterboxd URI\n2025-01-01,,2000,x\n2025-01-01,Ok,2000,y' }));
    expect(stats).toMatchObject({ films: 1, skippedRows: 1 });
  });
});
