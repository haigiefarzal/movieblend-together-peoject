import { Avatar } from '@/components/character/Avatar';
import type { Clip } from '@/components/character/pixel/compose';
import { BACKDROP, PixelArt, backdropSrc } from '@/components/ui/PixelArt';
import { cx } from '@/components/ui/cx';
import type { PublicLoadout } from '@/lib/profile/public';

/**
 * Karakter di atas latarnya (item `backdrop`). Latar 48 × 60 piksel, avatar 22 × 28 sel: satu piksel latar = satu sel
 * avatar, jadi dunianya kerasa satu skala. Avatar berdiri bawah-tengah.
 */
export function AvatarStage({
  loadout,
  signatureColor,
  clip = 'idle',
  still,
  className,
  label,
  backdropAlt = '',
}: {
  loadout: Pick<PublicLoadout, 'hair' | 'outfit' | 'pose' | 'backdrop' | 'skinTone' | 'equipped'>;
  signatureColor?: string | null;
  clip?: Clip;
  still?: boolean;
  className?: string;
  label?: string;
  backdropAlt?: string;
}) {
  return (
    <div className={cx('relative aspect-[4/5] overflow-hidden rounded-glass border border-line bg-surface', className)}>
      <PixelArt src={backdropSrc(loadout.backdrop)} width={BACKDROP.width} height={BACKDROP.height} alt={backdropAlt} className="absolute inset-0 size-full" />
      <Avatar
        hair={loadout.hair}
        outfit={loadout.outfit}
        pose={loadout.pose}
        equipped={loadout.equipped}
        skinTone={loadout.skinTone}
        signatureColor={signatureColor}
        clip={clip}
        still={still}
        label={label}
        className="absolute bottom-[3.33%] left-[27.08%] aspect-[22/28] w-[45.83%]"
      />
    </div>
  );
}
