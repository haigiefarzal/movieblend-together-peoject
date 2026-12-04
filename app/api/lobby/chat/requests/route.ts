import { NextResponse } from 'next/server';
import { route } from '@/lib/api/route';
import { requestChat } from '@/lib/lobby/server/chat.server';
import { assertLobby } from '@/lib/lobby/server/flag.server';
import { chatRequestBody } from '@/lib/lobby/server/schemas';

/**
 * POST { userId } + header x-turnstile-token -> { id, status: 'pending' | 'accepted' }. Cuma 18+ ke 18+.
 * Error: adults_only, chat_closed (privacy.chat penerima / pernah ditolak), muted, too_many_requests, not_found.
 */
export const POST = route(
  { name: 'lobby.chatRequest', auth: 'user', limit: 'chatRequest', turnstile: 'chat', body: chatRequestBody, maxBytes: 256 },
  async ({ user, body }) => {
    assertLobby();
    return NextResponse.json(await requestChat(user.id, body.userId));
  },
);
