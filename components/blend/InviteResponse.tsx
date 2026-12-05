'use client';

import { useTranslations } from 'next-intl';
import { useState, useTransition } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { Button, buttonClass } from '@/components/ui/Button';
import { FormStatus } from '@/components/ui/Field';
import { useFocusTarget } from '@/components/ui/useFocusTarget';
import { Link, useRouter } from '@/i18n/navigation';
import type { Relationship } from '@/lib/types';
import { RelationshipPicker } from './InviteCreator';

/** Setuju / tolak undangan. Setuju -> langsung ke hasil + reveal (skor udah ada, rak nyusul). */
export function InviteResponse({ token, inviterName, startHref }: { token: string; inviterName: string | null; startHref: string }) {
  const t = useTranslations();
  const router = useRouter();
  const [relationship, setRelationship] = useState<Relationship>('bestie');
  const [error, setError] = useState<string | null>(null);
  const [needsFilms, setNeedsFilms] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [pending, start] = useTransition();
  // Tombol Tolak hilang setelah berhasil: fokus pindah ke pesan konfirmasinya.
  const [declinedRef, focusDeclined] = useFocusTarget<HTMLDivElement>();

  function accept() {
    setError(null);
    start(async () => {
      const res = await api<{ blendId: string }>(`/api/invites/${token}/accept`, { body: { relationship } });
      if (res.ok) {
        router.push(`/blend/${res.data.blendId}?reveal=1`);
        return;
      }
      if (res.code === 'needs_letterboxd') setNeedsFilms(true);
      setError(t(errorKey(res.code)));
    });
  }

  function decline() {
    if (!window.confirm(t('invite.declineConfirm'))) return;
    setError(null);
    start(async () => {
      const res = await api(`/api/invites/${token}/decline`, { method: 'POST' });
      if (!res.ok) return setError(t(errorKey(res.code)));
      focusDeclined();
      setDeclined(true);
    });
  }

  if (declined)
    return (
      <div ref={declinedRef} tabIndex={-1} className="flex flex-col items-start gap-4">
        <FormStatus>{t('invite.declinedDone')}</FormStatus>
        {/* Jalan balik ke Blend (CLAUDE.md): nolak satu undangan ≠ berhenti nge-blend. */}
        <Link href="/blend/new" className={buttonClass('secondary')}>
          {t('lobby.inviteToBlend')}
        </Link>
      </div>
    );

  return (
    <div className="flex flex-col gap-6">
      <RelationshipPicker
        value={relationship}
        onChange={setRelationship}
        legend={inviterName ? t('invite.pickMode', { name: inviterName }) : t('invite.pickModeSomeone')}
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="blend" onClick={accept} disabled={pending} chevron={!pending}>
          {pending ? t('invite.accepting') : t('invite.accept')}
        </Button>
        <Button variant="ghost" onClick={decline} disabled={pending}>
          {t('invite.decline')}
        </Button>
      </div>
      {error && <FormStatus tone="error">{error}</FormStatus>}
      {needsFilms && (
        <Link href={startHref} className="w-fit text-sm underline underline-offset-4">
          {t('invite.needsFilmsCta')}
        </Link>
      )}
    </div>
  );
}
