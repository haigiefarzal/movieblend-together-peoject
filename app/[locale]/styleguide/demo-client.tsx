'use client';

import { useTranslations } from 'next-intl';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/Button';
import { ChipButton } from '@/components/ui/Chip';
import { DIRECTIONS, DEFAULT_DIRECTION, type Direction } from '@/components/ui/direction';
import { Sheet } from '@/components/ui/Sheet';
import type { Relationship } from '@/lib/types';

/** Pembungkus styleguide: ganti arah visual buat seluruh halaman (nggak disimpan). */
export function DirectionScope({ children }: { children: ReactNode }) {
  const t = useTranslations('styleguide.directions');
  const [dir, setDir] = useState<Direction>(DEFAULT_DIRECTION);
  return (
    <div data-direction={dir} className="bg-bg text-text">
      <div className="sticky top-0 z-40 border-b border-line bg-bg/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 overflow-x-auto px-5 py-2">
          <span className="mb-label shrink-0">{t('preview')}</span>
          {DIRECTIONS.map((d) => (
            <ChipButton key={d} selected={dir === d} onClick={() => setDir(d)}>
              {t(d)}
            </ChipButton>
          ))}
        </div>
      </div>
      {children}
    </div>
  );
}

export function RelationshipFilter() {
  const t = useTranslations('relationship');
  const options: Relationship[] = ['bestie', 'partner', 'rival', 'family'];
  const [value, setValue] = useState<Relationship>('bestie');
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((r) => (
        <ChipButton key={r} selected={value === r} onClick={() => setValue(r)}>
          {t(r)}
        </ChipButton>
      ))}
    </div>
  );
}

export function SheetDemo({ title, body }: { title: string; body: string }) {
  const t = useTranslations();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        {t('styleguide.sheet.open')}
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title} description={body}>
        <div className="flex flex-col gap-3 pb-2">
          <Button variant="blend" onClick={() => setOpen(false)}>
            {t('lobby.inviteToBlend')}
          </Button>
          <Button variant="ghost" onClick={() => setOpen(false)}>
            {t('common.close')}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
