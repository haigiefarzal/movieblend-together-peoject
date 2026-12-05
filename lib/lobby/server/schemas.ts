import { z } from 'zod';
import { createInviteBody } from '@/lib/blend/schemas';

/** Param & body route Lobi (A7). Semua `.strict()`: key asing = 400. */
export const userParams = z.object({ userId: z.uuid() });
export const idParams = z.object({ id: z.uuid() });

export const joinBody = z.object({ roomId: z.string().regex(/^[a-z0-9-]{1,32}$/) }).strict();
export const EMOTES = ['wave', 'high-five', 'popcorn', 'sit'] as const;
export const emoteBody = z.object({ emote: z.enum(EMOTES) }).strict();
/** Ajak Blend dari Lobi: sama dengan POST /api/blends. */
export const lobbyInviteBody = createInviteBody;
export const chatRequestBody = z.object({ userId: z.uuid() }).strict();
export const respondBody = z.object({ accept: z.boolean() }).strict();
/** Batas pesan chat = constraint `chat_messages.body` (char_length 1..500). Dicek lagi setelah filter (NFKC bisa manjangin). */
export const MESSAGE_MAX = 500;
export const messageBody = z.object({ body: z.string().trim().min(1).max(MESSAGE_MAX) }).strict();

export const REPORT_CONTEXTS = ['lobby', 'chat', 'profile'] as const;
export const REPORT_REASONS = ['spam', 'harassment', 'hate', 'sexual', 'minor_safety', 'impersonation', 'other'] as const;
export const reportBody = z
  .object({
    userId: z.uuid(),
    context: z.enum(REPORT_CONTEXTS),
    reason: z.enum(REPORT_REASONS),
    messageId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
    note: z.string().trim().max(500).optional(),
  })
  .strict();

/** ?before=<id pesan> buat halaman pesan lama. */
export const beforeQuery = z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional();
