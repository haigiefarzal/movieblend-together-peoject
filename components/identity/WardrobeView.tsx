'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { api, errorKey } from '@/app/[locale]/_lib/api';
import { PixelAvatar } from '@/components/character/pixel/PixelAvatar';
import type { Clip } from '@/components/character/pixel/compose';
import { ButtonLabel, buttonClass } from '@/components/ui/Button';
import { ChipButton } from '@/components/ui/Chip';
import { FormStatus } from '@/components/ui/Field';
import { BACKDROP, PixelArt, backdropSrc } from '@/components/ui/PixelArt';
import { accentStyle } from '@/components/ui/accent';
import { cx } from '@/components/ui/cx';
import { Link } from '@/i18n/navigation';
import type { PublicLoadout } from '@/lib/profile/public';
import { AvatarStage } from './AvatarStage';
import { AvatarWithDecoration } from './AvatarWithDecoration';
import { CheckoutReturn } from './CheckoutReturn';
import { ItemInfo } from './ItemInfo';
import { ItemTile, NoneTile } from './ItemTile';
import { itemKey } from './item-key';
import { PfpPanel, type PfpDraft } from './PfpPanel';
import {
  SKIN_TONES,
  TABS,
  isMainSlot,
  isWorn,
  itemsInTab,
  slotFor,
  takeOff,
  wear,
  wornSlug,
  type Slot,
  type WardrobeItem,
  type WardrobeTab,
} from './wardrobe';

const CLIP_CHOICES: Clip[] = ['idle', 'walk', 'wave', 'sit'];

export interface WardrobeProps {
  items: WardrobeItem[];
  loadout: PublicLoadout;
  signatureColor: string | null;
  /** Username terverifikasi (buat link profil publik); null = belum punya profil publik. */
  username: string | null;
  billingEnabled: boolean;
  /** Balik dari checkout (`?checkout_id=`): cek status ke server. */
  checkoutReturn: boolean;
  /** /styleguide/views: tanpa API, perubahan cuma di state lokal. */
  fixture?: boolean;
  initialTab?: WardrobeTab;
}

/**
 * Ruang Ganti (B5). Panggung karakter = "cermin" (nempel di atas pas digulir di HP, nempel di kiri di desktop),
 * 8 tab item, kartu detail. Item yang dimiliki langsung dipasang pas diklik (optimistic, server yang mutusin lewat
 * `equip_item`); item yang kekunci bisa DICOBA di panggung dulu, lengkap dengan syarat & progresnya.
 */
export function WardrobeView({ items, loadout: initial, signatureColor, username, billingEnabled, checkoutReturn, fixture, initialTab = 'hair' }: WardrobeProps) {
  const t = useTranslations();
  const locale = useLocale();
  const baseId = useId();
  const [loadout, setLoadout] = useState(initial);
  const [tab, setTab] = useState<WardrobeTab>(initialTab);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busySlot, setBusySlot] = useState<Slot | 'skin' | null>(null);
  const [buying, setBuying] = useState(false);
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

  // Object URL draf PFP dilepas pas diganti atau halaman ditutup.
  const draftUrl = draft?.url;
  useEffect(() => () => {
    if (draftUrl) URL.revokeObjectURL(draftUrl);
  }, [draftUrl]);

  const tabItems = itemsInTab(items, tab);
  const selected = items.find((i) => i.id === selectedId && i.kind === tab) ?? null;
  // Default kartu detail = item yang lagi dipakai di tab ini.
  const shown = selected ?? tabItems.find((i) => isWorn(i, loadout)) ?? null;
  const trying = selected && !selected.owned ? selected : null;
  const preview = trying ? wear(loadout, trying) : loadout;
  const pfpTab = tab === 'pfp' || tab === 'decoration';
  const decorationItem = items.find((i) => i.kind === 'decoration' && i.slug === preview.decoration) ?? null;

  const announce = (text: string, tone: 'muted' | 'error' = 'muted') => setNotice({ tone, text });

  /** Pasang / lepas lewat API (atau lokal di fixture). Optimistic: balik ke loadout lama kalau server nolak. */
  const commit = async (slot: Slot, next: PublicLoadout, itemId: string | null, okText: string) => {
    const before = loadout;
    setLoadout(next);
    setBusySlot(slot);
    if (fixture) {
      setBusySlot(null);
      announce(okText);
      return;
    }
    const res = await api<{ loadout: PublicLoadout }>('/api/me/loadout', { body: { slot, itemId } });
    setBusySlot(null);
    if (!res.ok) {
      setLoadout(before);
      announce(t(errorKey(res.code)), 'error');
      return;
    }
    // Simpan PFP lokal (server balikin loadout tanpa nyentuh pfp, tapi jaga-jaga).
    setLoadout({ ...res.data.loadout, pfp: res.data.loadout.pfp ?? before.pfp });
    announce(okText);
  };

  const onWear = (item: WardrobeItem) => {
    if (!item.owned || busySlot) return;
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
    if (!item.owned) {
      announce(t('wardrobe.tryingOn', { name: t(itemKey(item.slug)) }));
      return;
    }
    const slot = slotFor(item);
    // Klik lagi item opsional yang lagi dipakai = lepas (aksesori, aura, dekorasi).
    if (isWorn(item, loadout) && !isMainSlot(slot)) onTakeOff(slot);
    else onWear(item);
  };

  const onSkin = async (tone: string) => {
    if (busySlot || tone === loadout.skinTone) return;
    const before = loadout;
    setLoadout({ ...loadout, skinTone: tone });
    if (fixture) return;
    setBusySlot('skin');
    const res = await api<{ loadout: PublicLoadout }>('/api/me/loadout', { body: { skinTone: tone } });
    setBusySlot(null);
    if (!res.ok) {
      setLoadout(before);
      announce(t(errorKey(res.code)), 'error');
      return;
    }
    setLoadout({ ...res.data.loadout, pfp: res.data.loadout.pfp ?? before.pfp });
  };

  const onBuy = async (item: WardrobeItem) => {
    if (!item.product || buying) return;
    setBuying(true);
    const res = await api<{ url: string }>('/api/billing/checkout', { body: { productId: item.product.sku, locale } });
    if (!res.ok) {
      setBuying(false);
      announce(t(errorKey(res.code)), 'error');
      return;
    }
    // Halaman checkout Polar penuh (bukan iframe). Server yang bikin URL-nya.
    window.location.assign(res.data.url);
  };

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
    const list = items.filter((i) => i.kind === k);
    return { owned: list.filter((i) => i.owned).length, total: list.length };
  };

  const stageLabel = trying ? t('wardrobe.stagePreviewAlt', { name: t(itemKey(trying.slug)) }) : t('wardrobe.stageAlt');

  return (
    <div className="flex flex-col gap-6" style={accentStyle(signatureColor)}>
      {checkoutReturn && <CheckoutReturn fixture={fixture ? 'done' : undefined} />}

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
          <Link href="/start" className="text-xs text-muted underline decoration-line-strong underline-offset-4 hover:text-text">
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
            <div role="radiogroup" aria-label={t('wardrobe.clipLabel')} className="mt-3 hidden flex-wrap justify-center gap-1.5 md:flex">
              {CLIP_CHOICES.map((c) => (
                <ChipButton key={c} role="radio" aria-checked={clip === c} aria-pressed={undefined} selected={clip === c} onClick={() => setClip(c)}>
                  {t(`wardrobe.clips.${c}`)}
                </ChipButton>
              ))}
            </div>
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
            {tab === 'pfp' ? (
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
                {tab === 'hair' && <SkinTones value={loadout.skinTone} busy={busySlot === 'skin'} onPick={onSkin} />}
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
                  {tabItems.map((item) => (
                    <ItemTile
                      key={item.id}
                      item={item}
                      loadout={loadout}
                      signatureColor={signatureColor}
                      worn={isWorn(item, loadout)}
                      selected={shown?.id === item.id}
                      busy={busySlot === slotFor(item)}
                      onPick={onPick}
                    />
                  ))}
                </ul>
                {tabItems.length === 0 && <p className="rounded-card border border-dashed border-line p-5 text-sm text-muted">{t('wardrobe.emptyTab')}</p>}
                {shown && (
                  <ItemInfo
                    item={shown}
                    worn={isWorn(shown, loadout)}
                    busy={busySlot !== null}
                    billingEnabled={billingEnabled}
                    buying={buying}
                    onWear={onWear}
                    onTakeOff={(i) => onTakeOff(slotFor(i))}
                    onBuy={onBuy}
                  />
                )}
              </>
            )}
            <div className="min-h-5">{notice && <FormStatus tone={notice.tone}>{notice.text}</FormStatus>}</div>
          </div>

          <div className="flex flex-col gap-2 rounded-card border border-line bg-surface p-4 md:hidden">
            <p className="text-sm">{t('wardrobe.showOff')}</p>
            <Link href="/blend/new" className={buttonClass('blend', 'w-full')}>
              <ButtonLabel chevron>{t('lobby.inviteToBlend')}</ButtonLabel>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

function TabIntro({ tab }: { tab: Exclude<WardrobeTab, 'pfp'> }) {
  const t = useTranslations('wardrobe.intro');
  return <p className="max-w-xl text-sm text-muted">{t(tab)}</p>;
}

function SkinTones({ value, busy, onPick }: { value: string; busy: boolean; onPick: (tone: string) => void }) {
  const t = useTranslations('wardrobe');
  const current = value.toUpperCase();
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-sm font-medium">{t('skinTitle')}</legend>
      <div role="radiogroup" aria-label={t('skinTitle')} className="grid w-max grid-cols-4 gap-2 sm:flex sm:flex-wrap">
        {SKIN_TONES.map((tone, i) => {
          const on = current === tone.toUpperCase();
          return (
            <button
              key={tone}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={t('skinTone', { n: i + 1 })}
              disabled={busy}
              onClick={() => onPick(tone)}
              className={cx(
                'grid size-11 place-items-center rounded-full border-2 transition-transform duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-text focus-visible:ring-offset-2 focus-visible:ring-offset-bg',
                on ? 'border-text' : 'border-transparent hover:scale-105',
              )}
            >
              <span className="size-8 rounded-full ring-1 ring-black/30" style={{ background: tone }} />
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}
