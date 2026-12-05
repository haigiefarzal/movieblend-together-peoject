'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';
import { CharacterStage } from '@/components/character/CharacterStage';
import { accentStyle } from '@/components/ui/accent';
import { ChipButton } from '@/components/ui/Chip';
import type { CharacterApi } from '@/three/Character';
import { MODEL_URL } from '@/three/contract';
import type { RenderMode } from '@/three/device';

/** Model yang dicoba: aset resmi + model uji lokal (public/models/dev/, nggak di-commit). */
const MODELS = [MODEL_URL, '/models/dev/raka.glb'];
const COLORS = ['#ED7524', '#198294', '#A12A7B', '#E8C35A'];
const MODES: Array<RenderMode | 'auto'> = ['auto', 'canvas', 'still'];

export function CharacterLab() {
  const t = useTranslations('characterLab3d');
  const [available, setAvailable] = useState<string[] | null>(null);
  const [url, setUrl] = useState<string>();
  const [color, setColor] = useState(COLORS[0]!);
  const [mode, setMode] = useState<RenderMode | 'auto'>('auto');
  const [clips, setClips] = useState<string[]>([]);
  const [clip, setClip] = useState<string>();

  // Cek model mana yang beneran ada, biar useGLTF nggak dilempar 404.
  useEffect(() => {
    let alive = true;
    Promise.all(MODELS.map((m) => fetch(m, { method: 'HEAD' }).then((r) => (r.ok ? m : null), () => null))).then(
      (found) => {
        if (!alive) return;
        const ok = found.filter((m): m is string => !!m);
        setAvailable(ok);
        setUrl(ok[0]);
      },
    );
    return () => {
      alive = false;
    };
  }, []);

  const onReady = useCallback((api: CharacterApi) => setClips(Object.keys(api.actions)), []);

  return (
    <div className="grid gap-8 md:grid-cols-[1fr_18rem]" style={accentStyle(color, null)}>
      <div className="h-[min(70dvh,40rem)] w-full overflow-hidden rounded-card border border-line bg-surface">
        {url ? (
          <CharacterStage
            key={url}
            url={url}
            signatureColor={color}
            rimColor={color}
            clip={clip}
            controls
            mode={mode === 'auto' ? undefined : mode}
            onReady={onReady}
            className="size-full"
          />
        ) : (
          available && (
            <p className="grid size-full place-items-center p-6 text-center text-sm text-muted">
              {t('missing', { url: MODEL_URL })}
            </p>
          )
        )}
      </div>

      <div className="space-y-6">
        {available && available.length > 1 && (
          <fieldset>
            <legend className="mb-label">GLB</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {available.map((m) => (
                <ChipButton key={m} selected={url === m} onClick={() => setUrl(m)}>
                  <span className="font-mono">{m.split('/').pop()}</span>
                </ChipButton>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset>
          <legend className="mb-label">{t('color')}</legend>
          <div className="mt-2 flex gap-2">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={c}
                aria-pressed={color === c}
                onClick={() => setColor(c)}
                className="size-11 rounded-full ring-offset-2 ring-offset-bg aria-pressed:ring-2 aria-pressed:ring-text"
                style={{ background: c }}
              />
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-label">{t('clip')}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            <ChipButton selected={!clip} onClick={() => setClip(undefined)}>
              {t('none')}
            </ChipButton>
            {clips.map((c) => (
              <ChipButton key={c} selected={clip === c} onClick={() => setClip(c)}>
                <span className="font-mono">{c}</span>
              </ChipButton>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-label">{t('mode')}</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {MODES.map((m) => (
              <ChipButton key={m} selected={mode === m} onClick={() => setMode(m)}>
                <span className="font-mono">{m === 'auto' ? t('auto') : m}</span>
              </ChipButton>
            ))}
          </div>
        </fieldset>
      </div>
    </div>
  );
}
