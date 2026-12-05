import { z } from 'zod';

/** Client Polar minimal: bikin checkout di server. Harga & produk selalu dari server (tabel products), bukan client. */
export const POLAR_API = { sandbox: 'https://sandbox-api.polar.sh', production: 'https://api.polar.sh' } as const;
export type PolarServer = keyof typeof POLAR_API;

const checkoutResponse = z.object({ id: z.string(), url: z.url() });

export async function createCheckout(
  opts: { token: string; server: PolarServer; fetchImpl?: typeof fetch },
  input: { polarProductId: string; userId: string; sku: string; successUrl: string; email?: string },
): Promise<{ id: string; url: string }> {
  const res = await (opts.fetchImpl ?? fetch)(`${POLAR_API[opts.server]}/v1/checkouts/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      products: [input.polarProductId],
      external_customer_id: input.userId,
      customer_email: input.email,
      success_url: input.successUrl,
      metadata: { userId: input.userId, sku: input.sku },
      // Kode diskon dimatiin: paket koin bisa dibeli berkali-kali dan koinnya langsung jadi item, jadi kode 100% (mis. promo
      // lain) nggak boleh kepakai di sini. Diskon yang disengaja nanti lewat `discount_id` dari server.
      allow_discount_codes: false,
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`polar checkout ${res.status}`);
  return checkoutResponse.parse(await res.json());
}
