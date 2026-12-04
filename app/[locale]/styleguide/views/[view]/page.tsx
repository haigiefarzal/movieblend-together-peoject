import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { setRequestLocale } from 'next-intl/server';
import type { ReactNode } from 'react';
import { BlendResultView } from '@/components/blend/BlendResultView';
import { DashboardView } from '@/components/blend/DashboardView';
import { InviteCreator } from '@/components/blend/InviteCreator';
import { InviteView } from '@/components/blend/InviteView';
import { NavIsland } from '@/components/nav/NavIsland';
import { Onboarding } from '@/components/onboarding/Onboarding';
import { SettingsView } from '@/components/settings/SettingsView';
import { Stripes } from '@/components/ui/Stripes';
import { regionOptions, timeZoneOptions } from '../../../_lib/regions';
import { TOKEN, blendPage, blendShelves, blends, emptyShelves, iso, loadoutB, meNew, meVerified } from '../fixtures';
import { PublicBlendView } from '@/components/blend/PublicBlendView';

export const metadata: Metadata = { title: 'Views', robots: { index: false } };

type View = (locale: string) => ReactNode | Promise<ReactNode>;

/** Tampilan halaman pakai data contoh (QA visual & screenshot tanpa Supabase). Bukan halaman produk. */
const VIEWS: Record<string, View> = {
  home: () => <App><DashboardView me={meVerified} blends={blends} /></App>,
  'home-new': () => <App><DashboardView me={meNew} blends={[]} /></App>,
  'start-new': (l) => <App><Onboarding me={meNew} regions={regionOptions(l)} timeZones={timeZoneOptions()} next={null} /></App>,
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
  'invite-ready': (l) => <InviteView locale={l} token={TOKEN} state="pending" expiresAt={iso(5)} inviter={{ name: 'reelrosa', verified: true, loadout: loadoutB }} viewer="ready" />,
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
};

function App({ children }: { children: ReactNode }) {
  return (
    <>
      <NavIsland user={{ email: 'popcorn.pilot@example.com', username: 'popcornpilot', pfp: null }} />
      <div id="main" className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 sm:pt-10">
        {children}
      </div>
      <Stripes className="mt-auto opacity-80" />
    </>
  );
}

export default async function ViewPage({ params }: { params: Promise<{ locale: string; view: string }> }) {
  const { locale, view } = await params;
  setRequestLocale(locale);
  const render = VIEWS[view];
  if (!render) notFound();
  return render(locale);
}
