import { z } from 'zod';

/** Tahun lahir (cuma tahun, data minimal). Batas atas = tahun ini (UTC); sisanya dicek lagi di database. */
export const ageBody = z
  .object({
    birthYear: z
      .number()
      .int()
      .min(1900)
      .refine((y) => y <= new Date().getUTCFullYear()),
  })
  .strict();
