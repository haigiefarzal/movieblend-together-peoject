'use client';

import { useCallback, useRef } from 'react';

/**
 * Pindahin fokus ke isi baru setelah aksi pengguna yang ngeganti bagian layar (tombol yang lagi difokus hilang, jadi
 * fokus jatuh ke <body> dan pembaca layar kehilangan posisi). Review a11y B-1, 4 Des.
 *
 * `const [ref, request] = useFocusTarget()` → panggil `request()` sebelum state diganti, pasang `ref` di elemen yang
 * baru muncul (heading `tabIndex={-1}`, input, dsb). Fokus cuma dipindah kalau diminta, jadi render pertama halaman
 * (mis. langkah yang udah kebuka dari server) nggak pernah nyolong fokus. `selector` = fokus ke anak yang cocok
 * (mis. radio yang dipilih), cadangannya elemen itu sendiri.
 */
export function useFocusTarget<T extends HTMLElement = HTMLElement>(selector?: string) {
  const wanted = useRef(false);
  const ref = useCallback(
    (el: T | null) => {
      if (!el || !wanted.current) return;
      wanted.current = false;
      const target = (selector ? el.querySelector<HTMLElement>(selector) : null) ?? el;
      target.focus();
    },
    [selector],
  );
  const request = useCallback(() => {
    wanted.current = true;
  }, []);
  return [ref, request] as const;
}
