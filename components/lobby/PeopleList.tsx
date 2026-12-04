'use client';

import { useTranslations } from 'next-intl';
import { itemKey } from '@/components/identity/item-key';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import { DEFAULT_SIGNATURE, INK, mixHex, safeHex6 } from '@/components/character/pixel/palette';
import type { RosterEntry } from '@/lib/lobby/client/types';
import { cx } from '@/components/ui/cx';

/**
 * Daftar "Orang di sini": jalan tanpa kanvas buat semua aksi orang (pembaca layar, keyboard). Roster server nggak bawa
 * username (itu baru kebuka lewat kartu), jadi tiap orang disebut dari tampilannya: rambut · outfit (nama item).
 */
export function PeopleList({
  members,
  self,
  selected,
  onOpen,
  className,
}: {
  members: RosterEntry[];
  self: string;
  selected: string | null;
  onOpen: (userId: string) => void;
  className?: string;
}) {
  const t = useTranslations();
  return (
    <ul className={cx('flex flex-col gap-1', className)}>
      {members.map((m) => {
        const isSelf = m.userId === self;
        const label = isSelf ? t('lobby.people.you') : t('lobby.people.someone', { hair: t(itemKey(m.avatar.hair)), outfit: t(itemKey(m.avatar.outfit)) });
        const sig = safeHex6(m.signatureColor, DEFAULT_SIGNATURE);
        return (
          <li key={m.userId}>
            <button
              type="button"
              onClick={() => onOpen(m.userId)}
              aria-current={selected === m.userId ? 'true' : undefined}
              className={cx(
                'flex min-h-12 w-full items-center gap-3 rounded-control px-2 py-1.5 text-left transition-colors hover:bg-surface-2',
                'focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-text',
                selected === m.userId && 'bg-surface-2',
              )}
            >
              <span aria-hidden className="relative grid size-10 shrink-0 place-items-center overflow-hidden rounded-full" style={{ background: mixHex(sig, INK, 0.28) }}>
                <PixelAvatar headshot still hair={m.avatar.hair} outfit={m.avatar.outfit} pose={m.avatar.pose} equipped={m.avatar.equipped} skinTone={m.avatar.skinTone} signatureColor={m.signatureColor} className="mt-1 w-9" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{label}</span>
                {!isSelf && <span className="block text-xs text-muted">{t('lobby.people.openCard')}</span>}
              </span>
              {isSelf && <span aria-hidden className="size-2.5 shrink-0 rounded-full" style={{ background: sig }} />}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
