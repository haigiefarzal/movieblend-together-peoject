import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { track } from '@/lib/ops/track.server';
import { exportData } from '@/lib/profile/me.server';

/** GET -> unduh semua data milik sendiri (JSON). */
export const GET = route({ name: 'me.export', auth: 'user', limit: 'accountExport', sameSiteOnly: true }, async ({ user }) => {
  const data = await exportData(user.id);
  track('data_exported', user.id);
  return new NextResponse(JSON.stringify(data, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="movieblend-data-${data.exportedAt.slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
