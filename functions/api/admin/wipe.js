import { json, getCookie, verifyToken, sameOriginOk } from '../_utils.js';

export async function onRequestPost({ request, env }) {
  if (!sameOriginOk(request)) return json({ error: 'Invalid origin.' }, 403);
  if (!env.DB || !env.SESSION_SECRET) return json({ error: 'Server auth configuration missing.' }, 503);

  const secret = env.SESSION_SECRET;
  const session = await verifyToken(getCookie(request, 'sh_session'), secret);
  if (!session) return json({ error: 'Unauthorized.' }, 401);

  let deleted = 0;
  let cursor = undefined;
  do {
    const page = await env.DB.list({ limit: 1000, cursor });
    const keys = page.keys || [];
    if (keys.length) {
      await Promise.all(keys.map((k) => env.DB.delete(k.name)));
      deleted += keys.length;
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);

  const origin = new URL(request.url).origin;
  await Promise.all([
    caches.default.delete(new Request(origin + '/api/products', { method: 'GET' })),
    caches.default.delete(new Request(origin + '/api/merch', { method: 'GET' })),
    caches.default.delete(new Request(origin + '/api/hall-of-fame', { method: 'GET' })),
    caches.default.delete(new Request(origin + '/api/settings', { method: 'GET' }))
  ]).catch(() => {});

  return json({ ok: true, deleted });
}
