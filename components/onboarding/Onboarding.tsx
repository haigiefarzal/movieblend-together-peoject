'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, type ReactNode } from 'react';
import { AvatarStage } from '@/components/identity/AvatarStage';
import { Avatar } from '@/components/character/Avatar';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { Chip } from '@/components/ui/Chip';
import { cx } from '@/components/ui/cx';
import { Link } from '@/i18n/navigation';
import type { PublicLoadout } from '@/lib/profile/public';
import { BasicsForm, type BasicsInitial } from './BasicsForm';
import { LetterboxdStep } from './LetterboxdStep';
import { ZipStep } from './ZipStep';
import { AccountLine } from '@/components/nav/AccountLine';

export interface OnboardingMe extends BasicsInitial {
  username: string | null;
  verified: boolean;
  films: number;
  /** Riwayat dari export ZIP yang udah kesimpan di akun (bukan file-nya: cuma isi tontonan). */
  zip: { films: number; importedAt: string | null };
  claim: { username: string; code: string; expiresAt: string } | null;
  loadout: PublicLoadout;
}

type Step = 1 | 2 | 3;

/**
 * /start: tiga langkah berurutan (makanya bernomor). Langkah yang udah beres nutup jadi satu baris + tombol Ubah.
 * Siap nge-blend = punya film (verifikasi username opsional, ZIP opsional; salah satu cukup).
 */
export function Onboarding({
  me,
  regions,
  timeZones,
  next,
  email = null,
  self = '/start',
}: {
  me: OnboardingMe;
  regions: { code: string; name: string }[];
  timeZones: string[];
  /** Path tujuan setelah siap (mis. halaman undangan), udah divalidasi server. */
  next: string | null;
  /** Email akun yang lagi login (pagar login CSRF: import masuk ke akun ini). */
  email?: string | null;
  /** Path halaman ini (buat "Ganti akun" balik ke sini). */
  self?: string;
}) {
  const t = useTranslations();
  const youDone = Boolean(me.region && me.timeZone && me.signatureColor);
  const [open, setOpen] = useState<Step | null>(!youDone ? 1 : me.zip.films > 0 ? null : !me.verified ? 2 : 3);
  const [color, setColor] = useState(me.signatureColor);
  const [zipDone, setZipDone] = useState(false);
  const ready = me.films > 0;
  const toInvite = next?.includes('/invite/');

  const avatar = (
    <Avatar
      hair={me.loadout.hair}
      outfit={me.loadout.outfit}
      pose={me.loadout.pose}
      equipped={me.loadout.equipped}
      skinTone={me.loadout.skinTone}
      signatureColor={color}
      still
      className="aspect-[22/28] w-14 shrink-0 md:hidden"
    />
  );

  return (
    <div className="grid gap-10 md:grid-cols-[1fr_260px]">
      <div className="flex min-w-0 flex-col gap-8">
        <header className="max-w-xl">
          <h1 className="font-display text-display-md text-balance">{t('start.title')}</h1>
          <p className="mt-3 text-sm leading-relaxed text-muted">{t('start.lede')}</p>
          <AccountLine email={email} next={self} className="mt-3" />
        </header>

        {ready && (
          <section className="mb-grain-local relative overflow-hidden rounded-card border border-line-strong bg-surface p-5 sm:p-6" aria-live="polite">
            <div aria-hidden className="mb-blend-bg absolute inset-x-0 top-0 h-1" />
            <h2 className="font-display text-display-sm">{t('start.readyTitle')}</h2>
            <p className="mt-2 text-sm text-muted">{t('start.readyBody', { count: me.films })}</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {next ? (
                <a href={next} className={buttonClass('blend')}>
                  <ButtonLabel chevron>{toInvite ? t('start.backToInvite') : t('common.continue')}</ButtonLabel>
                </a>
              ) : (
                <Link href="/blend/new" className={buttonClass('blend')}>
                  <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
                </Link>
              )}
              <Link href="/home" className={buttonClass('ghost')}>
                {t('start.toHome')}
              </Link>
            </div>
          </section>
        )}

        <ol className="flex flex-col gap-3">
          <StepCard
            n={1}
            title={t('start.stepYou')}
            done={youDone}
            open={open === 1}
            onToggle={() => setOpen(open === 1 ? null : 1)}
          >
            <BasicsForm
              initial={me}
              regions={regions}
              timeZones={timeZones}
              submitLabel={t('start.saveYou')}
              onColorChange={setColor}
              onSaved={() => setOpen(me.verified ? 3 : 2)}
              colorAside={avatar}
            />
          </StepCard>
          <StepCard
            n={2}
            title={t('start.stepLetterboxd')}
            done={me.verified}
            open={open === 2}
            onToggle={() => setOpen(open === 2 ? null : 2)}
          >
            <LetterboxdStep
              initial={
                me.verified && me.username
                  ? { kind: 'verified', username: me.username }
                  : me.claim
                    ? { kind: 'code', ...me.claim }
                    : { kind: 'username' }
              }
              onVerified={() => setOpen(3)}
              onSkip={() => setOpen(3)}
            />
          </StepCard>
          <StepCard
            n={3}
            title={t('start.stepZip')}
            done={zipDone || me.zip.films > 0}
            optional
            open={open === 3}
            onToggle={() => setOpen(open === 3 ? null : 3)}
          >
            <ZipStep saved={me.zip} onImported={() => setZipDone(true)} />
          </StepCard>
        </ol>

        {!ready && <p className="text-sm text-muted">{t('start.notReadyBody')}</p>}
      </div>

      <aside className="hidden md:sticky md:top-24 md:flex md:flex-col md:gap-3 md:self-start">
        <AvatarStage loadout={me.loadout} signatureColor={color} label={t('character.stillAlt')} />
        {me.verified && me.username && <p className="truncate font-mono text-xs text-muted">letterboxd.com/{me.username}</p>}
      </aside>
    </div>
  );
}

function StepCard({
  n,
  title,
  done,
  optional,
  open,
  onToggle,
  children,
}: {
  n: Step;
  title: string;
  done: boolean;
  optional?: boolean;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
}) {
  const t = useTranslations();
  const id = useId();
  return (
    <li className={cx('rounded-card border bg-surface transition-colors', open ? 'border-line-strong' : 'border-line')}>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-panel`}
          onClick={onToggle}
          className="flex min-h-16 w-full items-center gap-4 rounded-card px-5 text-left"
        >
          <span
            aria-hidden
            className={cx(
              'grid size-9 shrink-0 place-items-center rounded-control border font-pixel text-xl leading-none',
              done ? 'border-transparent bg-text text-bg' : 'border-line-strong text-muted',
            )}
          >
            {done ? '✓' : n}
          </span>
          <span className="flex-1 text-base font-medium">
            <span className="sr-only">{t('start.progress', { current: n, total: 3 })}: </span>
            {title}
          </span>
          {done ? (
            <Chip tone="neutral">{t('start.done')}</Chip>
          ) : (
            optional && <Chip tone="neutral">{t('common.optional')}</Chip>
          )}
          <span aria-hidden className={cx('text-muted transition-transform', open && 'rotate-90')}>
            ›
          </span>
        </button>
      </h2>
      <div id={`${id}-panel`} hidden={!open} className="border-t border-line px-5 pb-6 pt-5">
        {children}
      </div>
    </li>
  );
}
