import { z } from 'zod';

export const claimBody = z.object({ username: z.string().trim().min(1).max(30) }).strict();
