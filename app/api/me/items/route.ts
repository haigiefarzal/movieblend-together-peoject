import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { wardrobeFor } from '@/lib/items/wardrobe.server';

/**
 * GET -> isi Ruang Ganti: katalog + mana yang udah dimiliki + progres item selera ("tinggal 12 lagi") + loadout sekarang.
 * Logikanya di `wardrobeFor` (dipakai juga halaman /wardrobe), termasuk nyusulin item selera yang belum masuk inventori.
 */
export const GET = route({ name: 'me.items', auth: 'user', limit: 'userRead' }, async ({ user }) => {
  return NextResponse.json(await wardrobeFor(user.id));
});
