import type { APIRoute } from 'astro';
import { clubConfig } from '../lib/clubConfig';

export const GET: APIRoute = async () => {
  const logoPath = clubConfig.club.logoPath || '/brand/logo.png';
  const isSvg = logoPath.toLowerCase().endsWith('.svg');

  const icons = isSvg
    ? [
        {
          src: logoPath,
          sizes: 'any',
          type: 'image/svg+xml',
          purpose: 'any maskable',
        },
      ]
    : [
        {
          src: '/brand/icon-192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: '/brand/icon-512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: logoPath,
          sizes: 'any',
          type: 'image/png',
        },
      ];

  const manifest = {
    name: clubConfig.club.name,
    short_name: clubConfig.club.shortName || clubConfig.club.name,
    description: clubConfig.club.tagline || '',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: clubConfig.theme.dark || '#063B22',
    theme_color: clubConfig.theme.primary || '#0A5C36',
    icons,
  };

  return new Response(JSON.stringify(manifest, null, 2), {
    headers: {
      'Content-Type': 'application/manifest+json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
