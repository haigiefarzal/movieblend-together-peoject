import type { Socket } from '@/lib/types';
import { Character2D } from './Character2D';
import { PixelAvatar } from './pixel/PixelAvatar';
import type { Clip } from './pixel/compose';

export interface AvatarProps {
  hair?: string | null;
  outfit?: string | null;
  pose?: string | null;
  equipped?: Partial<Record<Socket, string>>;
  skinTone?: string | null;
  signatureColor?: string | null;
  clip?: Clip;
  still?: boolean;
  flip?: boolean;
  className?: string;
  /** Teks alternatif; kosong = dekoratif. */
  label?: string;
}

/** Nyala begitu public/rive/character.riv beneran ada (Orang B/fadli). Literal biar di-inline Next saat build. */
export const RIVE_ENABLED = process.env.NEXT_PUBLIC_RIVE_CHARACTER === '1';

/**
 * Satu pintu karakter buat semua halaman. Selama `character.riv` belum ada: avatar pixel (SVG, tanpa JS).
 * Begitu `NEXT_PUBLIC_RIVE_CHARACTER=1`: karakter Rive, dengan avatar pixel sebagai cadangan kalau file gagal dimuat.
 */
export function Avatar({ hair, outfit, pose, equipped, skinTone, signatureColor, clip = 'idle', still, flip, className, label }: AvatarProps) {
  const pixel = (
    <PixelAvatar
      hair={hair}
      outfit={outfit}
      pose={pose}
      equipped={equipped}
      skinTone={skinTone}
      signatureColor={signatureColor}
      clip={clip}
      still={still}
      flip={flip}
      label={label}
      className="size-full"
    />
  );
  if (!RIVE_ENABLED) return <div className={className}>{pixel}</div>;
  return (
    <Character2D
      hair={hair ?? undefined}
      outfit={outfit ?? undefined}
      accessories={equipped}
      skinTone={skinTone ?? undefined}
      signatureColor={signatureColor ?? undefined}
      clip={clip}
      still={still}
      fallback={pixel}
      className={className}
    />
  );
}
