import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { track } from '@/lib/ops/track.server';
import { exportData } from '@/lib/profile/me.server';

/** GET -> unduh semua data milik sendiri (JSON). */
export const GET = route({ name: 'me.export', auth: 'user', limit: 'accountExport', sameSiteOnly: true }, async ({ user }) => {
  const data = await exportData(user.id);
  track('data_exported', user.id);
  // Tanpa indentasi: 20.000 tontonan pakai indent 2 lewat batas respons fungsi Vercel (4,5 MB) -> 500.
  return new NextResponse(JSON.stringify(data), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="movieblend-data-${data.exportedAt.slice(0, 10)}.json"`,
      'Cache-Control': 'private, no-store',
    },
  });
});
