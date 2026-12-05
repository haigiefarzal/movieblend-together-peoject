import Image from 'next/image';
import { getFormatter, getTranslations } from 'next-intl/server';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { MotifSprite } from '@/components/ui/MotifSprite';
import { tmdbPoster } from '@/components/ui/PosterCard';
import { accentStyle } from '@/components/ui/accent';
import { Link } from '@/i18n/navigation';
import type { PublicProfile } from '@/lib/profile/public';
import { letterboxdUrl } from '@/lib/recs/together';
import { motifFor } from '@/lib/share/templates/sprites';
import { AvatarStage } from './AvatarStage';
import { AvatarWithDecoration } from './AvatarWithDecoration';
import { itemKey } from './item-key';
import { ProfileShare } from './ProfileShare';
import type { DecorationFrame, Rarity } from './wardrobe';

export type ProfileViewer = 'owner' | 'member' | 'anon';

const GEM: Record<Rarity, string> = { common: '#B7BBC2', rare: '#5FC0CF', epic: '#D98AC4' };

/**
 * Profil publik (/u/[username], B5): latar + karakter berpose + PFP berdekorasi + Rak Film (top 4, kalau pemiliknya
 * buka) + persona + badge + "Blend with me". Cuma data publik; rating & diary nggak pernah tampil. Server component.
 */
export async function ProfileView({
  profile,
  frame,
  badgeItems,
  viewer,
  locale,
  profileUrl,
}: {
  profile: Pick<PublicProfile, 'username' | 'verified' | 'signatureColor' | 'loadout' | 'top4' | 'persona'>;
  frame: DecorationFrame | null;
  badgeItems: { slug: string; rarity: Rarity; source: 'taste' | 'duo' }[];
  viewer: ProfileViewer;
  locale: string;
  /** URL absolut profil ini (buat tombol bagikan pemilik). */
  profileUrl: string;
}) {
  const t = await getTranslations();
  const format = await getFormatter();
  const handle = `@${profile.username}`;
  const persona = t(`persona.${profile.persona}`);
  const blendHref = `/blend/new?with=${encodeURIComponent(profile.username)}`;
  const ctaHref = viewer === 'anon' ? `/login?next=${encodeURIComponent(`/${locale}${blendHref}`)}` : blendHref;

  return (
    <div className="flex flex-col gap-12" style={accentStyle(profile.signatureColor)}>
      {viewer === 'owner' && (
        <section className="flex flex-col gap-4 rounded-card border border-line-strong bg-surface p-4 sm:flex-row sm:items-center sm:p-5">
          <div className="flex-1">
            <h2 className="text-base font-medium">{t('profile.ownTitle')}</h2>
            <p className="mt-1 text-sm text-muted">{t('profile.ownBody')}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {/* Jalan balik ke fitur utama (CLAUDE.md): pemilik juga bisa langsung ngajak Blend dari profilnya. */}
            <Link href="/blend/new" className={buttonClass('blend')}>
              <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
            </Link>
            <Link href="/wardrobe" className={buttonClass('secondary')}>
              {t('profile.editLook')}
            </Link>
            <ProfileShare url={profileUrl} title={t('profile.shareTitle', { name: handle })} text={t('profile.shareText')} />
          </div>
        </section>
      )}

      <section className="grid items-center gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] md:gap-12">
        <figure className="relative mx-auto w-full max-w-sm md:max-w-none">
          <AvatarStage loadout={profile.loadout} signatureColor={profile.signatureColor} clip="idle" label={t('profile.characterAlt', { name: handle })} />
          <div className="absolute -bottom-5 -left-3 w-[34%] sm:-left-6">
            <AvatarWithDecoration
              pfpUrl={profile.loadout.pfp?.url ?? null}
              look={profile.loadout}
              signatureColor={profile.signatureColor}
              frame={frame}
              label={t('profile.pfpAlt', { name: handle })}
              className="w-full"
            />
          </div>
        </figure>

        <div className="flex flex-col gap-5">
          <div>
            <h1 className="font-display text-display-md break-words text-ivory">{handle}</h1>
            <div className="mt-3 flex flex-wrap gap-1.5">
              {profile.verified && <Chip icon={<VerifiedTick />}>{t('profile.verified')}</Chip>}
            </div>
          </div>

          <div className="flex items-center gap-4 rounded-card border border-line bg-surface p-4">
            <MotifSprite motif={motifFor({ personas: [profile.persona] })} className="w-12 shrink-0" />
            <div>
              <p className="text-xs text-muted">{t('profile.personaLabel')}</p>
              <p className="text-xl font-semibold tracking-tight text-ivory">{persona}</p>
            </div>
          </div>

          {viewer !== 'owner' && (
            <div className="flex flex-col gap-3">
              <Link href={ctaHref} className={buttonClass('blend', 'self-start')}>
                <ButtonLabel chevron>{t('profile.blendWith', { name: handle })}</ButtonLabel>
              </Link>
              <p className="max-w-md text-xs text-subtle">{t('profile.blendPrivacy', { name: handle })}</p>
            </div>
          )}
        </div>
      </section>

      <section aria-labelledby="shelf-h" className="flex flex-col gap-4">
        <div>
          <h2 id="shelf-h" className="font-display text-display-sm">
            {t('lobby.filmShelf')}
          </h2>
          <p className="mt-1 text-sm text-muted">{profile.top4.length ? t('profile.shelfBody', { name: handle }) : null}</p>
        </div>
        {profile.top4.length ? (
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {profile.top4.map((f) => {
              const title = f.letterboxdTitle || f.title;
              return (
                <li key={f.tmdbId} className="min-w-0">
                  <a
                    href={letterboxdUrl(f.tmdbId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex flex-col gap-2 rounded-card outline-none focus-visible:ring-2 focus-visible:ring-text"
                  >
                    <span className="relative block aspect-[2/3] overflow-hidden rounded-control border border-line bg-surface">
                      {f.posterPath ? (
                        <Image src={tmdbPoster(f.posterPath)} alt="" fill sizes="(min-width: 640px) 220px, 45vw" unoptimized className="object-cover transition-transform duration-200 group-hover:scale-[1.02]" />
                      ) : (
                        <span className="absolute inset-0 grid place-items-center">
                          <MotifSprite motif="camera" className="w-10" />
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 px-0.5">
                      <span className="block truncate text-sm text-text">{title}</span>
                      {f.year > 0 && <span className="block font-mono text-xs text-subtle tabular-nums">{format.number(f.year, { useGrouping: false })}</span>}
                      <span className="sr-only"> {t('common.opensNewTab')}</span>
                    </span>
                  </a>
                </li>
              );
            })}
          </ol>
        ) : (
          <div className="flex items-center gap-4 rounded-card border border-dashed border-line p-5">
            <MotifSprite motif="hourglass" className="w-10 shrink-0" />
            <p className="text-sm text-muted">{viewer === 'owner' ? t('profile.shelfPrivateOwn') : t('profile.shelfPrivate', { name: handle })}</p>
            {viewer === 'owner' && (
              <Link href="/settings" className={buttonClass('ghost', 'ml-auto shrink-0')}>
                {t('nav.settings')}
              </Link>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="badges-h" className="flex flex-col gap-4">
        <div>
          <h2 id="badges-h" className="font-display text-display-sm">
            {t('identity.tasteUnlocks')}
          </h2>
          <p className="mt-1 text-sm text-muted">{t('profile.badgesBody')}</p>
        </div>
        {badgeItems.length ? (
          <ul className="flex flex-wrap gap-2">
            {badgeItems.map((b) => (
              <li key={b.slug}>
                <Chip className="h-9 px-3.5 text-sm text-text" icon={<Gem color={GEM[b.rarity]} />}>
                  {t(itemKey(b.slug))}
                  <span className="sr-only">
                    {' '}
                    ({t(`wardrobe.rarity.${b.rarity}`)}, {t(`wardrobe.source.${b.source}`)})
                  </span>
                </Chip>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-subtle">{viewer === 'owner' ? t('profile.noBadgesOwn') : t('profile.noBadges', { name: handle })}</p>
        )}
      </section>

      {viewer !== 'owner' && (
        <section className="mb-grain-local relative overflow-hidden rounded-card border border-line bg-surface p-5 sm:p-6">
          <div aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
          <h2 className="font-display text-display-sm">{t('profile.closingTitle', { name: handle })}</h2>
          <p className="mt-2 max-w-md text-sm text-muted">{t('profile.closingBody')}</p>
          <Link href={ctaHref} className={buttonClass('blend', 'mt-5')}>
            <ButtonLabel chevron>{t('profile.blendWith', { name: handle })}</ButtonLabel>
          </Link>
        </section>
      )}
    </div>
  );
}

function VerifiedTick() {
  return (
    <svg viewBox="0 0 8 8" className="size-3 text-accent-a" shapeRendering="crispEdges" aria-hidden>
      <path d="M6 1h1v1h1v1H7v1H6v1H5v1H4v1H3V6H2V5H1V4h1v1h1v1h1V5h1V4h1V3h1V2H6z" fill="currentColor" />
    </svg>
  );
}

function Gem({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 6 6" className="size-2.5" shapeRendering="crispEdges" aria-hidden>
      <path d="M1 0h4v1h1v2H5v1H4v1H3v1H3V5H2V4H1V3H0V1h1z" fill={color} />
      <path d="M1 1h2v1H1z" fill="#F0EFED" opacity="0.7" />
    </svg>
  );
}
