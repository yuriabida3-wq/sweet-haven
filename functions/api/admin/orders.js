import { json, getCookie, verifyToken, sameOriginOk, cleanText, safeJsonParse } from '../_utils.js';

async function requireAdmin(request, env) {
    if (!env.DB || !env.SESSION_SECRET) return null;
    const token = getCookie(request, 'sh_session');
    return verifyToken(token, env.SESSION_SECRET);
}

export async function onRequestGet(context) {
    const { request, env } = context;
    const session = await requireAdmin(request, env);
    if (!session) return json({ error: 'Unauthorized.' }, 401);

    const list = await env.DB.list({ prefix: 'rec:', limit: 250 });
    const rawIds = await Promise.all(list.keys.map(k => env.DB.get(k.name)));
    const seen = new Set(), uniqIds = [], dupKeys = [];
    rawIds.forEach((id, i) => {
        if (!id) return;
        if (seen.has(id)) dupKeys.push(list.keys[i].name);
        else { seen.add(id); uniqIds.push(id); }
    });
    if (dupKeys.length) await Promise.all(dupKeys.map(k => env.DB.delete(k).catch(() => {})));
    const records = (await Promise.all(uniqIds.map(id => env.DB.get('id:' + id))))
        .filter(Boolean).map(raw => safeJsonParse(raw)).filter(Boolean);

    const verifiedRecords = records.filter(r => Boolean(r.paymentVerified) || ['Paid', 'Deposit Paid', 'Confirmed', 'Completed'].includes(r.status));
    return json({
        ok: true,
        orders: verifiedRecords.filter(r => r.kind !== 'booking'),
        bookings: verifiedRecords.filter(r => r.kind === 'booking')
    });
}

export async function onRequestPatch(context) {
    const { request, env } = context;
    if (!sameOriginOk(request)) return json({ error: 'Invalid origin.' }, 403);
    const session = await requireAdmin(request, env);
    if (!session) return json({ error: 'Unauthorized.' }, 401);

    let body;
    try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON.' }, 400); }
    const id = cleanText(body.id, 24).replace(/[^A-Za-z0-9-]/g, '');
    const status = cleanText(body.status, 30);
    const allowed = ['Pending', 'Paid', 'Confirmed', 'Completed', 'Pending Deposit', 'Deposit Paid'];
    if (!id || !allowed.includes(status)) return json({ error: 'Invalid ID or status.' }, 400);

    const raw = await env.DB.get('id:' + id);
    if (!raw) return json({ error: 'Record not found.' }, 404);
    const record = safeJsonParse(raw); if (!record) return json({ error: 'Corrupted record.' }, 404);
    if (['Paid', 'Deposit Paid'].includes(status)) {
        record.paymentVerified = true;
        if (!record.paidAt) record.paidAt = new Date().toISOString();
    }
    record.status = status;
    record.updatedAt = new Date().toISOString();
    await env.DB.put('id:' + id, JSON.stringify(record));

    return json({ ok: true, record });
}

export async function onRequestDelete(context) {
    const { request, env } = context;
    if (!sameOriginOk(request)) return json({ error: 'Invalid origin.' }, 403);
    const session = await requireAdmin(request, env);
    if (!session) return json({ error: 'Unauthorized.' }, 401);

    const id = cleanText(new URL(request.url).searchParams.get('id'), 24).replace(/[^A-Za-z0-9-]/g, '');
    if (!id) return json({ error: 'Missing ID.' }, 400);

    await env.DB.delete('id:' + id);
    const list = await env.DB.list({ prefix: 'rec:', limit: 500 });
    await Promise.all(list.keys.filter(k => k.name.endsWith(':' + id)).map(k => env.DB.delete(k.name)));
    return json({ ok: true });
}
