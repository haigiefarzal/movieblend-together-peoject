import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { cx } from './cx';

/**
 * Logo MovieBlend. Sumber: public/brand/derived/*.webp, hasil crop otomatis `pnpm brand:assets`
 * dari logo asli (docs/brand.md). Jangan pakai file asli 1792×2400 langsung, jangan diwarnain atau dikasih efek.
 */
const SRC = {
  full: { src: '/brand/derived/logo.webp', width: 800, height: 607 },
  mark: { src: '/brand/derived/mark.webp', width: 480, height: 383 },
} as const;

export function Logo({
  variant = 'full',
  width = 160,
  priority = false,
  className,
}: {
  variant?: keyof typeof SRC;
  /** Lebar tampil dalam px. Monogram minimal 24 px (docs/brand.md). */
  width?: number;
  priority?: boolean;
  className?: string;
}) {
  const t = useTranslations('meta');
  const img = SRC[variant];
  const w = Math.max(24, width);
  return (
    <Image
      src={img.src}
      width={w}
      height={Math.round((w * img.height) / img.width)}
      alt={t('title')}
      priority={priority}
      className={cx('select-none', className)}
      draggable={false}
    />
  );
}
