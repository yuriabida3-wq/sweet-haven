import { json, verifyToken, getCookie, sameOriginOk } from './_utils.js';

export async function onRequestGet({ request, env, waitUntil }) {
  try {
    const cache = caches.default;
    const cacheKey = new Request(new URL('/api/products', request.url).toString(), { method: 'GET' });
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    if (!env.DB) return json({ error: 'KV DB not bound' }, 503);
    const list = await env.DB.get('products:list', 'json');
    const resp = new Response(JSON.stringify({ products: Array.isArray(list) ? list : [] }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400'
      }
    });
    if (waitUntil) waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  } catch (_) {
    return json({ error: 'Failed to load products' }, 500);
  }
}

export async function onRequestPut({ request, env, waitUntil }) {
  if (!sameOriginOk(request)) return json({ error: 'Forbidden origin' }, 403);
  if (!env.DB) return json({ error: 'KV DB not bound' }, 503);

  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD;
  const session = await verifyToken(getCookie(request, 'sh_session'), secret);
  if (!session) return json({ error: 'Unauthorized' }, 401);

  try {
    const body = await request.json();
    if (!body || !Array.isArray(body.products)) return json({ error: 'Invalid products payload' }, 400);
    if (body.products.length > 50) return json({ error: 'Too many products (max 50)' }, 400);
    const serialized = JSON.stringify(body.products);
    if (new Blob([serialized]).size > 24 * 1024 * 1024) return json({ error: 'Payload exceeds 24 MB limit' }, 413);

    await env.DB.put('products:list', serialized);
    const cacheKey = new Request(new URL('/api/products', request.url).toString(), { method: 'GET' });
    if (waitUntil) waitUntil(caches.default.delete(cacheKey));
    else await caches.default.delete(cacheKey);
    return json({ ok: true, count: body.products.length });
  } catch (_) {
    return json({ error: 'Invalid JSON body' }, 400);
  }
}
