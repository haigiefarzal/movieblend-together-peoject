'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import type { Clip } from '@/components/character/pixel/compose';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { ChipRadio } from '@/components/ui/Chip';
import { BACKDROP, PixelArt, backdropSrc } from '@/components/ui/PixelArt';
import { accentStyle } from '@/components/ui/accent';
import { cx } from '@/components/ui/cx';
import { Link } from '@/i18n/navigation';
import type { PublicLoadout } from '@/lib/profile/public';
import { AvatarStage } from './AvatarStage';
import { AvatarWithDecoration } from './AvatarWithDecoration';
import { CheckoutReturn } from './CheckoutReturn';
import { CoinTopUp, type PayBlock } from './CoinTopUp';
import { FilmPass } from './FilmPass';
import { filmInfo } from './films';
import { ItemInfo } from './ItemInfo';
import { ItemTile, NoneTile } from './ItemTile';
import { itemKey } from './item-key';
import { PfpPanel, type PfpDraft } from './PfpPanel';
import {
  SKIN_TONES,
  TABS,
  filmGroups,
  isMainSlot,
  isWorn,
  itemsInTab,
  rememberCheckoutCoins,
  rememberCheckoutSku,
  slotFor,
  tabOf,
  takeOff,
  wear,
  withSlotFrom,
  wornSlug,
  type CoinPack,
  type CostumeTrial,
  type Slot,
  type WardrobeItem,
  type WardrobeTab,
} from './wardrobe';

const CLIP_CHOICES: Clip[] = ['idle', 'walk', 'wave', 'sit'];
/** Jeda simpan warna kulit setelah pilihan terakhir (ms). */
const SKIN_SAVE_DELAY_MS = 450;

export interface WardrobeProps {
  items: WardrobeItem[];
  loadout: PublicLoadout;
  signatureColor: string | null;
  /** Username terverifikasi (buat link profil publik); null = belum punya profil publik. */
  username: string | null;
  billingEnabled: boolean;
  /** Saldo koin dari server (kostum film). */
  coins?: number;
  /** Trial kostum film 14 hari sejak daftar. */
  trial?: CostumeTrial | null;
  /** Paket koin aktif (kosong = top-up "segera hadir"). */
  coinPacks?: CoinPack[];
  /** Kenapa belum boleh top up (`purchaseAgeError` di server). null = boleh; server tetap ngecek ulang di checkout. */
  payBlock?: PayBlock;
  /** Balik dari checkout (`?checkout_id=`): cek status ke server. */
  checkoutReturn: boolean;
  /** /styleguide/views: tanpa API, perubahan cuma di state lokal. */
  fixture?: boolean;
  initialTab?: WardrobeTab;
  /** Lab: item yang langsung kepilih / sheet top-up langsung kebuka. */
  initialSelected?: string;
  initialTopUp?: boolean;
}

/**
 * Ruang Ganti (B5). Panggung karakter = "cermin" (nempel di atas pas digulir di HP, nempel di kiri di desktop),
 * 8 tab item, kartu detail. Item yang dimiliki langsung dipasang pas diklik (optimistic, server yang mutusin lewat
 * `equip_item`); item yang kekunci bisa DICOBA di panggung dulu, lengkap dengan syarat & progresnya.
 */
export function WardrobeView({
  items: initialItems,
  loadout: initial,
  signatureColor,
  username,
  billingEnabled,
  coins: initialCoins = 0,
  trial = null,
  coinPacks = [],
  payBlock = null,
  checkoutReturn,
  fixture,
  initialTab = 'film',
  initialSelected,
  initialTopUp = false,
}: WardrobeProps) {
  const t = useTranslations();
  const locale = useLocale();
  const baseId = useId();
  const [loadout, setLoadout] = useState(initial);
  // Koin & item yang baru dibeli di halaman ini (jawaban server), biar nggak perlu muat ulang.
  const [coins, setCoins] = useState(initialCoins);
  const [bought, setBought] = useState<ReadonlyMap<string, string>>(() => new Map());
  const [unlocking, setUnlocking] = useState(false);
  const [topUp, setTopUp] = useState<{ open: boolean; missing: number }>({ open: initialTopUp, missing: 0 });
  const [packBusy, setPackBusy] = useState<string | null>(null);
  const items = bought.size
    ? initialItems.map((i) => (bought.has(i.id) ? { ...i, owned: true, wearable: true, acquiredAt: bought.get(i.id) ?? null } : i))
    : initialItems;
  const [tab, setTab] = useState<WardrobeTab>(initialTab);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelected ?? null);
  const [busySlot, setBusySlot] = useState<Slot | 'skin' | null>(null);
  const [buying, setBuying] = useState(false);
  // Banner balik-dari-checkout disimpan lokal: `?checkout_id` dibuang dari URL pas pembelian masuk (prop jadi false),
  // tapi banner "pembayaran dikonfirmasi" tetap tampil sampai ditutup.
  const [checkoutShown, setCheckoutShown] = useState(checkoutReturn);
  const [clip, setClip] = useState<Clip>('idle');
  const [draft, setDraft] = useState<PfpDraft | null>(null);
  const [notice, setNotice] = useState<{ tone: 'muted' | 'error'; text: string } | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const tablistRef = useRef<HTMLDivElement>(null);
  const tabScrolled = useRef(false);

  // HP: deret tab bisa digeser. Tab aktif (mis. dari ?tab=decoration atau panah keyboard) digeser masuk layar,
  // cuma di dalam deretnya (halaman nggak ikut gulir).
  useEffect(() => {
    const list = tablistRef.current;
    const el = tabRefs.current[tab];
    if (!list || !el || list.scrollWidth <= list.clientWidth) return;
    const pad = 16;
    const smooth = tabScrolled.current && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    tabScrolled.current = true;
    const behavior: ScrollBehavior = smooth ? 'smooth' : 'auto';
    if (el.offsetLeft - pad < list.scrollLeft) list.scrollTo({ left: el.offsetLeft - pad, behavior });
    else if (el.offsetLeft + el.offsetWidth + pad > list.scrollLeft + list.clientWidth)
      list.scrollTo({ left: el.offsetLeft + el.offsetWidth + pad - list.clientWidth, behavior });
  }, [tab]);

  // Balik dari Polar pakai tombol Back (halaman dari bfcache): tombol Beli jangan nyangkut di "Membeli…".
  useEffect(() => {
    const onShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setBuying(false);
        setPackBusy(null);
      }
    };
    window.addEventListener('pageshow', onShow);
    return () => window.removeEventListener('pageshow', onShow);
  }, []);

  // Object URL draf PFP dilepas pas diganti atau halaman ditutup.
  const draftUrl = draft?.url;
  useEffect(() => () => {
    if (draftUrl) URL.revokeObjectURL(draftUrl);
  }, [draftUrl]);

  const tabItems = itemsInTab(items, tab);
  const selected = items.find((i) => i.id === selectedId && tabOf(i) === tab) ?? null;
  // Default kartu detail = item yang lagi dipakai di tab ini.
  const shown = selected ?? tabItems.find((i) => isWorn(i, loadout)) ?? null;
  // Dicoba di panggung = item yang belum boleh dipakai (kekunci). Kostum film selama trial langsung dipasang.
  const trying = selected && !selected.wearable ? selected : null;
  const preview = trying ? wear(loadout, trying) : loadout;
  const pfpTab = tab === 'pfp' || tab === 'decoration';
  const decorationItem = items.find((i) => i.kind === 'decoration' && i.slug === preview.decoration) ?? null;

  const announce = (text: string, tone: 'muted' | 'error' = 'muted') => setNotice({ tone, text });

  /**
   * Pasang / lepas lewat API (atau lokal di fixture). Optimistic, tapi CUMA slot ini yang disentuh: gagal = slot ini balik
   * ke nilai lama, berhasil = slot ini ikut jawaban server. Perubahan lain yang jalan barengan (PFP disimpan, warna kulit)
   * nggak ketimpa snapshot lama.
   */
  const commit = async (slot: Slot, next: PublicLoadout, itemId: string | null, okText: string) => {
    const before = loadout;
    setLoadout((l) => withSlotFrom(l, next, slot));
    setBusySlot(slot);
    if (fixture) {
      setBusySlot(null);
      announce(okText);
      return;
    }
    const res = await api<{ loadout: PublicLoadout }>('/api/me/loadout', { body: { slot, itemId } });
    setBusySlot(null);
    if (!res.ok) {
      setLoadout((l) => withSlotFrom(l, before, slot));
      announce(t(errorKey(res.code)), 'error');
      return;
    }
    setLoadout((l) => withSlotFrom(l, res.data.loadout, slot));
    announce(okText);
  };

  const onWear = (item: WardrobeItem) => {
    if (!item.wearable || busySlot) return;
    const slot = slotFor(item);
    if (wornSlug(loadout, slot) === item.slug) return;
    void commit(slot, wear(loadout, item), item.id, t('wardrobe.nowWearing', { name: t(itemKey(item.slug)) }));
  };

  const onTakeOff = (slot: Slot) => {
    if (busySlot || wornSlug(loadout, slot) === null) return;
    void commit(slot, takeOff(loadout, slot), null, t('wardrobe.removed'));
  };

  const onPick = (item: WardrobeItem) => {
    setSelectedId(item.id);
    if (!item.wearable) {
      announce(t('wardrobe.tryingOn', { name: t(itemKey(item.slug)) }));
      return;
    }
    const slot = slotFor(item);
    // Klik lagi item opsional yang lagi dipakai = lepas (aksesori, aura, dekorasi).
    if (isWorn(item, loadout) && !isMainSlot(slot)) onTakeOff(slot);
    else onWear(item);
  };

  // Warna kulit: radio asli (panah keyboard langsung ganti pilihan), jadi preview langsung tapi simpannya ditunda sampai
  // pilihan diam sebentar. Gagal = balik ke warna terakhir yang tersimpan di server.
  const savedSkin = useRef(initial.skinTone);
  const skinTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(skinTimer.current), []);
  const onSkin = (tone: string) => {
    setLoadout((l) => ({ ...l, skinTone: tone }));
    window.clearTimeout(skinTimer.current);
    if (fixture) return;
    skinTimer.current = window.setTimeout(async () => {
      if (tone.toUpperCase() === savedSkin.current.toUpperCase()) return;
      setBusySlot('skin');
      const res = await api<{ loadout: PublicLoadout }>('/api/me/loadout', { body: { skinTone: tone } });
      setBusySlot((b) => (b === 'skin' ? null : b));
      if (!res.ok) {
        setLoadout((l) => (l.skinTone === tone ? { ...l, skinTone: savedSkin.current } : l));
        announce(t(errorKey(res.code)), 'error');
        return;
      }
      savedSkin.current = res.data.loadout.skinTone;
      setLoadout((l) => (l.skinTone === tone ? { ...l, skinTone: res.data.loadout.skinTone } : l));
    }, SKIN_SAVE_DELAY_MS);
  };

  const onBuy = async (item: WardrobeItem) => {
    if (!item.product || buying) return;
    // Lab /styleguide: jangan pernah mulai checkout beneran.
    if (fixture) {
      announce(t('wardrobe.checkout.preview'));
      return;
    }
    setBuying(true);
    const res = await api<{ url: string }>('/api/billing/checkout', { body: { productId: item.product.sku, locale } });
    if (!res.ok) {
      setBuying(false);
      announce(t(errorKey(res.code)), 'error');
      return;
    }
    // SKU dicatat (sessionStorage) biar pas balik yang dicek entitlement item INI, bukan pembelian lain yang baru.
    rememberCheckoutSku(item.product.sku);
    // Halaman checkout Polar penuh (bukan iframe). Server yang bikin URL-nya.
    window.location.assign(res.data.url);
  };

  /** Buka kostum film pakai koin (server motong saldo). Berhasil = langsung dipakai kalau belum. */
  const onUnlock = async (item: WardrobeItem) => {
    if (unlocking || item.owned || item.priceCoins === null) return;
    const name = t(itemKey(item.slug));
    setUnlocking(true);
    let balance: number;
    if (fixture) {
      balance = coins - item.priceCoins;
    } else {
      const res = await api<{ balance: number }>('/api/me/items/buy', { body: { itemId: item.id } });
      if (!res.ok) {
        setUnlocking(false);
        if (res.code === 'insufficient_coins') setTopUp({ open: true, missing: Math.max(0, item.priceCoins - coins) });
        announce(t(errorKey(res.code)), 'error');
        return;
      }
      balance = res.data.balance;
    }
    setUnlocking(false);
    setCoins(balance);
    setBought((m) => new Map(m).set(item.id, new Date().toISOString()));
    announce(t('wardrobe.film.unlocked', { name, balance }));
    const unlocked = { ...item, owned: true, wearable: true };
    if (!isWorn(unlocked, loadout)) {
      const slot = slotFor(unlocked);
      void commit(slot, wear(loadout, unlocked), unlocked.id, t('wardrobe.film.unlocked', { name, balance }));
    }
  };

  /** Beli paket koin: checkout Polar (sama dengan item premium), saldo awal dicatat buat dicek pas balik. */
  const onPack = async (pack: CoinPack) => {
    if (packBusy) return;
    if (fixture) {
      announce(t('wardrobe.checkout.preview'));
      return;
    }
    setPackBusy(pack.sku);
    const res = await api<{ url: string }>('/api/billing/checkout', { body: { productId: pack.sku, locale } });
    if (!res.ok) {
      setPackBusy(null);
      announce(t(errorKey(res.code)), 'error');
      return;
    }
    rememberCheckoutSku(pack.sku);
    rememberCheckoutCoins(coins);
    window.location.assign(res.data.url);
  };

  const openTopUp = (missing = 0) => setTopUp({ open: true, missing });

  const selectTab = (next: WardrobeTab, focus = false) => {
    setTab(next);
    setSelectedId(null);
    setNotice(null);
    if (focus) tabRefs.current[next]?.focus();
  };

  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const i = TABS.indexOf(tab);
    const to =
      e.key === 'ArrowRight' ? TABS[(i + 1) % TABS.length] : e.key === 'ArrowLeft' ? TABS[(i - 1 + TABS.length) % TABS.length] : e.key === 'Home' ? TABS[0] : e.key === 'End' ? TABS[TABS.length - 1] : null;
    if (!to) return;
    e.preventDefault();
    selectTab(to, true);
  };

  const counts = (k: WardrobeTab) => {
    const list = k === 'pfp' ? [] : items.filter((i) => tabOf(i) === k);
    return { owned: list.filter((i) => i.owned).length, total: list.length };
  };

  const stageLabel = trying ? t('wardrobe.stagePreviewAlt', { name: t(itemKey(trying.slug)) }) : t('wardrobe.stageAlt');

  const info = (item: WardrobeItem) => (
    <ItemInfo
      key={item.id}
      item={item}
      worn={isWorn(item, loadout)}
      busy={busySlot !== null}
      billingEnabled={billingEnabled}
      buying={buying}
      coins={coins}
      trial={trial}
      unlocking={unlocking}
      onWear={onWear}
      onTakeOff={(i) => onTakeOff(slotFor(i))}
      onBuy={onBuy}
      onUnlock={onUnlock}
      onTopUp={openTopUp}
    />
  );

  const tile = (item: WardrobeItem, shortName?: string) => (
    <ItemTile
      key={item.id}
      item={item}
      loadout={loadout}
      signatureColor={signatureColor}
      worn={isWorn(item, loadout)}
      selected={shown?.id === item.id}
      busy={busySlot === slotFor(item)}
      onPick={onPick}
      shortName={shortName}
    />
  );

  return (
    <div className="flex flex-col gap-6" style={accentStyle(signatureColor)}>
      {checkoutShown && <CheckoutReturn fixture={fixture ? 'done' : undefined} onDismiss={() => setCheckoutShown(false)} />}

      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-display-md">{t('identity.wardrobe')}</h1>
          <p className="mt-2 max-w-md text-sm text-muted">{t('wardrobe.lede')}</p>
        </div>
        {username ? (
          <Link href={`/u/${username}`} className={buttonClass('ghost', 'h-11 -ml-4 self-start sm:ml-0 sm:self-auto')}>
            <ButtonLabel chevron>{t('wardrobe.seeProfile')}</ButtonLabel>
          </Link>
        ) : (
          <Link href="/start" className="inline-flex min-h-11 items-center self-start text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-text sm:self-auto">
            {t('wardrobe.needsVerify')}
          </Link>
        )}
      </header>

      <div className="grid gap-6 md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-10">
        {/* Panggung: nempel di bawah nav pas digulir (HP: ringkas; desktop: kolom kiri). */}
        <div className="sticky top-[4.75rem] z-20 -mx-4 bg-bg/95 px-4 pb-3 pt-1 backdrop-blur-[6px] sm:-mx-6 sm:px-6 md:top-24 md:mx-0 md:self-start md:bg-transparent md:p-0 md:backdrop-blur-none">
          <figure className="relative mx-auto w-[min(100%,12.5rem)] md:w-full">
            {pfpTab ? (
              <div className="relative aspect-[4/5] overflow-hidden rounded-glass border border-line bg-surface">
                <PixelArt src={backdropSrc(preview.backdrop)} width={BACKDROP.width} height={BACKDROP.height} alt="" className="absolute inset-0 size-full opacity-40" />
                <div className="absolute inset-0 grid place-items-center">
                  <AvatarWithDecoration
                    pfpUrl={draft?.url ?? preview.pfp?.url ?? null}
                    look={preview}
                    signatureColor={signatureColor}
                    frame={decorationItem?.frame ?? null}
                    label={t('wardrobe.pfpAlt')}
                    className="w-[78%]"
                  />
                </div>
              </div>
            ) : (
              <AvatarStage loadout={preview} signatureColor={signatureColor} clip={clip} label={stageLabel} />
            )}
            {!pfpTab && (
              <div className="absolute -bottom-2 -left-3 w-[30%] md:-bottom-4 md:-left-5 md:w-[28%]">
                <AvatarWithDecoration
                  pfpUrl={preview.pfp?.url ?? null}
                  look={preview}
                  signatureColor={signatureColor}
                  frame={decorationItem?.frame ?? null}
                  className="w-full"
                />
              </div>
            )}
            {trying && (
              <figcaption className="absolute inset-x-2 top-2 flex items-center justify-between gap-2 rounded-control border border-line-strong bg-bg/85 py-1 pl-3 pr-1 text-xs backdrop-blur-[6px]">
                <span className="truncate">{t('wardrobe.previewing')}</span>
                <button type="button" onClick={() => setSelectedId(null)} className="h-9 shrink-0 rounded-control px-2.5 text-text underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text">
                  {t('wardrobe.backToMine')}
                </button>
              </figcaption>
            )}
          </figure>

          {!pfpTab && (
            <fieldset className="mt-3 hidden md:block">
              <legend className="sr-only">{t('wardrobe.clipLabel')}</legend>
              <div className="flex flex-wrap justify-center gap-1.5">
                {CLIP_CHOICES.map((c) => (
                  <ChipRadio key={c} name={`${baseId}-clip`} value={c} checked={clip === c} onChange={() => setClip(c)}>
                    {t(`wardrobe.clips.${c}`)}
                  </ChipRadio>
                ))}
              </div>
            </fieldset>
          )}

          <div className="mt-5 hidden flex-col gap-2 rounded-card border border-line bg-surface p-4 md:flex">
            <p className="text-sm">{t('wardrobe.showOff')}</p>
            <Link href="/blend/new" className={buttonClass('blend', 'w-full')}>
              <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
            </Link>
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-5">
          <div ref={tablistRef} role="tablist" aria-label={t('identity.wardrobe')} className="relative -mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:-mx-6 sm:px-6 md:mx-0 md:flex-wrap md:px-0">
            {TABS.map((k) => {
              const c = counts(k);
              const active = tab === k;
              return (
                <button
                  key={k}
                  ref={(el) => {
                    tabRefs.current[k] = el;
                  }}
                  id={`${baseId}-tab-${k}`}
                  role="tab"
                  type="button"
                  aria-selected={active}
                  aria-controls={`${baseId}-panel`}
                  tabIndex={active ? 0 : -1}
                  onClick={() => selectTab(k)}
                  onKeyDown={onTabKey}
                  className={cx(
                    'flex h-11 shrink-0 items-center gap-2 rounded-control px-3.5 text-sm whitespace-nowrap transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text',
                    active ? 'bg-text text-bg' : 'text-muted hover:bg-surface hover:text-text',
                  )}
                >
                  {t(`wardrobe.tabs.${k}`)}
                  {c.total > 0 && (
                    <span className={cx('font-mono text-[11px] tabular-nums', active ? 'text-bg/70' : 'text-subtle')}>
                      <span aria-hidden>
                        {c.owned}/{c.total}
                      </span>
                      <span className="sr-only">{t('wardrobe.tabCount', { owned: c.owned, total: c.total })}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div id={`${baseId}-panel`} role="tabpanel" aria-labelledby={`${baseId}-tab-${tab}`} className="flex flex-col gap-5">
            {tab === 'film' ? (
              <>
                <TabIntro tab="film" />
                <FilmPass trial={trial} coins={coins} onTopUp={() => openTopUp(0)} />
                {filmGroups(items).map((g) => {
                  const film = filmInfo(g.film);
                  if (!film) return null;
                  const headingId = `${baseId}-film-${g.film}`;
                  const title = t(`wardrobe.film.titles.${film.key}`);
                  // Judul film udah jadi heading grup: di kotak cukup "Tyler Durden", bukan "Tyler Durden – Fight Club".
                  const short = (item: WardrobeItem) => {
                    const full = t(itemKey(item.slug));
                    const suffix = ` – ${title}`;
                    return full.endsWith(suffix) ? full.slice(0, -suffix.length) : undefined;
                  };
                  return (
                    <section key={g.film} aria-labelledby={headingId} className="flex flex-col gap-2">
                      <h3 id={headingId} className="flex items-baseline gap-2 text-lg font-semibold text-ivory">
                        {title}
                        <span className="font-mono text-xs font-normal tabular-nums text-muted">{film.year}</span>
                      </h3>
                      <ul className="grid grid-cols-3 gap-1 sm:grid-cols-4" aria-labelledby={headingId}>
                        {g.items.map((item) => tile(item, short(item)))}
                      </ul>
                      {shown && shown.film === g.film && info(shown)}
                    </section>
                  );
                })}
                {tabItems.length === 0 && <p className="rounded-card border border-dashed border-line p-5 text-sm text-muted">{t('wardrobe.emptyTab')}</p>}
              </>
            ) : tab === 'pfp' ? (
              <PfpPanel
                loadout={loadout}
                signatureColor={signatureColor}
                draft={draft}
                onDraft={setDraft}
                onSaved={(pfp) => setLoadout((l) => ({ ...l, pfp }))}
                fixture={fixture}
              />
            ) : (
              <>
                <TabIntro tab={tab} />
                {tab === 'hair' && <SkinTones name={`${baseId}-skin`} value={loadout.skinTone} busy={busySlot === 'skin'} onPick={onSkin} />}
                <ul className="grid grid-cols-3 gap-1 sm:grid-cols-4" aria-label={t(`wardrobe.tabs.${tab}`)}>
                  {(tab === 'aura' || tab === 'decoration') && (
                    <NoneTile
                      label={t('wardrobe.none')}
                      worn={wornSlug(loadout, tab) === null}
                      busy={false}
                      onPick={() => {
                        setSelectedId(null);
                        onTakeOff(tab);
                      }}
                    >
                      {tab === 'decoration' ? (
                        <span className="absolute inset-[8%] block">
                          <AvatarWithDecoration pfpUrl={loadout.pfp?.url ?? null} look={loadout} signatureColor={signatureColor} frame={null} still className="size-full" />
                        </span>
                      ) : (
                        <PixelAvatar
                          hair={loadout.hair}
                          outfit={loadout.outfit}
                          pose={loadout.pose}
                          equipped={takeOff(loadout, 'aura').equipped}
                          skinTone={loadout.skinTone}
                          signatureColor={signatureColor}
                          still
                          className="absolute inset-x-0 bottom-0 mx-auto h-[92%] w-auto"
                        />
                      )}
                    </NoneTile>
                  )}
                  {tabItems.map((item) => tile(item))}
                </ul>
                {tabItems.length === 0 && <p className="rounded-card border border-dashed border-line p-5 text-sm text-muted">{t('wardrobe.emptyTab')}</p>}
                {shown && info(shown)}
              </>
            )}
            {/* Live region selalu kepasang (isinya aja yang ganti), biar pengumuman pertama juga kebaca pembaca layar. */}
            <p role="status" aria-live="polite" aria-atomic="true" className={cx('min-h-5 text-sm', notice?.tone === 'error' ? 'text-text' : 'text-muted')}>
              {notice && (
                <>
                  {notice.tone === 'error' && <span aria-hidden className="mr-1.5 inline-block size-2 rounded-[2px] bg-accent-a align-middle" />}
                  {notice.text}
                </>
              )}
            </p>
          </div>

          <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4 md:hidden">
            <p className="text-sm">{t('wardrobe.showOff')}</p>
            <Link href="/blend/new" className={buttonClass('blend', 'w-full')}>
              <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
            </Link>
          </div>
        </div>
      </div>

      <CoinTopUp
        open={topUp.open}
        onClose={() => setTopUp({ open: false, missing: 0 })}
        packs={coinPacks}
        billingEnabled={billingEnabled}
        payBlock={payBlock}
        coins={coins}
        missing={topUp.missing}
        busySku={packBusy}
        onBuy={onPack}
      />
    </div>
  );
}

function TabIntro({ tab }: { tab: Exclude<WardrobeTab, 'pfp'> }) {
  const t = useTranslations('wardrobe.intro');
  return <p className="max-w-xl text-sm text-muted">{t(tab)}</p>;
}

/**
 * Warna kulit = grup radio asli: satu tab stop, panah kiri/kanan ganti pilihan, nama grup dari `<legend>`. Nggak
 * di-disable pas lagi nyimpen (fokus bisa hilang); simpannya ditunda di WardrobeView, jadi pilihan terakhir yang menang.
 */
function SkinTones({ name, value, busy, onPick }: { name: string; value: string; busy: boolean; onPick: (tone: string) => void }) {
  const t = useTranslations('wardrobe');
  const current = value.toUpperCase();
  return (
    <fieldset className="flex flex-col gap-2" aria-busy={busy || undefined}>
      <legend className="mb-2 text-sm font-medium">{t('skinTitle')}</legend>
      <div className="grid w-max grid-cols-4 gap-2 sm:flex sm:flex-wrap">
        {SKIN_TONES.map((tone, i) => {
          const on = current === tone.toUpperCase();
          return (
            <label key={tone} className="group relative grid size-11 cursor-pointer place-items-center">
              <input
                type="radio"
                name={name}
                value={tone}
                checked={on}
                onChange={() => onPick(tone)}
                aria-label={t('skinTone', { n: i + 1 })}
                className="peer absolute inset-0 size-full cursor-pointer appearance-none rounded-full focus-visible:outline-none"
              />
              <span
                aria-hidden
                className={cx(
                  'pointer-events-none grid size-11 place-items-center rounded-full border-2 transition-transform duration-150 peer-focus-visible:ring-2 peer-focus-visible:ring-text peer-focus-visible:ring-offset-2 peer-focus-visible:ring-offset-bg',
                  on ? 'border-text' : 'border-transparent group-hover:scale-105',
                )}
              >
                <span className="size-8 rounded-full ring-1 ring-black/30" style={{ background: tone }} />
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
