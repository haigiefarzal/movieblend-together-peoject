'use client';

import { useTranslations } from 'next-intl';
import { useId, useState } from 'react';
import { errorKey, type ApiResult } from '@/app/[locale]/_lib/api';
import { Button } from '@/components/ui/Button';
import { Field, FormStatus, inputClass } from '@/components/ui/Field';
import { useFocusTarget } from '@/components/ui/useFocusTarget';

/**
 * Konfirmasi tahun lahir (kontrak A7: `POST /api/me/age`, sekali per akun). Dua langkah: isi tahun → konfirmasi
 * "nggak bisa diubah" → kirim. Di bawah 13 = 403 `too_young` (Lobi tutup, Blend tetap jalan).
 */
export function AgeForm({
  submit,
  onDone,
  idPrefix,
}: {
  submit: (birthYear: number) => Promise<ApiResult<{ isAdult: boolean }>>;
  onDone: (result: { isAdult: boolean } | { closed: true }) => void;
  idPrefix?: string;
}) {
  const t = useTranslations();
  const auto = useId();
  const id = `${idPrefix ?? auto}-year`;
  const maxYear = new Date().getFullYear();
  const [value, setValue] = useState('');
  const [confirming, setConfirming] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRef, requestConfirm] = useFocusTarget<HTMLParagraphElement>();
  const [inputRef, requestInput] = useFocusTarget<HTMLInputElement>();

  const year = Number(value);
  const valid = /^\d{4}$/.test(value) && year >= 1900 && year <= maxYear;

  if (confirming !== null) {
    return (
      <div className="flex flex-col gap-4">
        <p ref={confirmRef} tabIndex={-1} className="text-base leading-relaxed outline-none">
          {t('lobby.age.confirm', { year: confirming })}
        </p>
        {error && <FormStatus tone="error">{error}</FormStatus>}
        <div className="flex flex-wrap gap-3">
          <Button
            variant="primary"
            aria-disabled={busy || undefined}
            onClick={async () => {
              if (busy) return;
              setBusy(true);
              setError(null);
              const r = await submit(confirming);
              setBusy(false);
              if (r.ok) return onDone({ isAdult: r.data.isAdult });
              if (r.code === 'too_young') return onDone({ closed: true });
              setError(t(errorKey(r.code)));
            }}
          >
            {t('lobby.age.confirmYes', { year: confirming })}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              requestInput();
              setConfirming(null);
              setError(null);
            }}
          >
            {t('lobby.age.confirmNo')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!valid) {
          setError(t('lobby.age.invalid', { year: maxYear }));
          return;
        }
        setError(null);
        requestConfirm();
        setConfirming(year);
      }}
    >
      <Field id={id} label={t('lobby.age.label')} help={t('lobby.age.minorNote')}>
        <input
          ref={inputRef}
          id={id}
          name="birthYear"
          inputMode="numeric"
          autoComplete="bday-year"
          pattern="[0-9]{4}"
          maxLength={4}
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, '').slice(0, 4))}
          aria-invalid={error ? true : undefined}
          aria-describedby={`${id}-help`}
          className={`${inputClass} max-w-40 font-mono tracking-[0.2em]`}
          placeholder="1999"
        />
      </Field>
      {error && <FormStatus tone="error">{error}</FormStatus>}
      <div>
        <Button type="submit" variant="primary" chevron>
          {t('lobby.age.submit')}
        </Button>
      </div>
    </form>
  );
}
