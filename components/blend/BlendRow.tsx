import { getFormatter, getTranslations } from 'next-intl/server';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import { accentStyle } from '@/components/ui/accent';
import { Chip } from '@/components/ui/Chip';
import { Link } from '@/i18n/navigation';
import { tierLabelKey } from '@/lib/engine/tier';
import type { BlendListItem } from '@/lib/blend/list.server';
import { CancelInviteButton } from './CancelInviteButton';

/**
 * Satu baris di dashboard: blend jadi (skor + tier) atau undangan terkirim (status + batal). Server component: tanggal
 * diformat di zona pengguna (`timeZone`), bukan zona server.
 */
export async function BlendRow({ item, mySignature, timeZone }: { item: BlendListItem; mySignature: string | null; timeZone?: string }) {
  const t = await getTranslations();
  const format = await getFormatter();
  const name = item.partner?.username ?? t('dashboard.someone');
  const [colorA, colorB] = item.you === 'a' ? [mySignature, item.partner?.signatureColor] : [item.partner?.signatureColor, mySignature];
  const look = item.partner?.loadout;

  if (item.status === 'accepted' && item.score !== null) {
    return (
      <li style={accentStyle(colorA, colorB)}>
        <Link
          href={`/blend/${item.id}`}
          className="group flex items-center gap-4 rounded-card border border-line bg-surface p-3 pr-4 transition-colors duration-150 hover:border-line-strong"
        >
          <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-surface-2">
            <PixelAvatar
              headshot
              hair={look?.hair}
              outfit={look?.outfit}
              equipped={look?.equipped}
              skinTone={look?.skinTone}
              signatureColor={item.partner?.signatureColor}
              still
              className="absolute inset-0 size-full"
            />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base font-medium">{t('dashboard.with', { name })}</span>
            <span className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>{t(tierLabelKey(item.score, item.relationship))}</span>
              <Chip tone="neutral" className="h-6">
                {t(`relationship.${item.relationship}`)}
              </Chip>
            </span>
          </span>
          <span className="text-right">
            <span className="block font-moment text-3xl font-extrabold leading-none tabular-nums">
              {item.score}
              <span className="align-top text-sm">%</span>
            </span>
            <span className="mt-1 block font-mono text-[11px] text-subtle">
              {format.dateTime(new Date(item.acceptedAt ?? item.createdAt), { day: 'numeric', month: 'short', timeZone })}
            </span>
          </span>
        </Link>
      </li>
    );
  }

  const expired = item.status === 'pending' && new Date(item.expiresAt) < new Date();
  const status = item.status === 'declined' ? t('dashboard.declined') : expired ? t('dashboard.expired') : t('dashboard.pending');
  return (
    <li className="flex items-center gap-4 rounded-card border border-dashed border-line-strong p-3 pr-4">
      <span className="flex size-14 shrink-0 items-center justify-center rounded-full border border-line font-pixel text-2xl text-subtle" aria-hidden>
        ?
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{status}</span>
        <span className="mt-1 block text-sm text-muted">
          {t(`relationship.${item.relationship}`)}
          {item.status === 'pending' && !expired ? (
            <>
              {' · '}
              {t('dashboard.expiresOn', { date: format.dateTime(new Date(item.expiresAt), { day: 'numeric', month: 'short', timeZone }) })}
            </>
          ) : null}
        </span>
      </span>
      {item.status === 'pending' && !expired ? <CancelInviteButton id={item.id} /> : null}
    </li>
  );
}
