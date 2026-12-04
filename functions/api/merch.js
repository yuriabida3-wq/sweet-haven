import { json, verifyToken, getCookie, sameOriginOk } from './_utils.js';

export async function onRequestGet({ request, env, waitUntil }) {
  try {
    const cache = caches.default;
    const cacheKey = new Request(new URL('/api/merch', request.url).toString(), { method: 'GET' });
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    if (!env.DB) return json({ merch: [] });
    const list = await env.DB.get('merch:list', 'json');
    const resp = new Response(JSON.stringify({ merch: Array.isArray(list) ? list : [] }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400'
      }
    });
    if (waitUntil) waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  } catch (_) {
    return json({ merch: [] });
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
    if (!body || !Array.isArray(body.merch)) return json({ error: 'Invalid merch payload' }, 400);
    if (body.merch.length > 50) return json({ error: 'Too many merch items (max 50)' }, 400);
    const serialized = JSON.stringify(body.merch);
    if (new Blob([serialized]).size > 24 * 1024 * 1024) return json({ error: 'Payload exceeds 24 MB limit' }, 413);

    await env.DB.put('merch:list', serialized);
    const cacheKey = new Request(new URL('/api/merch', request.url).toString(), { method: 'GET' });
    if (waitUntil) waitUntil(caches.default.delete(cacheKey));
    else await caches.default.delete(cacheKey);
    return json({ ok: true, count: body.merch.length });
  } catch (_) {
    return json({ error: 'Invalid JSON body' }, 400);
  }
}
