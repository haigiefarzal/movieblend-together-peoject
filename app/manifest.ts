import type { MetadataRoute } from 'next';
import en from '@/messages/en.json';

// Ikon diturunin dari logo asli lewat `pnpm brand:assets` (docs/brand.md).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: en.meta.title,
    short_name: en.meta.title,
    description: en.meta.description,
    start_url: '/',
    display: 'standalone',
    background_color: '#212830',
    theme_color: '#212830',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
