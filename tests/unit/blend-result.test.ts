import { createElement, type ComponentProps, type ReactElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { NextIntlClientProvider, createTranslator } from 'next-intl';
import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import id from '@/messages/id.json';
import { duoPersonaText, fightRatings, subValue } from '@/components/blend/BlendInsights';
import { BlendLive } from '@/components/blend/BlendLive';
import { BlendShelves } from '@/components/blend/BlendShelves';
import { nextPollDelay, POLL_DELAYS_MS, versionGate } from '@/components/blend/poll';
import { RecCard } from '@/components/blend/RecCard';
import { SharePanel } from '@/components/blend/SharePanel';
import { hasPoster, withPosters } from '@/components/blend/shelves';
import { SeenTogether } from '@/components/blend/SeenTogether';
import { shareStatus } from '@/components/blend/share-status';
import { displayName, filmTitle, filmYear, genreLabel, percent, reasonText, recWhyText, type Translate, type Viewer } from '@/components/blend/text';
import { blendStorySlides, SLIDE_MS } from '@/components/story/slides';
import { StoryShell } from '@/components/story/StoryShell';
import { tierLabelKey } from '@/lib/engine/tier';
import type { Rec, SharedWatch, Shelves } from '@/lib/types';

/** Teks, slide cerita, polling, dan kartu halaman hasil Blend (B4, Orang B tiruan/haigie). */

const tEn = createTranslator({ locale: 'en', messages: en }) as unknown as Translate;
const tId = createTranslator({ locale: 'id', messages: id }) as unknown as Translate;
const viewerB: Viewer = { you: 'b', names: { a: '@reelrosa', b: 'You' } };
const viewerA: Viewer = { you: 'a', names: { a: 'You', b: '@popcornpilot' } };
const fmt = (iso: string) => `D(${iso})`;

function rec(over: Partial<Rec> = {}): Rec {
  return {
    film: { tmdbId: 1, title: 'TMDB Title', year: 2023, posterPath: '/p.jpg' },
    synopsis: 'A short synopsis.',
    forA: 0.913,
    forB: 0.5,
    together: 0.7,
    why: { key: 'sharedGenre', params: { genre: 'horror' } },
    letterboxdUrl: 'https://letterboxd.com/tmdb/1',
    byRegion: [
      { region: 'ID', releaseDate: '2023-03-14', providers: ['Netflix'] },
      { region: 'ID', releaseDate: '2023-03-14', providers: ['Netflix'] },
    ],
    ...over,
  };
}

function render(el: ReactElement, locale: 'en' | 'id' = 'en'): string {
  // Tipe props provider wajib `children`, tapi lint minta children lewat argumen ketiga createElement.
  const Provider = NextIntlClientProvider as (props: Omit<ComponentProps<typeof NextIntlClientProvider>, 'children'>) => ReactElement;
  return renderToStaticMarkup(createElement(Provider, { locale, messages: locale === 'en' ? en : id, timeZone: 'UTC' }, el));
}

describe('teks halaman hasil', () => {
  it('genre slug diterjemahin, slug asing apa adanya', () => {
    expect(genreLabel(tEn, 'scienceFiction')).toBe('sci-fi');
    expect(genreLabel(tId, 'horror')).toBe(id.genre.horror);
    expect(genreLabel(tEn, 'k-drama')).toBe('k-drama');
    expect(genreLabel(tEn, 7)).toBe('');
  });

  it('alasan sharedGenre pakai nama genre, bukan slug', () => {
    expect(reasonText(tEn, { key: 'reason.match.sharedGenre', params: { genre: 'scienceFiction' } }, viewerB)).toBe('You meet in sci-fi');
  });

  it('genreSplit ditulis dari sudut pandang yang baca', () => {
    const ref = { key: 'reason.differ.genreSplit', params: { genre: 'romance', fan: 'a' } };
    // fan = a (A sering nonton) → B yang jarang. Dibaca B: "You skip"; dibaca A: "@popcornpilot skips".
    expect(reasonText(tEn, ref, viewerB)).toBe('You skip a lot of romance');
    expect(reasonText(tEn, ref, viewerA)).toBe('@popcornpilot skips a lot of romance');
    expect(reasonText(tId, ref, viewerA)).toBe('@popcornpilot jarang nonton romansa');
  });

  it('oneLoved: kalimat beda buat yang belum & udah nonton, nama dari viewer (server boleh kosong)', () => {
    const why = { key: 'oneLoved' as const, params: { name: '', other: '' } };
    expect(recWhyText(tEn, why, viewerB, { recommendedTo: 'b', formatDate: fmt })).toBe('@reelrosa loved this. Ask them to show you');
    expect(recWhyText(tEn, why, viewerB, { recommendedTo: 'a', formatDate: fmt })).toBe('You loved this. Show it to @reelrosa');
  });

  it('releaseIn: tanggal ISO diformat di UI', () => {
    expect(recWhyText(tEn, { key: 'releaseIn', params: { date: '2027-01-02' } }, viewerB, { formatDate: fmt })).toBe('In theaters D(2027-01-02)');
  });

  it('judul Letterboxd menang, tahun 0 = nggak diketahui, persen dijepit', () => {
    expect(filmTitle({ tmdbId: 1, title: 'TMDB', year: 0, letterboxdTitle: 'LB' })).toBe('LB');
    expect(filmTitle({ tmdbId: 1, title: 'TMDB', year: 0, letterboxdTitle: '  ' })).toBe('TMDB');
    expect(filmYear({ tmdbId: 1, title: 'x', year: 0 })).toBeNull();
    expect([percent(0.913), percent(1.4), percent(-1), percent(Number.NaN)]).toEqual([91, 100, 0, 0]);
  });

  it('nama tampil: @username, kalau kosong "You" / "Your Blend mate"', () => {
    expect(displayName(tEn, 'rosa', 'a', 'b')).toBe('@rosa');
    expect(displayName(tEn, null, 'b', 'b')).toBe(en.reveal.you);
    expect(displayName(tEn, null, 'a', 'b')).toBe(en.reveal.mate);
  });

  it('persona duo "same", nilai Paling Berantem, sub-skor', () => {
    expect(duoPersonaText(tEn as never, { a: 'horrorGremlin', b: 'horrorGremlin', duo: 'same' })).toBe('Double Horror Gremlin');
    expect(fightRatings({ key: 'reason.differ.biggestFight', params: { title: 'X', ratingA: 4.5, ratingB: 1 } })).toEqual({ a: 4.5, b: 1, title: 'X' });
    expect(fightRatings({ key: 'reason.differ.biggestFight', params: { title: 'X', ratingA: 9, ratingB: 1 } })).toBeNull();
    expect(fightRatings({ key: 'reason.differ.fewShared', params: { count: 2 } })).toBeNull();
    expect([subValue(0.784), subValue(2), subValue(undefined), subValue(Number.NaN)]).toEqual([78, 100, 0, 0]);
  });
});

describe('polling rak', () => {
  it('8 → 15 → 30 detik lalu berhenti', () => {
    expect([0, 1, 2, 3].map(nextPollDelay)).toEqual([8000, 15000, 30000, null]);
    expect(POLL_DELAYS_MS).toHaveLength(3);
    expect([nextPollDelay(-1), nextPollDelay(1.5)]).toEqual([null, null]);
  });
});

// Tipe props BlendLive wajib `children`, tapi lint minta children lewat argumen ketiga createElement.
const Live = BlendLive as (props: Omit<ComponentProps<typeof BlendLive>, 'children'>) => ReactElement;

describe('share vs polling', () => {
  it('jawaban polling yang mulai sebelum perubahan share (mulai simpan / hasil simpan) dibuang', () => {
    const gate = versionGate();
    const pollA = gate.stamp();
    expect(gate.fresh(pollA)).toBe(true);
    gate.bump(); // panel mulai nyimpen "sembunyikan nama"
    expect(gate.fresh(pollA)).toBe(false);
    const pollB = gate.stamp(); // polling yang mulai pas simpan lagi jalan
    gate.bump(); // hasil simpan masuk
    expect(gate.fresh(pollB)).toBe(false);
    const pollC = gate.stamp(); // polling setelah simpan kelar = data segar, boleh dipakai
    expect(gate.fresh(pollC)).toBe(true);
  });

  it('panel share: format = radio asli (satu tab stop + panah), tanpa role buatan', () => {
    const share = { public: false, hideRatings: false, hideUsernames: false, yours: { public: false, hideRatings: false, hideUsernames: false }, partnerPublic: false };
    const html = render(
      createElement(Live, { blendId: 'b1', initialShare: share, fixture: { status: 'ready', shelves: null } }, createElement(SharePanel, { partnerName: '@rosa', fixture: true })),
    );
    expect(html.match(/type="radio"/g)).toHaveLength(4);
    expect(html).not.toContain('role="radiogroup"');
    expect(html).toContain(`<legend class="sr-only">${en.sharePanel.format}</legend>`);
    expect(html.match(/checked=""/g)).toHaveLength(1);
  });
});

describe('status link publik', () => {
  const s = (pub: boolean, mine: boolean, partner: boolean) => shareStatus({ public: pub, yours: { public: mine }, partnerPublic: partner });
  it('publik cuma kalau dua-duanya setuju', () => {
    expect(s(true, true, true)).toBe('public');
    expect(s(false, true, false)).toBe('waiting');
    expect(s(false, false, true)).toBe('asked');
    expect(s(false, false, false)).toBe('private');
  });
});

describe('slide cerita Blend', () => {
  const shelves: Shelves = {
    watchTogether: [rec({ film: { tmdbId: 1, title: 'A', year: 2020, posterPath: '/a.jpg' } }), rec({ film: { tmdbId: 2, title: 'B', year: 2020, posterPath: '/b.jpg' } }), rec({ film: { tmdbId: 3, title: 'C', year: 2020, posterPath: '/c.jpg' } }), rec({ film: { tmdbId: 4, title: 'D', year: 2020, posterPath: '/d.jpg' } })],
    oneHasSeen: [],
    comingSoon: [],
    seenTogether: [
      { film: { tmdbId: 10, title: 'S1', year: 2020 }, ratingA: 4, ratingB: 4, badge: 'in-sync' },
      { film: { tmdbId: 11, title: 'S2', year: 2020 }, ratingA: 4, ratingB: 4, badge: 'in-sync' },
      { film: { tmdbId: 12, title: 'S3', year: 2020 }, ratingA: 5, ratingB: 1, badge: 'biggest-fight' },
      { film: { tmdbId: 13, title: 'S4', year: 2020 }, ratingA: 3, ratingB: 4 },
    ],
  };

  it('tier dari tierLabelKey dengan skor yang udah dibulatkan', () => {
    const slides = blendStorySlides({ score: 89.6, relationship: 'partner', shelves: null });
    const tier = slides.find((s) => s.kind === 'tier');
    expect(tier && 'tierKey' in tier ? tier.tierKey : null).toBe(tierLabelKey(90, 'partner'));
    expect(tier && 'tierKey' in tier ? tier.tierKey : null).toBe('tier.cinephileCouple');
    expect(slides[0]).toEqual({ kind: 'score', score: 90 });
  });

  it('rak belum jadi = tanpa slide badge & Tonton Bareng, ringkasan tetap di akhir', () => {
    const kinds = blendStorySlides({ score: 50, relationship: 'bestie', shelves: null }).map((s) => s.kind);
    expect(kinds).toEqual(['score', 'tier', 'reason', 'reason', 'reason', 'personas', 'summary']);
  });

  it('badge: satu per jenis; Tonton Bareng: maks 3, urut rak', () => {
    const slides = blendStorySlides({ score: 70, relationship: 'family', shelves });
    const badges = slides.find((s) => s.kind === 'badges');
    expect(badges && 'items' in badges ? badges.items.map((w) => w.film.tmdbId) : []).toEqual([10, 12]);
    const tonight = slides.find((s) => s.kind === 'tonight');
    expect(tonight && 'recs' in tonight ? tonight.recs.map((r) => r.film.tmdbId) : []).toEqual([1, 2, 3]);
  });

  it('ringkasan (bisa di-screenshot) nggak bawa rating apa pun', () => {
    const summary = blendStorySlides({ score: 70, relationship: 'family', shelves }).at(-1);
    expect(summary?.kind).toBe('summary');
    expect(JSON.stringify(summary)).not.toMatch(/rating|forA|forB/);
    expect(SLIDE_MS.summary).toBe(0);
  });
});

describe('cerita: navigasi di ujung', () => {
  const slides = [0, 1, 2].map((i) => ({ key: `s${i}`, durationMs: 0, srText: `slide ${i}`, content: createElement('p', null, `isi ${i}`) }));
  const shell = (initial: number) => render(createElement(StoryShell, { open: true, onClose: () => {}, label: 'Cerita', slides, initial }));

  it('slide terakhir: "berikutnya" aria-disabled, bukan disabled (fokus keyboard nggak jatuh ke luar)', () => {
    const html = shell(2);
    expect(html).not.toMatch(/<button[^>]*\sdisabled=""/);
    expect(html.match(new RegExp(`aria-label="${en.story.next}" aria-disabled="true"`, 'g'))?.length).toBeGreaterThanOrEqual(1);
    expect(html).not.toMatch(new RegExp(`aria-label="${en.story.prev}" aria-disabled`));
  });

  it('slide pertama: "sebelumnya" aria-disabled', () => {
    const html = shell(0);
    expect(html).toMatch(new RegExp(`aria-label="${en.story.prev}" aria-disabled="true"`));
    expect(html).not.toMatch(new RegExp(`aria-label="${en.story.next}" aria-disabled`));
  });
});

describe('kartu tanpa poster', () => {
  const noPoster = rec({ film: { tmdbId: 9, title: 'Ghost Poster', year: 2024, posterPath: '' } });

  it('disaring dari tiga rak rekomendasi; seenTogether dibiarin (bukan kartu rekomendasi)', () => {
    const shelves: Shelves = {
      watchTogether: [rec(), noPoster],
      oneHasSeen: [{ ...noPoster, recommendedTo: 'a' }],
      comingSoon: [noPoster, rec({ film: { tmdbId: 2, title: 'B', year: 2027, posterPath: '/b.jpg' } })],
      seenTogether: [{ film: { tmdbId: 3, title: 'Seen', year: 2020 }, ratingA: 4, ratingB: 4 }],
    };
    const out = withPosters(shelves);
    expect(out.watchTogether.map((r) => r.film.tmdbId)).toEqual([1]);
    expect(out.oneHasSeen).toEqual([]);
    expect(out.comingSoon.map((r) => r.film.tmdbId)).toEqual([2]);
    expect(out.seenTogether).toHaveLength(1);
    expect(hasPoster({ film: { tmdbId: 1, title: 'x', year: 2020, posterPath: '   ' } })).toBe(false);
  });

  it('RecCard tanpa poster nggak dirender (dan nggak error)', () => {
    expect(render(createElement(RecCard, { rec: noPoster, shelf: 'watchTogether', viewer: viewerB }))).toBe('');
  });

  it('rak di halaman nggak nampilin kartu tanpa poster, hitungan rak ikut', () => {
    const share = { public: false, hideRatings: false, hideUsernames: false, yours: { public: false, hideRatings: false, hideUsernames: false }, partnerPublic: false };
    const shelves: Shelves = { watchTogether: [rec(), noPoster], oneHasSeen: [], comingSoon: [], seenTogether: [] };
    const html = render(createElement(Live, { blendId: 'b1', initialShare: share, fixture: { status: 'ready', shelves } }, createElement(BlendShelves, { viewer: viewerB })));
    expect(html).not.toContain('Ghost Poster');
    expect(html).toContain('TMDB Title');
  });
});

describe('rating ikut format angka locale', () => {
  it('Paling Berantem: 3,5 di id, 3.5 di en', () => {
    const ref = { key: 'reason.differ.biggestFight', params: { title: 'X', ratingA: 3.5, ratingB: 1 } } as const;
    expect(reasonText(tId, ref, viewerB)).toBe('X: 3,5★ vs 1★');
    expect(reasonText(tEn, ref, viewerB)).toBe('X: 3.5★ vs 1★');
  });
});

describe('kartu rak', () => {
  it('kartu rekomendasi: link Letterboxd tab baru, region digabung, label JustWatch, dua prediksi', () => {
    const html = render(createElement(RecCard, { rec: rec({ film: { tmdbId: 5, title: 'TMDB', year: 2023, posterPath: '/p.jpg', letterboxdTitle: 'LB Title' } }), shelf: 'watchTogether', viewer: viewerB, rank: 1 }));
    expect(html).toContain('href="https://letterboxd.com/tmdb/1"');
    expect(html).toMatch(/target="_blank" rel="noopener noreferrer"/);
    expect(html).toContain('LB Title');
    expect(html).toContain('Streaming data: JustWatch');
    expect(html.match(/Indonesia/g)).toHaveLength(1);
    expect(html).toContain('91%');
    expect(html).toContain('50%');
    expect(html).toContain('You both love horror');
    expect(html).toContain('Number 1');
  });

  it('Satu Udah, Satu Belum: prediksi cuma buat yang belum nonton', () => {
    const html = render(createElement(RecCard, { rec: rec({ recommendedTo: 'b', why: { key: 'oneLoved', params: { name: 'reelrosa', other: '' } } }), shelf: 'oneHasSeen', viewer: viewerB }));
    expect(html).toContain('50%');
    expect(html).not.toContain('91%');
    expect(html).toContain('@reelrosa loved this. Ask them to show you');
  });

  it('tanpa platform = tanpa label JustWatch', () => {
    const html = render(createElement(RecCard, { rec: rec({ byRegion: [{ region: 'US', releaseDate: '2027-01-02' }] }), shelf: 'comingSoon', viewer: viewerB }), 'id');
    expect(html).not.toContain(id.recCard.streamingSource);
    expect(html).toContain('Tayang ');
  });

  it('Udah Ditonton Berdua: kartu besar satu per badge, sisanya daftar + "lihat lagi"', () => {
    const items: SharedWatch[] = [
      { film: { tmdbId: 1, title: 'Sync1', year: 2020, posterPath: '/a.jpg' }, ratingA: 4, ratingB: 4, badge: 'in-sync' },
      { film: { tmdbId: 2, title: 'Sync2', year: 2020, posterPath: '/b.jpg' }, ratingA: 3, ratingB: 3, badge: 'in-sync' },
      ...Array.from({ length: 14 }, (_, i): SharedWatch => ({ film: { tmdbId: 100 + i, title: `Film${i}`, year: 2021, posterPath: '/c.jpg' }, ratingA: 3.5 })),
    ];
    const html = render(createElement(SeenTogether, { items, viewer: viewerB }));
    expect(html.match(/You gave it the exact same rating/g)).toHaveLength(1);
    expect(html).toContain('Sync2');
    expect(html).toContain('Show more (3 left)');
    expect(html).toContain('You: no rating');
    expect(html).toContain('3.5★');
  });
});
