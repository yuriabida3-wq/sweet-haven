import { json, cleanText, sameOriginOk, secureRefId } from './_utils.js';

export async function onRequestPost({ request, env }) {
  if (!sameOriginOk(request)) return json({ error: 'Invalid request origin.' }, 403);
  if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rlKey = 'rl:inq:' + ip;
  const rlCount = Number(await env.DB.get(rlKey)) || 0;
  if (rlCount >= 10) return json({ error: 'Too many messages sent recently. Please wait a few minutes.' }, 429);
  await env.DB.put(rlKey, String(rlCount + 1), { expirationTtl: 300 });

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON.' }, 400); }

  const name = cleanText(body.name, 80);
  const phone = cleanText(body.phone, 30);
  const location = cleanText(body.location, 120);
  const topic = cleanText(body.topic, 60) || 'General Inquiry';
  const message = cleanText(body.message, 1200);

  if (!name) return json({ error: 'Please enter your name.' }, 400);
  if (phone.replace(/\D/g, '').length < 9) return json({ error: 'Please enter a valid Kenyan phone number.' }, 400);
  if (!message || message.length < 3) return json({ error: 'Please write your message or question.' }, 400);

  const id = secureRefId('INQ-', 6);
  const nowIso = new Date().toISOString();
  const record = {
    id,
    name,
    phone,
    location,
    topic,
    message,
    status: 'New',
    date: new Date().toLocaleString('en-KE'),
    createdAt: nowIso,
    updatedAt: nowIso
  };

  const revTs = String(9999999999999 - Date.now()).padStart(13, '0');
  await env.DB.put('inqid:' + id, JSON.stringify(record));
  await env.DB.put('inq:' + revTs + ':' + id, id);

  return json({ ok: true, id: record.id, status: record.status }, 201);
}
