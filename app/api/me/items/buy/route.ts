import { NextResponse } from 'next/server';
import { z } from 'zod';
import { HttpError } from '@/lib/api/errors';
import { route } from '@/lib/api/route';
import { track } from '@/lib/ops/track.server';
import { createAdminClient } from '@/lib/supabase/admin';

/** Client cuma kirim id item. Harga, saldo, dan kepemilikan dicek database (`buy_item_with_coins`) dalam satu transaksi. */
const body = z.object({ itemId: z.uuid() }).strict();

const ERRORS: Record<string, [string, number]> = {
  not_for_sale: ['not_for_sale', 404],
  already_owned: ['already_owned', 409],
  insufficient_coins: ['insufficient_coins', 402],
  no_profile: ['not_found', 404],
};

/**
 * POST { itemId } -> beli item (kostum film) pakai koin. Balikin `{ balance, itemId, slug }`.
 * Fungsi database cuma bisa dipanggil service role, jadi semua pembelian lewat sini: login, Origin, rate limit, zod.
 */
export const POST = route({ name: 'me.items.buy', auth: 'user', limit: 'coinBuy', body, maxBytes: 256 }, async ({ user, body: input }) => {
  const { data, error } = await createAdminClient().rpc('buy_item_with_coins', { p_user: user.id, p_item_id: input.itemId });
  if (error) {
    const known = Object.entries(ERRORS).find(([k]) => error.message.includes(k));
    if (known) throw new HttpError(known[1][0], known[1][1]);
    throw error;
  }
  track('item_bought_coins', user.id, { slug: data.slug });
  return NextResponse.json({ balance: data.balance, itemId: data.itemId, slug: data.slug });
});
