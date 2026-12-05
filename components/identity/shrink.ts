/**
 * Kecilin foto di browser sebelum upload PFP (review launch 5 Des): foto HP sering 5–12 MB, lewat batas body fungsi
 * Vercel (4,5 MB) dan `PFP_MAX_BYTES` (4 MiB). Hasilnya JPEG, sisi terpanjang `maxSide`, orientasi EXIF dipakai
 * (`createImageBitmap` default `from-image`), metadata ikut kebuang. Latar transparan diisi arang (#212830), sama dengan
 * latar tempat PFP ditampilkan. Cuma jalan di browser.
 */
import { fitWithin } from './wardrobe';

export async function shrinkPhoto(file: Blob, maxSide: number, quality = 0.9): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = fitWithin(bitmap.width, bitmap.height, maxSide);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('canvas_unavailable');
    ctx.fillStyle = '#212830';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, width, height);
    return await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encode_failed'))), 'image/jpeg', quality),
    );
  } finally {
    bitmap.close();
  }
}
