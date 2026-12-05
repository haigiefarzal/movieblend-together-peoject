import { createHash } from 'node:crypto';
import sharp from 'sharp';
import { HttpError } from '@/lib/api/errors';

/**
 * Olah foto profil (A5): cek beneran gambar (magic bytes, bukan cuma Content-Type), putar sesuai EXIF,
 * crop persegi 512 px, simpan WebP. sharp nggak nyalin metadata (EXIF/GPS) kecuali diminta, jadi kebuang.
 */
/** 4 MiB: body request fungsi Vercel maks 4,5 MB (lewat itu 413 bukan JSON dari Vercel). Client ngecilin foto dulu. */
export const PFP_MAX_BYTES = 4 * 1024 * 1024;
export const PFP_SIZE = 512;

export class PfpError extends HttpError {
  declare readonly code: 'too_large' | 'not_image' | 'too_many_pixels';
  constructor(code: 'too_large' | 'not_image' | 'too_many_pixels') {
    super(code, code === 'too_large' ? 413 : 400);
    this.name = 'PfpError';
  }
}

export function sniffImage(bytes: Uint8Array): 'jpeg' | 'png' | 'webp' | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpeg';
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return 'png';
  if (Buffer.from(bytes.subarray(0, 4)).toString() === 'RIFF' && Buffer.from(bytes.subarray(8, 12)).toString() === 'WEBP') return 'webp';
  return null;
}

export async function processPfp(input: Uint8Array): Promise<{ data: Buffer; sha256: string }> {
  if (input.byteLength > PFP_MAX_BYTES) throw new PfpError('too_large');
  if (!sniffImage(input)) throw new PfpError('not_image');
  let data: Buffer;
  try {
    data = await sharp(input, { limitInputPixels: 16_000_000, failOn: 'error' })
      .rotate()
      .resize(PFP_SIZE, PFP_SIZE, { fit: 'cover', position: 'attention' })
      .webp({ quality: 85 })
      .toBuffer();
  } catch (error) {
    if (error instanceof Error && /pixel limit/i.test(error.message)) throw new PfpError('too_many_pixels');
    throw new PfpError('not_image');
  }
  return { data, sha256: createHash('sha256').update(data).digest('hex') };
}
