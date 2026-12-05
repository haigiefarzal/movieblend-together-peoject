import Image from 'next/image';
import { getTranslations } from 'next-intl/server';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import { cx } from '@/components/ui/cx';
import { tmdbPoster } from '@/components/ui/PosterCard';
import { Link } from '@/i18n/navigation';
import type { FilmPerson } from '@/lib/films/social.server';

/** Rating 0,5–5 sebagai bintang (★★★½). `label` = teks lengkap buat pembaca layar. */
export function Stars({ rating, label, className }: { rating: number; label: string; className?: string }) {
  const full = Math.floor(rating);
  const half = rating - full >= 0.5;
  return (
    <span role="img" aria-label={label} className={cx('whitespace-nowrap leading-none tracking-[-0.06em] text-accent-a', className)}>
      {'★'.repeat(full)}
      {half ? '½' : ''}
    </span>
  );
}

export function Heart({ label, className }: { label: string; className?: string }) {
  return (
    <span role="img" aria-label={label} className={cx('leading-none text-[color:var(--mb-red)]', className)}>
      ♥
    </span>
  );
}

/** Poster 2:3. Tanpa poster: kotak berisi judul (film sendiri tetap tampil, beda dengan rak rekomendasi). */
export function FilmPoster({
  title,
  posterPath,
  sizes,
  priority = false,
  size = 'w342',
  className,
}: {
  title: string;
  posterPath: string | null;
  sizes: string;
  priority?: boolean;
  size?: 'w185' | 'w342' | 'w500';
  className?: string;
}) {
  return (
    <span className={cx('relative block aspect-[2/3] w-full overflow-hidden rounded-[6px] bg-surface ring-1 ring-line', className)}>
      {posterPath ? (
        <Image src={tmdbPoster(posterPath, size)} alt="" fill sizes={sizes} priority={priority} className="object-cover" />
      ) : (
        <span aria-hidden className="absolute inset-0 flex items-center justify-center p-2 text-center text-[11px] leading-tight text-muted">
          {title}
        </span>
      )}
    </span>
  );
}

/** Penonton 18+ yang belum verifikasi username: bagian sosial diganti ajakan verifikasi (syarat database). */
export async function VerifyHint() {
  const t = await getTranslations();
  return (
    <p className="mt-4 rounded-card border border-dashed border-line p-4 text-sm text-muted">
      {t.rich('films.also.verify', {
        link: (chunks) => (
          <Link href="/start" className="text-text underline underline-offset-2">
            {chunks}
          </Link>
        ),
      })}
    </p>
  );
}

/** Orang lain (cuma identitas publik) + link ke profil publiknya, tempat tombol Ajak Blend. */
export function PersonLink({ person, detail, className }: { person: FilmPerson; detail?: string; className?: string }) {
  const look = person.loadout;
  return (
    <Link
      href={`/u/${person.username}`}
      className={cx('group flex min-w-0 items-center gap-3 rounded-card p-1.5 pr-3 transition-colors duration-150 hover:bg-surface-2', className)}
    >
      <span className="relative size-11 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line">
        {look.pfp ? (
          // Sama dengan AvatarWithDecoration: PFP dari Storage Supabase, bukan lewat optimizer next/image.
          // eslint-disable-next-line @next/next/no-img-element
          <img src={look.pfp.url} alt="" className="size-full object-cover" loading="lazy" decoding="async" />
        ) : (
          <PixelAvatar
            headshot
            hair={look.hair}
            outfit={look.outfit}
            equipped={look.equipped}
            skinTone={look.skinTone}
            signatureColor={person.signatureColor}
            still
            className="absolute inset-0 size-full"
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate text-sm font-medium">@{person.username}</span>
        {detail && <span className="block truncate text-xs text-muted">{detail}</span>}
      </span>
    </Link>
  );
}
