import { json, getCookie, verifyToken, sameOriginOk, cleanText, safeJsonParse } from '../_utils.js';

async function requireAdmin(request, env) {
  if (!env.DB) return null;
  const secret = env.SESSION_SECRET;
  if (!secret) return null;
  return verifyToken(getCookie(request, 'sh_session'), secret);
}

export async function onRequestGet({ request, env }) {
  const session = await requireAdmin(request, env);
  if (!session) return json({ error: 'Unauthorized.' }, 401);

  const list = await env.DB.list({ prefix: 'inq:', limit: 250 });
  const ids = await Promise.all(list.keys.map((k) => env.DB.get(k.name)));
  const inquiries = (await Promise.all(ids.filter(Boolean).map((id) => env.DB.get('inqid:' + id))))
    .filter(Boolean)
    .map((raw) => safeJsonParse(raw)).filter(Boolean);

  return json({ ok: true, inquiries });
}

export async function onRequestPatch({ request, env }) {
  if (!sameOriginOk(request)) return json({ error: 'Invalid origin.' }, 403);
  const session = await requireAdmin(request, env);
  if (!session) return json({ error: 'Unauthorized.' }, 401);

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON.' }, 400); }
  const id = cleanText(body.id, 24).replace(/[^A-Za-z0-9-]/g, '');
  const status = cleanText(body.status, 24);
  if (!id || !['New', 'Replied', 'Resolved'].includes(status)) {
    return json({ error: 'Invalid inquiry ID or status.' }, 400);
  }

  const raw = await env.DB.get('inqid:' + id);
  if (!raw) return json({ error: 'Inquiry not found.' }, 404);
  const record = safeJsonParse(raw); if (!record) return json({ error: 'Corrupted record.' }, 404);
  record.status = status;
  record.updatedAt = new Date().toISOString();
  await env.DB.put('inqid:' + id, JSON.stringify(record));
  return json({ ok: true, record });
}

export async function onRequestDelete({ request, env }) {
  if (!sameOriginOk(request)) return json({ error: 'Invalid origin.' }, 403);
  const session = await requireAdmin(request, env);
  if (!session) return json({ error: 'Unauthorized.' }, 401);

  const id = cleanText(new URL(request.url).searchParams.get('id'), 24).replace(/[^A-Za-z0-9-]/g, '');
  if (!id) return json({ error: 'Missing ID.' }, 400);

  await env.DB.delete('inqid:' + id);
  const list = await env.DB.list({ prefix: 'inq:', limit: 500 });
  await Promise.all(list.keys.filter((k) => k.name.endsWith(':' + id)).map((k) => env.DB.delete(k.name)));
  return json({ ok: true });
}
