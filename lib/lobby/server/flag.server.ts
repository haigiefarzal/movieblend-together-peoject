import 'server-only';
import { HttpError } from '@/lib/api/errors';

/** Lobi mati kecuali LOBBY_ENABLED=true (nyala pas B7 siap, docs/launch.md › Lobi beta). */
export const lobbyEnabled = () => process.env.LOBBY_ENABLED === 'true';

/** Dipanggil di awal tiap route /api/lobby/* (tes struktural ngecek). */
export function assertLobby() {
  if (!lobbyEnabled()) throw new HttpError('lobby_disabled', 404);
}

/** Langkah lanjutan yang selalu dibawa respons Lobi: jalan balik ke fitur utama (CLAUDE.md). */
export const NEXT_INVITE = { inviteToBlend: { method: 'POST', href: '/api/blends' } } as const;
