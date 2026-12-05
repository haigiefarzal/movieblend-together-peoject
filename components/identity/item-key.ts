/** Key i18n nama item dari slug: 'critic-eye-glasses' -> 'item.criticEyeGlasses' (sama dengan `items.name_key` di seed). */
export function itemKey(slug: string): `item.${string}` {
  return `item.${slug.replace(/-([a-z0-9])/g, (_, c: string) => c.toUpperCase())}`;
}
