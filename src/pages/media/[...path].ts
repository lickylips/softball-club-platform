import type { APIRoute } from 'astro';

export const GET: APIRoute = async ({ params, locals, request }) => {
  const bucket = locals.runtime?.env?.MEDIA;
  const key = params.path?.replace(/^\/+/, '');

  if (!bucket || !key) {
    return new Response('Not Found', { status: 404 });
  }

  // Serve from Cloudflare Edge Cache when available
  const cache = typeof caches !== 'undefined' ? (caches as unknown as { default?: Cache }).default : undefined;
  const cacheKey = new Request(request.url, { method: 'GET' });
  if (cache) {
    const cached = await cache.match(cacheKey);
    if (cached) return cached;
  }

  const obj = await bucket.get(key);
  if (!obj) {
    return new Response('Media Not Found', { status: 404 });
  }

  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('etag', obj.httpEtag);
  if (!headers.get('content-type')) {
    const lower = key.toLowerCase();
    if (lower.endsWith('.png')) headers.set('content-type', 'image/png');
    else if (lower.endsWith('.jpg') || lower.endsWith('.jpeg')) headers.set('content-type', 'image/jpeg');
    else if (lower.endsWith('.webp')) headers.set('content-type', 'image/webp');
    else if (lower.endsWith('.gif')) headers.set('content-type', 'image/gif');
    else if (lower.endsWith('.svg')) headers.set('content-type', 'image/svg+xml');
  }
  headers.set('cache-control', 'public, max-age=31536000, immutable');
  headers.set('x-content-type-options', 'nosniff');
  headers.set('content-security-policy', "default-src 'none'; sandbox");

  const response = new Response(obj.body, { status: 200, headers });
  if (cache) {
    const putPromise = cache.put(cacheKey, response.clone());
    if (locals.runtime?.ctx?.waitUntil) {
      locals.runtime.ctx.waitUntil(putPromise);
    } else {
      await putPromise;
    }
  }
  return response;
};
