'use client';

import { useEffect } from 'react';
import { TZ_COOKIE } from '@/app/[locale]/_lib/timezone';

/**
 * Simpan zona waktu browser di cookie `mb_tz` (fungsional, 1 tahun) biar server bisa format tanggal di zona pengguna
 * selama Profile belum punya zona waktu. Nggak ngerender apa-apa; halaman statis tetap statis (cuma effect di client).
 */
export function TimeZoneCookie() {
  useEffect(() => {
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (!tz) return;
      const value = encodeURIComponent(tz);
      if (document.cookie.split('; ').includes(`${TZ_COOKIE}=${value}`)) return;
      const secure = window.location.protocol === 'https:' ? '; secure' : '';
      document.cookie = `${TZ_COOKIE}=${value}; path=/; max-age=31536000; samesite=lax${secure}`;
    } catch {
      // cookie diblokir: server tetap pakai Profile / UTC
    }
  }, []);
  return null;
}
