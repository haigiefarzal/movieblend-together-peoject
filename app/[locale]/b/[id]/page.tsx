import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { notFound } from 'next/navigation';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { PublicBlendView } from '@/components/blend/PublicBlendView';
import { redirect } from '@/i18n/navigation';
import { tierLabelKey } from '@/lib/engine/tier';
import { clientIp } from '@/lib/security/ip';
import { hitLimit } from '@/lib/security/rate-limit.server';
import { loadPublicBlend } from '../../_lib/blend.server';
import { getSessionUser } from '../../_lib/session';

type Params = Promise<{ locale: string; id: string }>;

const cardPath = (id: string, format: 'post' | 'og', locale: string) => `/api/share/${encodeURIComponent(id)}/${format}?locale=${locale}`;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale });
  const user = await getSessionUser();
  const data = await loadPublicBlend(id, user?.id ?? null);
  // Nggak publik = sama dengan nggak ada: metadata umum, tanpa gambar kartu.
  if (!data) return { title: t('notFound.metaTitle'), robots: { index: false } };
  const tier = t(tierLabelKey(data.score, data.relationship));
  const title =
    data.names?.a && data.names.b
      ? t('publicBlend.metaTitle', { a: `@${data.names.a}`, b: `@${data.names.b}`, score: data.score })
      : t('publicBlend.metaTitleAnon', { score: data.score });
  const image = { url: cardPath(id, 'og', locale), width: 1200, height: 630, alt: `${title}. ${tier}` };
  return {
    title,
    description: t('publicBlend.metaDescription', { tier }),
    // Link yang dibagikan, bukan halaman buat mesin pencari.
    robots: { index: false, follow: true },
    openGraph: { title, description: t('publicBlend.metaDescription', { tier }), images: [image], type: 'website' },
    twitter: { card: 'summary_large_image', title, images: [image.url] },
  };
}

/**
 * Kartu Blend publik (Orang B tiruan/haigie). Tampil cuma kalau DUA anggota setuju publik; selain itu 404, persis kayak
 * blend yang nggak ada. Anggota yang buka link ini dialihkan ke halaman hasilnya. Batas lihat per IP (bucket halaman
 * publik yang sama dengan halaman undangan).
 */
export default async function PublicBlendPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  setRequestLocale(locale);
  const verdict = await hitLimit('inviteView', clientIp(await headers()));
  if (!verdict.allowed) notFound();

  const user = await getSessionUser();
  const data = await loadPublicBlend(id, user?.id ?? null);
  if (!data) notFound();
  if (data.viewerIsMember) redirect({ href: `/blend/${id}`, locale });

  return (
    <PublicBlendView
      locale={locale}
      score={data.score}
      relationship={data.relationship}
      names={data.names}
      cardSrc={cardPath(id, 'post', locale)}
      signedIn={Boolean(user)}
    />
  );
}
