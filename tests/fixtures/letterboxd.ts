import { strToU8, zipSync } from 'fflate';

/**
 * Export Letterboxd BUATAN buat test (bukan data siapa pun). Strukturnya ngikutin export asli:
 * watched/ratings/diary/likes + file yang harus diabaikan (reviews, profile, deleted/...).
 */
export const SAMPLE_CSV = {
  'watched.csv': [
    'Date,Name,Year,Letterboxd URI',
    '2025-01-08,Parasite,2019,https://boxd.it/aaaa',
    '2025-01-08,"Girl, Interrupted",1999,https://boxd.it/bbbb',
    '2025-01-08,Amélie,2001,https://boxd.it/cccc',
    '2025-01-09,Unrated Film,2020,https://boxd.it/dddd',
  ].join('\n'),
  'ratings.csv': [
    'Date,Name,Year,Letterboxd URI,Rating',
    '2025-01-08,Parasite,2019,https://boxd.it/aaaa,4.5',
    '2025-01-08,"Girl, Interrupted",1999,https://boxd.it/bbbb,3',
    '2025-01-08,Amélie,2001,https://boxd.it/cccc,7', // rating rusak -> diabaikan
  ].join('\n'),
  'diary.csv': [
    'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date',
    '2025-01-08,Parasite,2019,https://boxd.it/e1,4,,,2020-01-20',
    '2025-03-01,Parasite,2019,https://boxd.it/e2,5,Yes,,2025-02-28',
    '2025-03-02,Diary Only,2010,https://boxd.it/e3,2.5,,,2025-03-01',
    '2025-03-02,Amélie,2001,https://boxd.it/e4,3.5,,,not-a-date',
  ].join('\n'),
  'likes/films.csv': ['Date,Name,Year,Letterboxd URI', '2025-01-08,"Girl, Interrupted",1999,https://boxd.it/bbbb'].join('\n'),
  'reviews.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Review,Tags,Watched Date\n2025-01-08,Secret,2000,x,5,,PRIVATE REVIEW,,2025-01-01',
  'profile.csv': 'Date Joined,Username,Given Name,Family Name,Email Address\n2025-01-08,someone,,,private@example.com',
  'deleted/diary.csv': 'Date,Name,Year,Letterboxd URI,Rating,Rewatch,Tags,Watched Date\n2025-01-08,Deleted Film,1990,x,1,,,2025-01-01',
};

export function buildZip(files: Record<string, string> = SAMPLE_CSV, prefix = ''): Uint8Array {
  return zipSync(Object.fromEntries(Object.entries(files).map(([name, text]) => [prefix + name, strToU8(text)])));
}

export const SAMPLE_RSS = `<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:letterboxd="https://letterboxd.com" xmlns:tmdb="https://themoviedb.org">
<channel>
  <title>Letterboxd - someone</title>
  <item>
    <title>Parasite, 2019 - ★★★★★</title>
    <link>https://letterboxd.com/someone/film/parasite-2019/</link>
    <guid isPermaLink="false">letterboxd-review-1</guid>
    <letterboxd:watchedDate>2025-02-28</letterboxd:watchedDate>
    <letterboxd:rewatch>Yes</letterboxd:rewatch>
    <letterboxd:filmTitle>Parasite</letterboxd:filmTitle>
    <letterboxd:filmYear>2019</letterboxd:filmYear>
    <letterboxd:memberRating>5.0</letterboxd:memberRating>
    <letterboxd:memberLike>Yes</letterboxd:memberLike>
    <tmdb:movieId>496243</tmdb:movieId>
    <description><![CDATA[<p>review</p>]]></description>
  </item>
  <item>
    <title>Parasite, 2019 - ★★★★</title>
    <link>https://letterboxd.com/someone/film/parasite-2019/1/</link>
    <guid isPermaLink="false">letterboxd-watch-2</guid>
    <letterboxd:watchedDate>2020-01-20</letterboxd:watchedDate>
    <letterboxd:filmTitle>Parasite</letterboxd:filmTitle>
    <letterboxd:filmYear>2019</letterboxd:filmYear>
    <letterboxd:memberRating>4.0</letterboxd:memberRating>
    <letterboxd:memberLike>No</letterboxd:memberLike>
    <tmdb:movieId>496243</tmdb:movieId>
  </item>
  <item>
    <title>Tom &amp; Jerry, 2021</title>
    <link>https://letterboxd.com/someone/film/tom-jerry/</link>
    <guid isPermaLink="false">letterboxd-watch-3</guid>
    <letterboxd:watchedDate>2025-03-05</letterboxd:watchedDate>
    <letterboxd:filmTitle>Tom &amp; Jerry</letterboxd:filmTitle>
    <letterboxd:filmYear>2021</letterboxd:filmYear>
    <tmdb:movieId>587807</tmdb:movieId>
  </item>
  <item>
    <title>Some Series, 2021</title>
    <link>https://letterboxd.com/someone/film/some-series/</link>
    <guid isPermaLink="false">letterboxd-watch-4</guid>
    <letterboxd:filmTitle>Some Series</letterboxd:filmTitle>
    <letterboxd:filmYear>2021</letterboxd:filmYear>
    <tmdb:tvId>12345</tmdb:tvId>
  </item>
  <item>
    <title>mb-7k2q</title>
    <link>https://letterboxd.com/someone/list/mb-7k2q/</link>
    <guid isPermaLink="false">letterboxd-list-99</guid>
  </item>
</channel>
</rss>`;
