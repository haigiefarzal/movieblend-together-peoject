import type { ButtonHTMLAttributes } from 'react';
import { cx } from './cx';

export type ButtonVariant = 'primary' | 'secondary' | 'blend' | 'ghost';

const variants: Record<ButtonVariant, string> = {
  primary: 'bg-text text-bg hover:bg-ivory/90',
  secondary: 'border border-line-strong text-text hover:bg-surface',
  // Gradasi blend cuma buat aksi utama momen blend (mis. "Ajak Blend").
  blend: 'mb-blend-bg text-ivory [text-shadow:0_1px_1px_rgb(0_0_0/0.35)] hover:brightness-110',
  ghost: 'text-muted hover:text-text hover:bg-surface',
};

/** Kelas tombol, dipakai juga buat <Link> yang tampil kayak tombol. Tinggi 44 px (target sentuh). */
export function buttonClass(variant: ButtonVariant = 'primary', className?: string) {
  return cx(
    'inline-flex h-11 items-center justify-center gap-2 rounded-control px-5 text-sm font-medium',
    'transition-[background-color,filter,color] duration-[var(--mb-dur-1)] ease-dolly',
    'disabled:pointer-events-none disabled:opacity-50',
    variants[variant],
    className,
  );
}

export function Button({
  variant = 'primary',
  className,
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant }) {
  return <button type={type} className={buttonClass(variant, className)} {...rest} />;
}
