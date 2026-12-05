import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { styleguideEnabled } from '../../gate';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { BlendResultView } from '@/components/blend/BlendResultView';
import { DashboardView } from '@/components/blend/DashboardView';
import { InviteCreator } from '@/components/blend/InviteCreator';
import { InviteShell, InviteView } from '@/components/blend/InviteView';
import { NavIsland } from '@/components/nav/NavIsland';
import { Onboarding } from '@/components/onboarding/Onboarding';
import { SettingsView } from '@/components/settings/SettingsView';
import { Stripes } from '@/components/ui/Stripes';
import { SceneBackdrop } from '@/components/ui/SceneBackdrop';
import { regionOptions, timeZoneOptions } from '../../../_lib/regions';
import {
  TOKEN,
  blendPage,
  blendShelves,
  blends,
  emptyShelves,
  iso,
  loadoutB,
  meNew,
  meVerified,
  profileBadges,
  profileFixture,
  wardrobeItems,
  wardrobeItemsNew,
  coinPacksFixture,
  filmEnded,
  filmTrial,
  wardrobeLoadout,
  alsoFixture,
  diaryFixture,
  filmDetailFixture,
  neighborsFixture,
} from '../fixtures';
import { DiaryView } from '@/components/films/DiaryView';
import { FilmDetailView } from '@/components/films/FilmDetailView';
import { diaryStats, paginate, sortDiary, type DiarySort } from '@/lib/films/diary';
import { ProfileView } from '@/components/identity/ProfileView';
import { WardrobeView } from '@/components/identity/WardrobeView';
import type { WardrobeTab } from '@/components/identity/wardrobe';
import { DEFAULT_LOADOUT } from '@/lib/profile/public';
import { PublicBlendView } from '@/components/blend/PublicBlendView';
import { LobbyFixture } from '@/components/lobby/LobbyFixture';

export const metadata: Metadata = { title: 'Views', robots: { index: false } };

type View = (locale: string) => ReactNode | Promise<ReactNode>;

function diaryData(locale: string, sort: DiarySort, pageNo: number) {
  const p = paginate(sortDiary(diaryFixture, sort, locale), pageNo);
  return { films: p.items, sort, page: p.page, pages: p.pages, stats: diaryStats(diaryFixture) };
}

/** Tampilan halaman pakai data contoh (QA visual & screenshot tanpa Supabase). Bukan halaman produk. */
const VIEWS: Record<string, View> = {
  home: () => <App scene><DashboardView me={meVerified} blends={blends} diary={diaryFixture.slice(0, 8)} neighbors={neighborsFixture} /></App>,
  'home-shelf-public': () => <App scene><DashboardView me={meVerified} blends={blends} diary={diaryFixture.slice(0, 8)} neighbors={[]} shelfPublic /></App>,
  'home-new': () => <App scene><DashboardView me={meNew} blends={[]} /></App>,
  films: (l) => (
    <App>
      <DiaryView data={diaryData(l, 'recent', 1)} />
    </App>
  ),
  'films-rating': (l) => (
    <App>
      <DiaryView data={diaryData(l, 'rating', 2)} />
    </App>
  ),
  'films-empty': () => <App><DiaryView data={{ films: [], sort: 'recent', page: 1, pages: 1, stats: diaryStats([]) }} /></App>,
  film: () => <App><FilmDetailView film={filmDetailFixture} also={alsoFixture} shelfPublic={false} /></App>,
  'film-unwatched': () => <App><FilmDetailView film={{ ...filmDetailFixture, watch: null, overview: null, originalTitle: null }} also={{ people: [], total: 0 }} shelfPublic /></App>,
  'film-verify': () => <App><FilmDetailView film={filmDetailFixture} also="verify" shelfPublic={false} /></App>,
  'home-verify': () => <App scene><DashboardView me={meVerified} blends={blends} diary={diaryFixture.slice(0, 8)} neighbors="verify" /></App>,
  'film-teen': () => <App><FilmDetailView film={filmDetailFixture} also="hidden" shelfPublic={false} /></App>,
  'home-lobby': () => <App scene><DashboardView me={meVerified} blends={blends} lobby /></App>,
  'start-new': (l) => <App><Onboarding me={meNew} regions={regionOptions(l)} timeZones={timeZoneOptions()} next={null} email="rafi.fixture@example.com" self={`/${l}/start`} /></App>,
  'start-code': (l) => (
    <App>
      <Onboarding
        me={{ ...meNew, region: 'ID', timeZone: 'Asia/Jakarta', signatureColor: '#198294', claim: { username: 'popcornpilot', code: 'MB-7K2Q', expiresAt: iso(0.08) } }}
        regions={regionOptions(l)}
        timeZones={timeZoneOptions()}
        next={null}
      />
    </App>
  ),
  'start-ready': (l) => <App><Onboarding me={meVerified} regions={regionOptions(l)} timeZones={timeZoneOptions()} next={`/${l}/invite/${TOKEN}`} /></App>,
  'blend-new': () => (
    <App>
      <div className="mx-auto flex max-w-2xl flex-col gap-8">
        <InviteCreator turnstileSiteKey={undefined} />
      </div>
    </App>
  ),
  'invite-anon': (l) => <InviteView locale={l} token={TOKEN} state="pending" expiresAt={iso(5)} inviter={{ name: 'reelrosa', verified: true, loadout: loadoutB }} viewer="anon" />,
  'invite-ready': (l) => <InviteView locale={l} token={TOKEN} state="pending" expiresAt={iso(5)} inviter={{ name: 'reelrosa', verified: true, loadout: loadoutB }} viewer="ready" email="rafi.fixture@example.com" />,
  'invite-films': (l) => <InviteView locale={l} token={TOKEN} state="pending" expiresAt={iso(5)} inviter={{ name: null, verified: false, loadout: loadoutB }} viewer="needsFilms" />,
  'invite-expired': (l) => <InviteView locale={l} token={TOKEN} state="expired" expiresAt={iso(-1)} inviter={{ name: 'reelrosa', verified: true, loadout: loadoutB }} viewer="anon" />,
  blend: () => <App><BlendResultView data={blendPage} forcedReveal={false} fixture={{ status: 'ready', shelves: blendShelves }} /></App>,
  'blend-reveal': () => <App><BlendResultView data={blendPage} forcedReveal fixture={{ status: 'ready', shelves: blendShelves }} /></App>,
  'blend-pending': () => <App><BlendResultView data={blendPage} forcedReveal={false} fixture={{ status: 'pending', shelves: emptyShelves }} /></App>,
  'blend-stalled': () => <App><BlendResultView data={blendPage} forcedReveal={false} fixture={{ status: 'stalled', shelves: emptyShelves }} /></App>,
  'blend-low': () => (
    <App>
      <BlendResultView
        data={{
          ...blendPage,
          you: 'a',
          score: 23,
          relationship: 'partner',
          result: {
            ...blendPage.result,
            score: 23,
            confidence: 'low',
            relationship: 'partner',
            sub: { R: 0.38, O: 0.06, D: 0.52 },
            reasons: {
              match: { key: 'reason.match.sharedGenre', params: { genre: 'horror' } },
              differ: { key: 'reason.differ.genreSplit', params: { genre: 'romance', fan: 'a' } },
              fun: { key: 'reason.fun.rareOverlap', params: { title: 'Static Bloom', votes: 312 } },
            },
            personas: { a: 'horrorGremlin', b: 'horrorGremlin', duo: 'same' },
          },
          members: { ...blendPage.members, a: { ...blendPage.members.a, name: null, verified: false } },
          share: { public: true, hideRatings: true, hideUsernames: true, yours: { public: true, hideRatings: true, hideUsernames: true }, partnerPublic: true },
        }}
        forcedReveal={false}
        fixture={{ status: 'ready', shelves: emptyShelves }}
      />
    </App>
  ),
  'blend-public': () => <PublicBlendView locale="en" score={82} relationship="bestie" names={{ a: 'reelrosa', b: 'popcornpilot' }} cardSrc={null} signedIn={false} />,
  settings: (l) => <App><SettingsView locale={l} me={meVerified} email="popcorn.pilot@example.com" /></App>,
  'settings-adult': (l) => (
    <App>
      <SettingsView locale={l} me={{ ...meVerified, isAdult: true, ageConfirmed: true, birthYear: 1996, privacy: { showInLobby: true, shelf: 'public', chat: 'requests' } }} email="popcorn.pilot@example.com" />
    </App>
  ),
  wardrobe: () => <Wardrobe tab="hair" />,
  'wardrobe-outfit': () => <Wardrobe tab="outfit" />,
  'wardrobe-accessory': () => <Wardrobe tab="accessory" />,
  'wardrobe-decoration': () => <Wardrobe tab="decoration" />,
  'wardrobe-pfp': () => <Wardrobe tab="pfp" />,
  'wardrobe-checkout': () => <Wardrobe tab="decoration" checkout />,
  // Kostum film: trial jalan / trial habis (saldo kurang) / sheet top-up kebuka.
  'wardrobe-film': () => <WardrobeFilm data={filmTrial} />,
  'wardrobe-film-ended': () => <WardrobeFilm data={filmEnded} selected="batman-justice-league" />,
  'wardrobe-film-topup': () => <WardrobeFilm data={filmEnded} topUp />,
  'wardrobe-new': () => (
    <App>
      <WardrobeView items={wardrobeItemsNew} loadout={DEFAULT_LOADOUT} signatureColor={null} username={null} billingEnabled={false} checkoutReturn={false} fixture />
    </App>
  ),
  profile: (l) => <Profile locale={l} viewer="anon" />,
  'profile-own': (l) => <Profile locale={l} viewer="owner" />,
  'profile-private': (l) => <Profile locale={l} viewer="member" hidden />,
  // Lobi (B7): transport tiruan, bot diam kecuali `lobby-live`.
  'lobby-age': (l) => <App><LobbyFixture scenario="age" locale={l} /></App>,
  'lobby-closed': (l) => <App><LobbyFixture scenario="closed" locale={l} /></App>,
  'lobby-verify': (l) => <App><LobbyFixture scenario="verify" locale={l} /></App>,
  lobby: (l) => <App><LobbyFixture locale={l} /></App>,
  'lobby-room': (l) => <App><LobbyFixture demo={{ room: 'main' }} locale={l} /></App>,
  'lobby-live': (l) => <App><LobbyFixture demo={{ room: 'trailer' }} wander inboxDemo locale={l} /></App>,
  'lobby-horror': (l) => <App><LobbyFixture demo={{ room: 'horror' }} locale={l} /></App>,
  'lobby-animation': (l) => <App><LobbyFixture demo={{ room: 'animation' }} locale={l} /></App>,
  'lobby-minor': (l) => <App><LobbyFixture scenario="minor" demo={{ room: 'main' }} locale={l} /></App>,
  'lobby-muted': (l) => <App><LobbyFixture scenario="muted" demo={{ room: 'main' }} locale={l} /></App>,
  'lobby-card': (l) => <App><LobbyFixture demo={{ room: 'main', card: '00000000-0000-4000-8000-000000000101' }} locale={l} /></App>,
  'lobby-card-chat': (l) => <App><LobbyFixture demo={{ room: 'main', card: '00000000-0000-4000-8000-000000000103' }} locale={l} /></App>,
  'lobby-card-private': (l) => <App><LobbyFixture demo={{ room: 'main', card: '00000000-0000-4000-8000-000000000105' }} locale={l} /></App>,
  'lobby-card-minor': (l) => <App><LobbyFixture scenario="minor" demo={{ room: 'main', card: '00000000-0000-4000-8000-000000000101' }} locale={l} /></App>,
  'lobby-chats': (l) => <App><LobbyFixture demo={{ room: 'main', panel: { tab: 'chats', sheet: true } }} locale={l} /></App>,
  'lobby-thread': (l) => <App><LobbyFixture demo={{ room: 'main', panel: { tab: 'chats', sheet: true, thread: '00000000-0000-4000-8000-0000000000c1' } }} locale={l} /></App>,
  'lobby-inbox': (l) => <App><LobbyFixture inboxDemo locale={l} /></App>,
};

function WardrobeFilm({ data, selected, topUp = false }: { data: typeof filmTrial; selected?: string; topUp?: boolean }) {
  return (
    <App>
      <WardrobeView
        items={data.items}
        loadout={data.loadout}
        signatureColor="#198294"
        username="popcornpilot"
        billingEnabled
        coins={data.coins}
        trial={data.trial}
        coinPacks={coinPacksFixture}
        checkoutReturn={false}
        fixture
        initialTab="film"
        initialSelected={selected ? data.items.find((i) => i.slug === selected)?.id : undefined}
        initialTopUp={topUp}
      />
    </App>
  );
}

function Wardrobe({ tab, checkout = false }: { tab: WardrobeTab; checkout?: boolean }) {
  return (
    <App>
      <WardrobeView
        items={wardrobeItems}
        loadout={wardrobeLoadout}
        signatureColor="#ED7524"
        username="popcornpilot"
        billingEnabled
        checkoutReturn={checkout}
        fixture
        initialTab={tab}
      />
    </App>
  );
}

function Profile({ locale, viewer, hidden = false }: { locale: string; viewer: 'owner' | 'member' | 'anon'; hidden?: boolean }) {
  const profile = hidden ? { ...profileFixture, username: 'reelrosa', signatureColor: '#198294', loadout: { ...loadoutB, pose: 'thinker' }, persona: 'eclectic' as const, top4: [] } : profileFixture;
  return (
    <InviteShell next={`/${locale}/u/${profile.username}`} signedIn={viewer !== 'anon'} scene>
      <ProfileView
        profile={profile}
        frame={hidden ? null : { animated: '/items/frames/film-strip.webp', still: '/items/frames/film-strip-still.webp' }}
        badgeItems={hidden ? [] : profileBadges}
        viewer={viewer}
        locale={locale}
        profileUrl={`https://movieblend.example/${locale}/u/${profile.username}`}
      />
    </InviteShell>
  );
}

function App({ children, scene = false }: { children: ReactNode; scene?: boolean }) {
  return (
    <div className="relative isolate flex flex-1 flex-col">
      {scene && <SceneBackdrop />}
      <NavIsland user={{ email: 'popcorn.pilot@example.com', username: 'popcornpilot', pfp: null }} />
      <div id="main" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {children}
      </div>
      <Stripes className="mt-auto opacity-80" />
    </div>
  );
}

export default async function ViewPage({ params }: { params: Promise<{ locale: string; view: string }> }) {
  const { locale, view } = await params;
  setRequestLocale(locale);
  const render = VIEWS[view];
  if (!render || !styleguideEnabled()) notFound(); // fixture mati di produksi (gate.ts)
  return render(locale);
}
