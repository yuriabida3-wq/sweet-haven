import { json, safeEqual, signToken, sameOriginOk, safeJsonParse } from '../_utils.js';

export async function onRequestPost(context) {
    const { request, env } = context;
    if (!sameOriginOk(request)) return json({ error: 'Invalid origin.' }, 403);
    if (!env.DB) return json({ error: 'KV binding DB not set in Cloudflare.' }, 503);
    if (!env.ADMIN_PASSWORD || !env.SESSION_SECRET) {
        return json({ error: 'Set ADMIN_PASSWORD and SESSION_SECRET in Cloudflare environment variables.' }, 503);
    }

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rlKey = 'rl:' + ip;
    const rlRaw = await env.DB.get(rlKey);
    const rl = safeJsonParse(rlRaw, { count: 0 }) || { count: 0 };
    if (rl.count >= 5) {
        return json({ error: 'Too many failed attempts. Try again in 15 minutes.' }, 429);
    }

    let body;
    try { body = await request.json(); } catch (_) { return json({ error: 'Invalid request.' }, 400); }
    const pass = String(body.passphrase || '').trim();
    if (!pass) return json({ error: 'Passphrase required.' }, 400);

    const valid = await safeEqual(pass, env.ADMIN_PASSWORD);
    if (!valid) {
        await env.DB.put(rlKey, JSON.stringify({ count: rl.count + 1 }), { expirationTtl: 900 });
        return json({ error: 'Invalid admin password.' }, 401);
    }

    await env.DB.delete(rlKey);
    const token = await signToken({ role: 'owner', exp: Date.now() + 8 * 60 * 60 * 1000 }, env.SESSION_SECRET);
    const isHttps = new URL(request.url).protocol === 'https:';
    const cookie = 'sh_session=' + encodeURIComponent(token) + '; HttpOnly; SameSite=Strict; Path=/api; Max-Age=28800' + (isHttps ? '; Secure' : '');

    return json({ ok: true }, 200, { 'Set-Cookie': cookie });
}
