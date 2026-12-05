'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useId, useState, useSyncExternalStore, useTransition, type ReactNode } from 'react';
import { saveBasics, type ActionState } from '@/app/[locale]/_lib/profile-actions';
import { SIGNATURE_SWATCHES, guessRegion } from '@/app/[locale]/_lib/profile-options';
import { errorKey } from '@/app/[locale]/_lib/api';
import { DEFAULT_SIGNATURE } from '@/components/character/pixel/palette';
import { Button } from '@/components/ui/Button';
import { Field, FormStatus, selectClass } from '@/components/ui/Field';
import { cx } from '@/components/ui/cx';
import { usePathname, useRouter } from '@/i18n/navigation';
import { routing } from '@/i18n/routing';

export interface BasicsInitial {
  region: string | null;
  timeZone: string | null;
  signatureColor: string | null;
  locale: string | null;
}

const noop = () => () => {};
const browserRegion = () => guessRegion(navigator.languages ?? [navigator.language]) ?? '';
const browserTimeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
const serverEmpty = () => '';

function languageName(code: string) {
  try {
    return new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code;
  } catch {
    return code;
  }
}

/**
 * Warna selera, negara, zona waktu, bahasa. Dipakai di /start (langkah 1) dan /settings.
 * Negara & zona waktu yang belum diisi ditebak dari browser (cuma saran yang keliatan, pengguna tetap pencet simpan).
 */
export function BasicsForm({
  initial,
  regions,
  timeZones,
  submitLabel,
  onSaved,
  onColorChange,
  colorAside,
}: {
  initial: BasicsInitial;
  regions: { code: string; name: string }[];
  timeZones: string[];
  submitLabel: string;
  onSaved?: () => void;
  onColorChange?: (hex: string) => void;
  /** Elemen kecil di samping pilihan warna (mis. preview karakter di HP). */
  colorAside?: ReactNode;
}) {
  const t = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const guessedRegion = useSyncExternalStore(noop, browserRegion, serverEmpty);
  const guessedTz = useSyncExternalStore(noop, browserTimeZone, serverEmpty);

  const [color, setColor] = useState((initial.signatureColor ?? DEFAULT_SIGNATURE).toUpperCase());
  const [region, setRegion] = useState<string | null>(initial.region);
  const [timeZone, setTimeZone] = useState<string | null>(initial.timeZone);
  const [lang, setLang] = useState(
    initial.locale && (routing.locales as readonly string[]).includes(initial.locale) ? initial.locale : locale,
  );
  const [status, setStatus] = useState<ActionState>(null);
  const [pending, start] = useTransition();

  const regionValue = region ?? (regions.some((r) => r.code === guessedRegion) ? guessedRegion : '');
  const tzValue = timeZone ?? guessedTz;
  const tzList = tzValue && !timeZones.includes(tzValue) ? [tzValue, ...timeZones] : timeZones;

  function pick(hex: string) {
    const v = hex.toUpperCase();
    setColor(v);
    onColorChange?.(v);
  }

  function submit(form: HTMLFormElement) {
    const data = new FormData(form);
    start(async () => {
      const result = await saveBasics(null, data);
      setStatus(result);
      if (!result?.ok) return;
      if (lang !== locale) {
        // Bahasa ganti: pindah ke URL bahasa itu (query, mis. ?next=, ikut kebawa).
        router.replace(`${pathname}${window.location.search}`, { locale: lang });
        return;
      }
      router.refresh();
      onSaved?.();
    });
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        submit(e.currentTarget);
      }}
    >
      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 flex w-full items-baseline justify-between gap-3 text-sm font-medium">
          <span>{t('start.colorLabel')}</span>
          <span className="font-mono text-xs text-muted">{color}</span>
        </legend>
        <div className="flex items-start gap-4">
          <div className="grid flex-1 grid-cols-4 gap-2 sm:max-w-sm sm:grid-cols-6">
            {SIGNATURE_SWATCHES.map((hex) => (
              <label key={hex} className="relative cursor-pointer">
                <input
                  type="radio"
                  name="swatch"
                  value={hex}
                  checked={color === hex}
                  onChange={() => pick(hex)}
                  className="peer sr-only"
                />
                <span className="sr-only">{t('start.colorSwatch', { hex })}</span>
                <span
                  aria-hidden
                  style={{ backgroundColor: hex }}
                  className={cx(
                    'block aspect-square min-h-11 rounded-control border-2 border-transparent transition-transform',
                    'peer-checked:border-text peer-checked:scale-95 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-text',
                  )}
                />
                {color === hex && <span aria-hidden className="absolute inset-0 m-auto size-2 rounded-[1px] bg-text shadow-[0_0_0_2px_var(--mb-ink)]" />}
              </label>
            ))}
          </div>
          {colorAside}
        </div>
        <label className="flex w-fit cursor-pointer items-center gap-3 text-sm text-muted">
          <span className="relative block size-11 overflow-hidden rounded-control border border-line-strong">
            <input
              type="color"
              value={color.toLowerCase()}
              onChange={(e) => pick(e.target.value)}
              className="absolute -inset-2 size-[calc(100%+1rem)] cursor-pointer border-0 bg-transparent p-0"
            />
          </span>
          {t('start.colorCustom')}
        </label>
        <input type="hidden" name="signatureColor" value={color} />
        <p className="text-xs leading-relaxed text-muted">{t('start.colorHelp')}</p>
      </fieldset>

      <Field id={`${id}-region`} label={t('start.regionLabel')} help={t('start.regionHelp')}>
        <select
          id={`${id}-region`}
          name="region"
          required
          value={regionValue}
          onChange={(e) => setRegion(e.target.value)}
          aria-describedby={`${id}-region-help`}
          className={selectClass}
        >
          <option value="" disabled>
            {t('start.regionPlaceholder')}
          </option>
          {regions.map((r) => (
            <option key={r.code} value={r.code}>
              {r.name}
            </option>
          ))}
        </select>
      </Field>

      <div className="grid gap-6 sm:grid-cols-2">
        <Field id={`${id}-tz`} label={t('start.timeZoneLabel')}>
          <select
            id={`${id}-tz`}
            name="timeZone"
            required
            value={tzValue}
            onChange={(e) => setTimeZone(e.target.value)}
            className={selectClass}
          >
            {!tzValue && <option value="" disabled />}
            {tzList.map((tz) => (
              <option key={tz} value={tz}>
                {tz.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </Field>
        <Field id={`${id}-lang`} label={t('start.languageLabel')}>
          <select id={`${id}-lang`} name="locale" value={lang} onChange={(e) => setLang(e.target.value)} className={selectClass}>
            {routing.locales.map((code) => (
              <option key={code} value={code} lang={code}>
                {languageName(code)}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <Button type="submit" disabled={pending} chevron={!pending}>
          {pending ? t('common.saving') : submitLabel}
        </Button>
        {status && !pending && (
          <FormStatus tone={status.ok ? 'muted' : 'error'}>{status.ok ? t('settings.saved') : t(errorKey(status.error))}</FormStatus>
        )}
      </div>
    </form>
  );
}
