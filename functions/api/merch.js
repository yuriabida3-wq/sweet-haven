import { json, verifyToken, getCookie, sameOriginOk } from './_utils.js';

export async function onRequestGet({ env }) {
  try {
    if (!env.DB) return json({ merch: [] });
    const list = await env.DB.get('merch:list', 'json');
    return json({ merch: Array.isArray(list) ? list : [] });
  } catch (_) {
    return json({ merch: [] });
  }
}

export async function onRequestPut({ request, env }) {
  if (!sameOriginOk(request)) return json({ error: 'Forbidden origin' }, 403);
  if (!env.DB) return json({ error: 'KV DB not bound' }, 503);

  const secret = env.SESSION_SECRET || env.ADMIN_PASSWORD;
  const token = getCookie(request, 'sh_session');
  const session = await verifyToken(token, secret);
  if (!session) return json({ error: 'Unauthorized' }, 401);

  try {
    const body = await request.json();
    if (!body || !Array.isArray(body.merch)) {
      return json({ error: 'Invalid merch payload' }, 400);
    }
    if (body.merch.length > 50) {
      return json({ error: 'Too many merch items (max 50)' }, 400);
    }
    const serialized = JSON.stringify(body.merch);
    if (new Blob([serialized]).size > 24 * 1024 * 1024) {
      return json({ error: 'Payload exceeds 24 MB limit' }, 413);
    }
    await env.DB.put('merch:list', serialized);
    return json({ ok: true, count: body.merch.length });
  } catch (_) {
    return json({ error: 'Invalid JSON body' }, 400);
  }
}
