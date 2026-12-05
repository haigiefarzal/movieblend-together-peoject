import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { ChevronCapsule } from './ChevronCapsule';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'blend' | 'ghost' | 'danger';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-text text-bg hover:opacity-90',
  // "Keycap": permukaan +2 dengan kilau tipis dan garis gading (docs/design.md).
  secondary: 'mb-keycap bg-surface-2 text-text border border-line-strong hover:opacity-90',
  // Gradasi blend cuma buat aksi utama momen blend (mis. "Ajak Blend").
  blend: 'mb-blend-bg text-ivory [text-shadow:0_1px_1px_rgb(0_0_0/0.35)] hover:brightness-110',
  ghost: 'text-muted hover:text-text hover:bg-surface',
  danger: 'border border-[color:var(--mb-red)]/60 text-text hover:bg-[color:var(--mb-red)]/15',
};

/** Kelas tombol, dipakai juga buat <Link> yang tampil kayak tombol. Tinggi 44 px (target sentuh). */
export function buttonClass(variant: ButtonVariant = 'primary', className?: string) {
  return cx(
    'inline-flex h-11 select-none items-center justify-center gap-2.5 rounded-control px-5 text-sm font-medium tracking-[-0.01em]',
    'transition-[opacity,filter,background-color,color] duration-150 ease-dolly',
    'disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50',
    variants[variant],
    className,
  );
}

/** Isi tombol + kapsul chevron opsional (keycap). */
export function ButtonLabel({ children, chevron }: { children: ReactNode; chevron?: boolean | 'left' | 'down' }) {
  if (!chevron) return <>{children}</>;
  return (
    <>
      {chevron === 'left' ? <ChevronCapsule direction="left" /> : null}
      <span>{children}</span>
      {chevron && chevron !== 'left' ? <ChevronCapsule direction={chevron === 'down' ? 'down' : 'right'} /> : null}
    </>
  );
}

export function Button({
  variant = 'primary',
  chevron,
  className,
  type = 'button',
  children,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant; chevron?: boolean | 'left' | 'down' }) {
  return (
    <button type={type} className={buttonClass(variant, className)} {...rest}>
      <ButtonLabel chevron={chevron}>{children}</ButtonLabel>
    </button>
  );
}
