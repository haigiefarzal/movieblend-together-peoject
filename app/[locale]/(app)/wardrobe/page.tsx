import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { WardrobeView } from '@/components/identity/WardrobeView';
import { TABS, type WardrobeTab } from '@/components/identity/wardrobe';
import { loadWardrobe } from '../../_lib/wardrobe.server';
import { getOwnProfile, requireUser } from '../../_lib/session';

/** Id checkout Polar cuma dipakai sebagai pemicu (nggak pernah dipercaya), tapi tetap dibatasi biar aman ditaruh di URL. */
const CHECKOUT_ID = /^[A-Za-z0-9_-]{1,100}$/;

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale });
  return { title: t('identity.wardrobe'), robots: { index: false } };
}

/**
 * Ruang Ganti (Orang B tiruan/haigie, B5 + B6). `?tab=<tab>` buka tab tertentu, `?checkout_id=` = balik dari checkout
 * Polar (cuma pemicu cek status ke server, bukan bukti bayar).
 */
export default async function WardrobePage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { locale } = await params;
  setRequestLocale(locale);
  const sp = await searchParams;
  const tab = typeof sp.tab === 'string' && (TABS as readonly string[]).includes(sp.tab) ? (sp.tab as WardrobeTab) : 'hair';
  const checkoutId = typeof sp.checkout_id === 'string' && CHECKOUT_ID.test(sp.checkout_id) ? sp.checkout_id : null;
  // Sesi habis pas lagi di checkout → balik ke sini setelah login, tab & pemicu cek status tetap kebawa.
  const query = new URLSearchParams({ ...(tab !== 'hair' && { tab }), ...(checkoutId && { checkout_id: checkoutId }) }).toString();
  const user = await requireUser(locale, `/${locale}/wardrobe${query ? `?${query}` : ''}`);
  const [me, data] = await Promise.all([getOwnProfile(user.id), loadWardrobe(user.id)]);

  return (
    <WardrobeView
      items={data.items}
      loadout={data.loadout}
      signatureColor={me?.signatureColor ?? null}
      username={me?.verified ? me.username : null}
      billingEnabled={data.billingEnabled}
      checkoutReturn={checkoutId !== null}
      initialTab={tab}
    />
  );
}
