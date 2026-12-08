import { json, verifyToken, getCookie, sameOriginOk, cleanText, sanitizeCatalogImage } from './_utils.js';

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

  const secret = env.SESSION_SECRET;
  const session = await verifyToken(getCookie(request, 'sh_session'), secret);
  if (!session) return json({ error: 'Unauthorized' }, 401);

  try {
    const body = await request.json();
    if (!body || !Array.isArray(body.products)) return json({ error: 'Invalid products payload' }, 400);
    if (body.products.length > 50) return json({ error: 'Too many products (max 50)' }, 400);
    const cleanList = body.products.map((it, i) => ({
      id: cleanText(it && it.id ? it.id : ('item-' + Date.now() + '-' + i), 32).replace(/[^A-Za-z0-9_-]/g, ''),
      name: cleanText(it && it.name, 80) || 'Sweet Treat',
      price: Math.max(0, Math.round(Number(it && it.price) || 0)),
      desc: cleanText(it && it.desc, 420),
      offer: cleanText(it && it.offer, 40),
      image: sanitizeCatalogImage(it && it.image),
      flavors: Array.isArray(it && it.flavors) ? it.flavors.slice(0, 16).map(f => cleanText(f, 40)).filter(Boolean) : [],
      presets: Array.isArray(it && it.presets) ? it.presets.slice(0, 12).map(pr => ({
        qty: Math.max(1, parseInt(pr && pr.qty, 10) || 1),
        price: Math.max(0, Math.round(Number(pr && pr.price) || 0)),
        label: cleanText(pr && pr.label, 50)
      })).filter(pr => pr.price > 0) : [],
      stock: (it && it.stock !== undefined && it.stock !== null && it.stock !== '') ? Math.max(0, parseInt(it.stock, 10) || 0) : '',
      lowStockThreshold: (it && it.lowStockThreshold !== undefined && it.lowStockThreshold !== null && it.lowStockThreshold !== '') ? Math.max(0, parseInt(it.lowStockThreshold, 10) || 0) : ''
    }));
    const serialized = JSON.stringify(cleanList);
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
