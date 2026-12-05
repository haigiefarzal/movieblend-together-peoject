'use client';

import { useTranslations } from 'next-intl';
import { useId, useState, useTransition } from 'react';
import { errorKey } from '@/app/[locale]/_lib/api';
import { savePrivacy, type ActionState } from '@/app/[locale]/_lib/profile-actions';
import { MINOR_PRIVACY, type Privacy } from '@/app/[locale]/_lib/profile-options';
import { Button } from '@/components/ui/Button';
import { FormStatus } from '@/components/ui/Field';
import { cx } from '@/components/ui/cx';
import { useRouter } from '@/i18n/navigation';

const SHELF = ['public', 'mutuals', 'private'] as const;
const CHAT = ['requests', 'mutuals', 'nobody'] as const;

/**
 * Setelan privasi (objek penuh tiap simpan). Selama umur belum dikonfirmasi 18+, kontrolnya dikunci dan nilainya
 * ditampilkan apa adanya (database juga maksa lewat trigger), plus penjelasan kenapa.
 */
export function PrivacyForm({ initial, isAdult, ageConfirmed }: { initial: Privacy; isAdult: boolean; ageConfirmed: boolean }) {
  const t = useTranslations();
  const router = useRouter();
  const id = useId();
  const [value, setValue] = useState<Privacy>(isAdult ? initial : MINOR_PRIVACY);
  const [status, setStatus] = useState<ActionState>(null);
  const [pending, start] = useTransition();
  const locked = !isAdult;

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        start(async () => {
          const result = await savePrivacy(null, data);
          setStatus(result);
          if (result?.ok) router.refresh();
        });
      }}
    >
      {locked && (
        <p className="flex gap-2.5 rounded-control border border-line bg-surface-2 p-4 text-sm leading-relaxed text-muted">
          <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-[1px] bg-accent-b" />
          {ageConfirmed ? t('settings.privacyMinor') : t('settings.privacyAgeUnset')}
        </p>
      )}
      <fieldset disabled={locked} className="flex flex-col gap-6 disabled:opacity-60">
        <label htmlFor={`${id}-lobby`} className="flex cursor-pointer items-start justify-between gap-4">
          <span className="flex flex-col gap-1">
            <span className="text-sm font-medium">{t('settings.showInLobby')}</span>
            <span className="text-xs text-muted">{t('settings.showInLobbyHelp')}</span>
          </span>
          <input
            id={`${id}-lobby`}
            type="checkbox"
            name="showInLobby"
            checked={value.showInLobby}
            onChange={(e) => setValue({ ...value, showInLobby: e.target.checked })}
            className="peer sr-only"
          />
          <span
            aria-hidden
            className={cx(
              'relative mt-0.5 h-7 w-12 shrink-0 rounded-control border border-line-strong bg-bg transition-colors',
              'peer-checked:border-text peer-checked:bg-surface-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-text',
              'after:absolute after:left-1 after:top-1 after:size-[18px] after:rounded-[3px] after:bg-muted after:transition-transform',
              'peer-checked:after:translate-x-5 peer-checked:after:bg-text',
            )}
          />
        </label>
        <Radios
          name="shelf"
          legend={t('settings.shelfLabel')}
          hint={t('settings.shelfHint')}
          options={SHELF}
          value={value.shelf}
          onChange={(shelf) => setValue({ ...value, shelf })}
        />
        <Radios name="chat" legend={t('settings.chatLabel')} options={CHAT} value={value.chat} onChange={(chat) => setValue({ ...value, chat })} />
        {!locked && (
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit" variant="secondary" disabled={pending}>
              {pending ? t('common.saving') : t('settings.savePrivacy')}
            </Button>
            {status && !pending && (
              <FormStatus tone={status.ok ? 'muted' : 'error'}>{status.ok ? t('settings.saved') : t(errorKey(status.error))}</FormStatus>
            )}
          </div>
        )}
      </fieldset>
    </form>
  );
}

function Radios<T extends string>({
  name,
  legend,
  hint,
  options,
  value,
  onChange,
}: {
  name: 'shelf' | 'chat';
  legend: string;
  /** Penjelasan kecil di bawah pilihan (mis. Rak Film publik = ikut muncul di "Juga nonton"). */
  hint?: string;
  options: readonly T[];
  value: T;
  onChange: (v: T) => void;
}) {
  const t = useTranslations('settings');
  return (
    <fieldset>
      <legend className="mb-2.5 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label key={o} className="cursor-pointer">
            <input type="radio" name={name} value={o} checked={value === o} onChange={() => onChange(o)} className="peer sr-only" />
            <span
              className={cx(
                'flex min-h-11 items-center rounded-chip border border-line-strong px-4 text-sm text-muted transition-colors',
                'hover:text-text peer-checked:border-text peer-checked:bg-surface-2 peer-checked:text-text',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-text',
              )}
            >
              {t(`${name}_${o}` as `shelf_public`)}
            </span>
          </label>
        ))}
      </div>
      {hint && <p className="mt-2 max-w-prose text-xs leading-relaxed text-subtle">{hint}</p>}
    </fieldset>
  );
}
