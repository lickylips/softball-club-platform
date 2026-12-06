import type { APIRoute } from 'astro';

export const POST: APIRoute = async ({ locals, request }) => {
  const bucket = locals.runtime?.env?.MEDIA;
  if (!bucket) {
    return new Response(JSON.stringify({ error: 'R2 MEDIA bucket is not configured' }), {
      status: 501,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const formData = await request.formData();
  const file = formData.get('file');
  const folder = String(formData.get('folder') || 'uploads').replace(/[^a-z0-9_-]/gi, '');

  if (!(file instanceof File) || file.size === 0) {
    return new Response(JSON.stringify({ error: 'file is required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  if (file.size > 15 * 1024 * 1024) {
    return new Response(JSON.stringify({ error: 'File exceeds 15 MB limit' }), {
      status: 413,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const ALLOWED_IMAGE_TYPES = new Set([
    'image/png',
    'image/jpeg',
    'image/jpg',
    'image/webp',
    'image/gif',
    'image/avif',
  ]);
  const ALLOWED_EXT = /\.(png|jpe?g|webp|gif|avif)$/i;

  if (!ALLOWED_IMAGE_TYPES.has((file.type || '').toLowerCase()) || !ALLOWED_EXT.test(file.name)) {
    return new Response(
      JSON.stringify({ error: 'Only PNG, JPG, WebP, GIF, or AVIF image files are allowed.' }),
      {
        status: 400,
        headers: { 'Content-Type': 'application/json' },
      }
    );
  }

  const safeName = file.name.replace(/[^A-Za-z0-9._-]/g, '_');
  const key = `${folder}/${Date.now()}-${safeName}`;
  await bucket.put(key, await file.arrayBuffer(), {
    httpMetadata: {
      contentType: file.type || 'application/octet-stream',
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  return new Response(JSON.stringify({ ok: true, key, url: `/media/${key}` }), {
    status: 201,
    headers: { 'Content-Type': 'application/json' },
  });
};
