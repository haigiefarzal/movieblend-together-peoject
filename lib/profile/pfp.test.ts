import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { PFP_MAX_BYTES, PfpError, processPfp, sniffImage } from './pfp';

describe('foto profil', () => {
  it('JPEG dengan EXIF -> WebP 512x512 tanpa metadata', async () => {
    const jpeg = await sharp({ create: { width: 900, height: 600, channels: 3, background: '#ED7524' } })
      .jpeg()
      .withExif({ IFD0: { Copyright: 'rahasia-lokasi' } })
      .toBuffer();
    expect((await sharp(jpeg).metadata()).exif).toBeDefined();
    const { data, sha256 } = await processPfp(new Uint8Array(jpeg));
    const meta = await sharp(data).metadata();
    expect(meta).toMatchObject({ format: 'webp', width: 512, height: 512 });
    expect(meta.exif).toBeUndefined();
    expect(sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it('bukan gambar (walau ngaku gambar) ditolak; kegedean ditolak', async () => {
    await expect(processPfp(new TextEncoder().encode('<svg onload=alert(1)>'))).rejects.toMatchObject({ code: 'not_image' });
    const fakePng = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4, 5]);
    await expect(processPfp(fakePng)).rejects.toBeInstanceOf(PfpError);
    await expect(processPfp(new Uint8Array(PFP_MAX_BYTES + 1))).rejects.toMatchObject({ code: 'too_large' });
  });

  it('kenalin jpeg, png, webp dari magic bytes', async () => {
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: '#000' } }).png().toBuffer();
    const webp = await sharp(png).webp().toBuffer();
    expect(sniffImage(new Uint8Array(png))).toBe('png');
    expect(sniffImage(new Uint8Array(webp))).toBe('webp');
    expect(sniffImage(new TextEncoder().encode('GIF89a'))).toBeNull();
  });
});
