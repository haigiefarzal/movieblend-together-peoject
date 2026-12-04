import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { cx } from './cx';

export type ChipTone = 'neutral' | 'a' | 'b' | 'blend';

const tones: Record<ChipTone, string> = {
  neutral: 'border-line-strong text-muted',
  a: 'border-accent-a/60 text-text [--chip-dot:var(--mb-a)]',
  b: 'border-accent-b/70 text-text [--chip-dot:var(--mb-b)]',
  blend: 'border-transparent text-text',
};

const base =
  'inline-flex items-center gap-1.5 rounded-chip border px-3 text-xs leading-none whitespace-nowrap transition-colors duration-[var(--mb-dur-1)] ease-dolly';

type CommonProps = {
  tone?: ChipTone;
  /** Titik warna kecil di depan (aksen A/B). */
  dot?: boolean;
  icon?: ReactNode;
  className?: string;
  children: ReactNode;
};

function Inner({ tone, dot, icon, children }: CommonProps) {
  return (
    <>
      {tone === 'blend' && (
        <span
          aria-hidden
          className="absolute inset-0 -z-10 rounded-chip p-px mb-blend-bg [mask:linear-gradient(#000_0_0)_content-box_exclude,linear-gradient(#000_0_0)]"
        />
      )}
      {dot && <span aria-hidden className="size-1.5 rounded-full bg-[var(--chip-dot,var(--mb-muted))]" />}
      {icon}
      <span>{children}</span>
    </>
  );
}

/** Label kecil berbentuk pil: genre, platform, alasan, filter. */
export function Chip({ tone = 'neutral', dot, icon, className, children }: CommonProps) {
  return (
    <span className={cx(base, 'relative isolate h-7', tones[tone], className)}>
      <Inner tone={tone} dot={dot} icon={icon}>
        {children}
      </Inner>
    </span>
  );
}

/** Versi tombol (filter/tab). Tinggi 44 px biar enak disentuh; `selected` = aktif. */
export function ChipButton({
  tone = 'neutral',
  dot,
  icon,
  selected = false,
  className,
  children,
  ...rest
}: CommonProps & { selected?: boolean } & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children'>) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        base,
        'relative isolate h-11 cursor-pointer hover:border-line-strong hover:text-text',
        selected ? 'border-text bg-text text-bg hover:text-bg' : tones[tone],
        className,
      )}
      {...rest}
    >
      <Inner tone={selected ? 'neutral' : tone} dot={dot} icon={icon}>
        {children}
      </Inner>
    </button>
  );
}

/**
 * Chip sebagai radio ASLI (buat pilihan satu-dari-banyak: format kartu, klip, dsb.). Satu tab stop per grup, panah
 * keyboard pindah pilihan, nama grup dari `<legend>` fieldset pembungkus. Tampilannya sama dengan `ChipButton`.
 */
export function ChipRadio({
  name,
  value,
  checked,
  onChange,
  disabled,
  className,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onChange: (value: string) => void;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <label className={cx('relative inline-flex', disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer', className)}>
      <input type="radio" name={name} value={value} checked={checked} disabled={disabled} onChange={() => onChange(value)} className="peer sr-only" />
      <span
        className={cx(
          base,
          'relative isolate h-11 w-full justify-center peer-focus-visible:ring-2 peer-focus-visible:ring-text peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg',
          checked ? 'border-text bg-text text-bg' : cx(tones.neutral, !disabled && 'hover:border-line-strong hover:text-text'),
        )}
      >
        <span>{children}</span>
      </span>
    </label>
  );
}
