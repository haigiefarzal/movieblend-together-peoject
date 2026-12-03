import { z } from 'zod';
import { routing } from '@/i18n/routing';

export const relationship = z.enum(['bestie', 'partner', 'rival', 'family']);
/** Token undangan: 32 byte base64url = 43 karakter. */
export const inviteToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/);
export const blendId = z.uuid();

export const createInviteBody = z.object({ relationship, locale: z.enum(routing.locales).default('en') }).strict();
export const acceptBody = z.object({ relationship }).strict();
export const shareBody = z.object({ public: z.boolean(), hideRatings: z.boolean(), hideUsernames: z.boolean() }).strict();

/** Param route dinamis. */
export const blendParams = z.object({ id: blendId });
export const tokenParams = z.object({ token: inviteToken });
