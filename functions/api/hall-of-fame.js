import { json, verifyToken, getCookie, sameOriginOk, cleanText } from './_utils.js';

function sanitizeHofImage(url) {
  const val = String(url || '').trim();
  if (/^(https?:\/\/|data:image\/(png|jpeg|jpg|gif|webp);base64,|logo3\.(png|webp)$)/i.test(val)) return val;
  return '';
}

export async function onRequestGet({ request, env, waitUntil }) {
  try {
    const cache = caches.default;
    const cacheKey = new Request(new URL('/api/hall-of-fame', request.url).toString(), { method: 'GET' });
    const cached = await cache.match(cacheKey);
    if (cached) return cached;

    if (!env.DB) return json({ entries: [] });
    const entries = await env.DB.get('hof:list', 'json');
    const resp = new Response(JSON.stringify({ entries: Array.isArray(entries) ? entries : [] }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': 'public, max-age=60, s-maxage=3600, stale-while-revalidate=86400'
      }
    });
    if (waitUntil) waitUntil(cache.put(cacheKey, resp.clone()));
    return resp;
  } catch (_) {
    return json({ entries: [] });
  }
}

export async function onRequestPut({ request, env, waitUntil }) {
  if (!sameOriginOk(request)) return json({ error: 'Forbidden origin' }, 403);
  if (!env.DB) return json({ error: 'KV DB not bound' }, 503);

  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD;
  const session = await verifyToken(getCookie(request, 'sh_session'), secret);
  if (!session) return json({ error: 'Unauthorized' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON' }, 400); }
  if (!body || !Array.isArray(body.entries)) return json({ error: 'Invalid entries' }, 400);
  if (body.entries.length > 30) return json({ error: 'Max 30 Hall of Fame entries allowed' }, 400);

  const clean = body.entries.map((item, i) => ({
    id: cleanText(item.id || ('hof-' + Date.now() + '-' + i), 32).replace(/[^A-Za-z0-9_-]/g, ''),
    name: cleanText(item.name, 60),
    badge: cleanText(item.badge || 'Sweet Haven VIP', 40),
    description: cleanText(item.description, 260),
    image: sanitizeHofImage(item.image)
  })).filter(e => e.name && e.description);

  const serialized = JSON.stringify(clean);
  if (new Blob([serialized]).size > 24 * 1024 * 1024) return json({ error: 'Payload exceeds 24 MB limit' }, 413);

  await env.DB.put('hof:list', serialized);
  const cacheKey = new Request(new URL('/api/hall-of-fame', request.url).toString(), { method: 'GET' });
  if (waitUntil) waitUntil(caches.default.delete(cacheKey));
  else await caches.default.delete(cacheKey);
  return json({ ok: true, count: clean.length });
}
