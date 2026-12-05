'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from './Button';

/** Salin teks ke clipboard. Status "Disalin" diumumin ke pembaca layar, balik normal setelah 2 detik. */
export function CopyButton({
  value,
  label,
  doneLabel,
  variant = 'secondary',
  className,
}: {
  value: string;
  label?: string;
  doneLabel?: string;
  variant?: 'primary' | 'secondary' | 'ghost';
  className?: string;
}) {
  const t = useTranslations('common');
  const [copied, setCopied] = useState(false);
  return (
    <Button
      type="button"
      variant={variant}
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          setCopied(false);
        }
      }}
    >
      <span aria-live="polite">{copied ? (doneLabel ?? t('copied')) : (label ?? t('copy'))}</span>
    </Button>
  );
}
