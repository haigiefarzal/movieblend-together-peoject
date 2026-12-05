import type { Metadata } from 'next';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { buttonClass } from '@/components/ui/Button';
import { WardrobeView } from '@/components/identity/WardrobeView';
import { TABS, type WardrobeTab } from '@/components/identity/wardrobe';
import { Link } from '@/i18n/navigation';
import { hitLimit } from '@/lib/security/rate-limit.server';
import { loadWardrobe } from '../../_lib/wardrobe.server';
import { getOwnProfile, requireUser } from '../../_lib/session';
import { purchaseAgeError } from '@/lib/billing/age';

const DEFAULT_TAB: WardrobeTab = 'film';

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
  // Default = tab Film (koleksi kostum film, trial 14 hari sejak daftar).
  const tab = typeof sp.tab === 'string' && (TABS as readonly string[]).includes(sp.tab) ? (sp.tab as WardrobeTab) : DEFAULT_TAB;
  const checkoutId = typeof sp.checkout_id === 'string' && CHECKOUT_ID.test(sp.checkout_id) ? sp.checkout_id : null;
  // Sesi habis pas lagi di checkout → balik ke sini setelah login, tab & pemicu cek status tetap kebawa.
  const query = new URLSearchParams({ ...(tab !== DEFAULT_TAB && { tab }), ...(checkoutId && { checkout_id: checkoutId }) }).toString();
  const path = `/wardrobe${query ? `?${query}` : ''}`;
  const user = await requireUser(locale, `/${locale}${path}`);
  // Batas baca per user sama dengan GET /api/me/items (`userRead`), dicek sebelum katalog + inventori dibaca.
  const verdict = await hitLimit('userRead', user.id);
  if (!verdict.allowed) return <WardrobeLimited retryHref={path} />;
  const [me, data] = await Promise.all([getOwnProfile(user.id), loadWardrobe(user.id)]);

  return (
    <WardrobeView
      items={data.items}
      loadout={data.loadout}
      signatureColor={me?.signatureColor ?? null}
      username={me?.verified ? me.username : null}
      billingEnabled={data.billingEnabled}
      coins={data.coins}
      trial={data.trial}
      coinPacks={data.coinPacks}
      // Sama persis dengan cek di POST /api/billing/checkout (server tetap ngecek ulang).
      payBlock={purchaseAgeError(me && { is_adult: me.isAdult, age_confirmed_at: me.ageConfirmed ? 'confirmed' : null })}
      checkoutReturn={checkoutId !== null}
      initialTab={tab}
    />
  );
}

/** Kena batas baca: pesan + Coba lagi (link ke halaman yang sama, tab & pemicu checkout tetap kebawa). */
async function WardrobeLimited({ retryHref }: { retryHref: string }) {
  const t = await getTranslations();
  return (
    <section aria-labelledby="wardrobe-limited" className="flex max-w-xl flex-col gap-4 py-12">
      <h1 id="wardrobe-limited" className="font-display text-3xl text-ivory">
        {t('identity.wardrobe')}
      </h1>
      <p role="alert" className="text-muted">
        {t('error.rate_limited')}
      </p>
      <Link href={retryHref} className={buttonClass('secondary', 'self-start')}>
        {t('common.retry')}
      </Link>
    </section>
  );
}
