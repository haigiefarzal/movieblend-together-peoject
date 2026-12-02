'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { Character2D } from '@/components/character/Character2D';
import type { CharacterOptions } from '@/components/character/RiveCharacter';
import { RIVE_SRC } from '@/components/character/rive-contract';
import { accentStyle } from '@/components/ui/accent';
import { ChipButton } from '@/components/ui/Chip';
import type { Socket } from '@/lib/types';

const COLORS = ['#ED7524', '#198294', '#A12A7B', '#E8C35A'];
const SKINS = ['#F2D3B3', '#D9A67E', '#A86F4C', '#6B4430'];

/** Lab buat ngecek file .riv karakter: semua pilihan dibaca langsung dari enum di file. */
export function CharacterLab() {
  const t = useTranslations('characterLab');
  const [exists, setExists] = useState<boolean | null>(null);
  const [failed, setFailed] = useState(false);
  const [options, setOptions] = useState<CharacterOptions | null>(null);
  const [hair, setHair] = useState<string>();
  const [outfit, setOutfit] = useState<string>();
  const [clip, setClip] = useState<string>();
  const [accessories, setAccessories] = useState<Partial<Record<Socket, string>>>({});
  const [color, setColor] = useState(COLORS[0]!);
  const [skin, setSkin] = useState(SKINS[1]!);
  const [still, setStill] = useState(false);

  useEffect(() => {
    let alive = true;
    fetch(RIVE_SRC, { method: 'HEAD' }).then(
      (r) => alive && setExists(r.ok),
      () => alive && setExists(false),
    );
    return () => {
      alive = false;
    };
  }, []);

  const onReady = useCallback((_: unknown, o: CharacterOptions) => setOptions(o), []);

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_18rem]" style={accentStyle(color, null)}>
      <div className="h-[min(70dvh,40rem)] w-full overflow-hidden rounded-card border border-line bg-surface">
        {exists && !failed ? (
          <Character2D
            hair={hair}
            outfit={outfit}
            clip={clip}
            accessories={accessories}
            signatureColor={color}
            skinTone={skin}
            still={still}
            onReady={onReady}
            onLoadError={() => setFailed(true)}
            className="size-full"
          />
        ) : (
          exists !== null && (
            <p className="grid size-full place-items-center p-6 text-center text-sm text-muted">
              {failed ? t('failed') : t('missing', { url: RIVE_SRC })}
            </p>
          )
        )}
      </div>

      <div className="space-y-6">
        <Swatches label={t('color')} colors={COLORS} value={color} onChange={setColor} />
        <Swatches label={t('skin')} colors={SKINS} value={skin} onChange={setSkin} />
        <Options label={t('motion')} values={['moving', 'still']} value={still ? 'still' : 'moving'} onChange={(v) => setStill(v === 'still')} format={(v) => t(v as 'moving' | 'still')} />
        {options && (
          <>
            <Options label={t('hair')} values={options.hair} value={hair} onChange={setHair} />
            <Options label={t('outfit')} values={options.outfit} value={outfit} onChange={setOutfit} />
            <Options label={t('clip')} values={options.clip} value={clip} onChange={setClip} />
            {(Object.entries(options.accessories) as Array<[Socket, string[]]>).map(([socket, values]) => (
              <Options
                key={socket}
                label={t('accessory', { socket })}
                values={values}
                value={accessories[socket]}
                onChange={(v) => setAccessories((a) => ({ ...a, [socket]: v }))}
              />
            ))}
          </>
        )}
      </div>
    </div>
  );
}

function Options({
  label,
  values,
  value,
  onChange,
  format = (v) => v,
}: {
  label: string;
  values: string[];
  value?: string;
  onChange: (v: string) => void;
  format?: (v: string) => string;
}) {
  if (values.length === 0) return null;
  return (
    <fieldset>
      <legend className="mb-label">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {values.map((v) => (
          <ChipButton key={v} selected={value === v} onClick={() => onChange(v)}>
            <span className="font-mono">{format(v)}</span>
          </ChipButton>
        ))}
      </div>
    </fieldset>
  );
}

function Swatches({
  label,
  colors,
  value,
  onChange,
}: {
  label: string;
  colors: string[];
  value: string;
  onChange: (c: string) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-label">{label}</legend>
      <div className="mt-2 flex gap-2">
        {colors.map((c) => (
          <button
            key={c}
            type="button"
            aria-label={c}
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className="size-11 rounded-full ring-offset-2 ring-offset-bg aria-pressed:ring-2 aria-pressed:ring-text"
            style={{ background: c }}
          />
        ))}
      </div>
    </fieldset>
  );
}
