import { defineRouting } from 'next-intl/routing';

/** Locale UI. Default en (produk global); id terjemahan. Tambah bahasa = tambah messages/<locale>.json. */
export const routing = defineRouting({
  locales: ['en', 'id'],
  defaultLocale: 'en',
  localePrefix: 'always',
});

export type Locale = (typeof routing.locales)[number];
