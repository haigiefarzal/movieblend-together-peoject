import { RoomThumb } from '@/components/lobby/RoomPicker';
import { getTranslations } from 'next-intl/server';
import { BlendRow } from '@/components/blend/BlendRow';
import { DiaryStrip, NeighborsCard } from '@/components/films/HomeCards';
import { AvatarStage } from '@/components/identity/AvatarStage';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { Link } from '@/i18n/navigation';
import type { BlendListItem } from '@/lib/blend/list.server';
import type { DiaryFilm } from '@/lib/films/diary';
import type { TasteNeighbor } from '@/lib/films/social.server';
import { DEFAULT_LOADOUT, type PublicLoadout } from '@/lib/profile/public';

export interface DashboardMe {
  username: string | null;
  verified: boolean;
  films: number;
  signatureColor: string | null;
  loadout: PublicLoadout;
}

/** Isi beranda setelah login (halaman asli + fixture /styleguide/views). */
export async function DashboardView({
  me,
  blends,
  timeZone,
  lobby = false,
  diary = [],
  neighbors = null,
  shelfPublic = false,
}: {
  me: DashboardMe | null;
  blends: BlendListItem[];
  timeZone?: string;
  /** `LOBBY_ENABLED`: kartu ajakan ke Lobi di kolom karakter. */
  lobby?: boolean;
  /** Film Saya: tontonan terakhir (yang ada posternya). */
  diary?: DiaryFilm[];
  /** Juga nonton: orang dengan Rak Film publik + film sama. null = disembunyiin (penonton di bawah 18), 'verify' = ajak verifikasi. */
  neighbors?: TasteNeighbor[] | 'verify' | null;
  /** Rak Film sendiri publik (kalau nggak, kasih tahu dia nggak muncul buat orang lain). */
  shelfPublic?: boolean;
}) {
  const t = await getTranslations();
  const done = blends.filter((b) => b.status === 'accepted');
  const sent = blends.filter((b) => b.status !== 'accepted');
  // Verifikasi username opsional: yang penting udah ada film (ZIP atau RSS).
  const needsSetup = !me || me.films === 0;
  const name = me?.verified ? me.username : null;
  const loadout = me?.loadout ?? DEFAULT_LOADOUT;

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_280px] md:gap-10">
      <div className="flex min-w-0 flex-col gap-8">
        <header>
          <h1 className="font-display text-display-md text-balance">{name ? t('dashboard.hello', { name }) : t('dashboard.helloNoName')}</h1>
          {me && me.films > 0 && <p className="mt-2 text-sm text-muted">{t('dashboard.films', { count: me.films })}</p>}
        </header>

        {needsSetup && (
          <section className="flex flex-col gap-4 rounded-card border border-line-strong bg-surface p-5 sm:flex-row sm:items-center">
            <MotifSprite motif="magnifier" className="w-14 shrink-0" />
            <div className="flex-1">
              <h2 className="text-base font-medium">{t('dashboard.setupTitle')}</h2>
              <p className="mt-1 text-sm text-muted">{t('dashboard.setupBody')}</p>
            </div>
            <Link href="/start" className={buttonClass('primary')}>
              <ButtonLabel chevron>{t('dashboard.setupCta')}</ButtonLabel>
            </Link>
          </section>
        )}

        <section className="mb-grain-local relative overflow-hidden rounded-card border border-line bg-surface p-5 sm:p-6">
          <div aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
          <h2 className="font-display text-display-sm">{t('dashboard.inviteTitle')}</h2>
          <p className="mt-2 max-w-md text-sm text-muted">{t('dashboard.inviteBody')}</p>
          <Link href="/blend/new" className={buttonClass('blend', 'mt-5')}>
            <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
          </Link>
        </section>

        <section aria-labelledby="blends-h">
          <h2 id="blends-h" className="mb-3 text-sm font-medium text-muted">
            {t('dashboard.blendsSection')}
          </h2>
          {done.length ? (
            <ul className="flex flex-col gap-2.5">
              {done.map((b) => (
                <BlendRow key={b.id} item={b} mySignature={me?.signatureColor ?? null} timeZone={timeZone} />
              ))}
            </ul>
          ) : (
            <div className="flex items-center gap-4 rounded-card border border-dashed border-line p-5">
              <MotifSprite motif="popcorn" className="w-12 shrink-0" />
              <p className="text-sm text-muted">{t('dashboard.empty')}</p>
            </div>
          )}
        </section>

        {sent.length > 0 && (
          <section aria-labelledby="sent-h">
            <h2 id="sent-h" className="mb-3 text-sm font-medium text-muted">
              {t('dashboard.pendingSection')}
            </h2>
            <ul className="flex flex-col gap-2.5">
              {sent.map((b) => (
                <BlendRow key={b.id} item={b} mySignature={me?.signatureColor ?? null} timeZone={timeZone} />
              ))}
            </ul>
          </section>
        )}

        {me && me.films > 0 && <DiaryStrip films={diary} total={me.films} />}
        {me && me.films > 0 && neighbors && <NeighborsCard neighbors={neighbors} shelfPublic={shelfPublic} />}
      </div>

      <aside className="flex flex-col gap-3 md:sticky md:top-24 md:self-start">
        <h2 className="text-sm font-medium text-muted">{t('dashboard.yourCharacter')}</h2>
        <AvatarStage loadout={loadout} signatureColor={me?.signatureColor} label={t('character.stillAlt')} />
        <div className="flex gap-2">
          <Link href="/wardrobe" className={buttonClass('secondary', 'flex-1')}>
            {t('dashboard.editCharacter')}
          </Link>
          {name && (
            <Link href={`/u/${name}`} className={buttonClass('ghost')}>
              {t('nav.profile')}
            </Link>
          )}
        </div>
        {lobby && (
          <section aria-labelledby="lobby-h" className="mt-3 flex flex-col overflow-hidden rounded-card border border-line bg-surface">
            <RoomThumb roomId="main" className="border-b border-line" />
            <div className="flex flex-col gap-2 p-4">
              <h2 id="lobby-h" className="font-display text-xl leading-tight">
                {t('lobby.home.title')}
              </h2>
              <p className="text-sm leading-relaxed text-muted">{t('lobby.home.body')}</p>
              <Link href="/lobby" className={buttonClass('secondary', 'mt-2 self-start')}>
                <ButtonLabel chevron>{t('lobby.home.cta')}</ButtonLabel>
              </Link>
            </div>
          </section>
        )}
      </aside>
    </div>
  );
}
