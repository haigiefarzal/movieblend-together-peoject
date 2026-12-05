'use client';

import {
  Alignment,
  Fit,
  Layout,
  RuntimeLoader,
  useRive,
  useViewModel,
  useViewModelInstance,
  useViewModelInstanceBoolean,
  useViewModelInstanceColor,
  useViewModelInstanceEnum,
  type Rive,
} from '@rive-app/react-canvas';
import { useEffect, useRef } from 'react';
import type { Socket } from '@/lib/types';
import {
  CHARACTER,
  NONE,
  PROP,
  RIVE_SRC,
  RIVE_WASM_FALLBACK_URL,
  RIVE_WASM_URL,
  hexToRgb,
  pickEnumValue,
} from './rive-contract';

// WASM dari server sendiri (scripts/copy-rive-wasm.mjs), bukan CDN.
RuntimeLoader.setWasmUrl(RIVE_WASM_URL);
RuntimeLoader.setWasmFallbackUrl(RIVE_WASM_FALLBACK_URL);
RuntimeLoader.setWasmThreadsUrl(null);

export interface CharacterOptions {
  /** Daftar nilai enum yang ada di file .riv (buat Ruang Ganti / lab). */
  hair: string[];
  outfit: string[];
  clip: string[];
  accessories: Partial<Record<Socket, string[]>>;
}

export interface RiveCharacterProps {
  src?: string;
  /** id rambut (enum `hair`). Nggak dikenal → nilai default di file. */
  hair?: string;
  outfit?: string;
  /** Item per soket: nilai enum = slug item. Kosong → `none`. */
  accessories?: Partial<Record<Socket, string>>;
  /** Warna selera (hex) → properti warna `signature` (outfit). */
  signatureColor?: string;
  /** Warna kulit (hex) → `skin`. */
  skinTone?: string;
  /** Animasi solo (enum `clip`), mis. `idle`, `wave`. */
  clip?: string;
  /** Pose diam tanpa gerak (prefers-reduced-motion). */
  still?: boolean;
  className?: string;
  onReady?: (rive: Rive, options: CharacterOptions) => void;
  onLoadError?: () => void;
}

/**
 * Karakter 2D dari file Rive. Satu instance view model per karakter (`useNew`),
 * jadi dua karakter di satu halaman nggak saling ganggu.
 * Selalu dimuat lewat Character2D (next/dynamic, ssr: false); jangan import langsung dari halaman.
 */
export default function RiveCharacter({
  src = RIVE_SRC,
  hair,
  outfit,
  accessories,
  signatureColor,
  skinTone,
  clip,
  still = false,
  className,
  onReady,
  onLoadError,
}: RiveCharacterProps) {
  const { rive, RiveComponent } = useRive(
    {
      src,
      artboard: CHARACTER.artboard,
      stateMachines: CHARACTER.stateMachine,
      autoplay: true,
      autoBind: false,
      enableRiveAssetCDN: false, // aset (gambar/font) wajib di-embed ke .riv
      layout: new Layout({ fit: Fit.Contain, alignment: Alignment.BottomCenter }),
      onLoadError: () => onLoadError?.(),
    },
    { shouldUseIntersectionObserver: true }, // berhenti nge-render pas di luar layar
  );

  const vm = useViewModel(rive, { name: CHARACTER.viewModel });
  const vmi = useViewModelInstance(vm, { useNew: true, rive });

  const hairP = useViewModelInstanceEnum(PROP.hair, vmi);
  const outfitP = useViewModelInstanceEnum(PROP.outfit, vmi);
  const clipP = useViewModelInstanceEnum(PROP.clip, vmi);
  const stillP = useViewModelInstanceBoolean(PROP.still, vmi);
  const skinP = useViewModelInstanceColor(PROP.skin, vmi);
  const signatureP = useViewModelInstanceColor(PROP.signature, vmi);
  // Hook nggak boleh di loop, jadi tiap soket ditulis satu-satu (urutannya = SOCKETS).
  const sockets = {
    head: useViewModelInstanceEnum('head', vmi),
    face: useViewModelInstanceEnum('face', vmi),
    back: useViewModelInstanceEnum('back', vmi),
    handL: useViewModelInstanceEnum('handL', vmi),
    handR: useViewModelInstanceEnum('handR', vmi),
    feet: useViewModelInstanceEnum('feet', vmi),
    aura: useViewModelInstanceEnum('aura', vmi),
  } satisfies Record<Socket, ReturnType<typeof useViewModelInstanceEnum>>;

  useSyncEnum(hairP, hair);
  useSyncEnum(outfitP, outfit);
  useSyncEnum(clipP, clip, 'idle');
  useSyncEnum(sockets.head, accessories?.head ?? NONE, NONE);
  useSyncEnum(sockets.face, accessories?.face ?? NONE, NONE);
  useSyncEnum(sockets.back, accessories?.back ?? NONE, NONE);
  useSyncEnum(sockets.handL, accessories?.handL ?? NONE, NONE);
  useSyncEnum(sockets.handR, accessories?.handR ?? NONE, NONE);
  useSyncEnum(sockets.feet, accessories?.feet ?? NONE, NONE);
  useSyncEnum(sockets.aura, accessories?.aura ?? NONE, NONE);

  const { setRgb: setSkin } = skinP;
  const { setRgb: setSignature } = signatureP;
  useEffect(() => {
    const rgb = hexToRgb(skinTone);
    if (vmi && rgb) setSkin(...rgb);
  }, [vmi, skinTone, setSkin]);
  useEffect(() => {
    const rgb = hexToRgb(signatureColor);
    if (vmi && rgb) setSignature(...rgb);
  }, [vmi, signatureColor, setSignature]);

  // Pose diam: kasih tahu state machine (kalau file-nya punya `still`), lalu berhentiin render loop.
  const { setValue: setStill } = stillP;
  useEffect(() => {
    if (!rive || !vmi) return;
    setStill(still);
    if (!still) {
      rive.play();
      return;
    }
    // Tunggu 2 frame biar pose & warna terbaru sempat kegambar, baru pause.
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => rive.pause());
    });
    return () => cancelAnimationFrame(id);
  }, [rive, vmi, still, setStill]);

  // Laporan nilai yang tersedia, sekali per file.
  const reported = useRef<Rive | null>(null);
  useEffect(() => {
    if (!rive || !vmi || !onReady || reported.current === rive) return;
    reported.current = rive;
    onReady(rive, {
      hair: hairP.values,
      outfit: outfitP.values,
      clip: clipP.values,
      accessories: Object.fromEntries(
        (Object.entries(sockets) as Array<[Socket, { values: string[] }]>)
          .filter(([, p]) => p.values.length > 0)
          .map(([s, p]) => [s, p.values]),
      ),
    });
  });

  return <RiveComponent className={className} aria-hidden />;
}

/** Set enum ke nilai yang valid tiap kali nilai yang diminta / daftar nilai di file berubah. */
function useSyncEnum(prop: ReturnType<typeof useViewModelInstanceEnum>, wanted: string | undefined, fallback?: string) {
  const { values, setValue, value } = prop;
  const key = values.join('|');
  useEffect(() => {
    const next = pickEnumValue(values, wanted, fallback);
    if (next !== undefined && next !== value) setValue(next);
    // `values` diwakili `key` biar array baru dengan isi sama nggak memicu ulang.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, wanted, fallback, value, setValue]);
}
