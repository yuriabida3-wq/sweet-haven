import { json, verifyToken, getCookie, sameOriginOk, cleanText } from './_utils.js';

const DEFAULT_SETTINGS = {
  heroPriceBadge: 'Mini Cup — KSh 100 | Maxi Cup — KSh 159'
};

export async function onRequestGet({ request, env, waitUntil }) {
  try {
    const cache = caches.default;
    const cacheKey = new Request(new URL('/api/settings', request.url).toString(), { method: 'GET' });
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    if (!env.DB) return json({ error: 'KV DB not bound' }, 503);
    const saved = await env.DB.get('site:settings', 'json');
    const settings = { ...DEFAULT_SETTINGS, ...(saved && typeof saved === 'object' ? saved : {}) };
    const resp = new Response(JSON.stringify({ settings }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400'
      }
    });
    if (waitUntil) waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  } catch (_) {
    return json({ settings: DEFAULT_SETTINGS });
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
    const s = (body && body.settings && typeof body.settings === 'object') ? body.settings : (body || {});
    const heroPriceBadge = s.heroPriceBadge === '' ? '' : cleanText(s.heroPriceBadge, 140);
    const settings = { heroPriceBadge, updatedAt: new Date().toISOString() };
    await env.DB.put('site:settings', JSON.stringify(settings));

    const cacheKey = new Request(new URL('/api/settings', request.url).toString(), { method: 'GET' });
    if (waitUntil) waitUntil(caches.default.delete(cacheKey));
    else await caches.default.delete(cacheKey);

    return json({ ok: true, settings });
  } catch (_) {
    return json({ error: 'Invalid settings payload' }, 400);
  }
}
