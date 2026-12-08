import { json, cleanText, maskPhone, safeJsonParse, checkRateLimit } from './_utils.js';

export async function onRequestGet(context) {
    const { request, env } = context;
    if (!env.DB) return json({ error: 'Database binding (DB) not configured.', errorCode: 'SERVER_ERROR' }, 503);
    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    if (await checkRateLimit(env, 'trk', ip, 40, 60)) return json({ error: 'Too many tracking requests. Please wait a minute.', errorCode: 'RATE_LIMIT' }, 429);

    const url = new URL(request.url);
    const id = cleanText(url.searchParams.get('id'), 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!id) return json({ error: 'Please enter an Order or Booking ID (e.g. SH-1234 or SHB-1234).', errorCode: 'INVALID_ID' }, 400);

    let raw = await env.DB.get('id:' + id);
    if (!raw && /^[A-Z0-9]{6,20}$/.test(id)) {
        const mappedId = await env.DB.get('mrec:' + id);
        if (mappedId) raw = await env.DB.get('id:' + mappedId);
    }
    if (!raw) return json({ error: 'No verified order or booking found with ID ' + id + '.', errorCode: 'ORDER_NOT_FOUND' }, 404);

    const r = safeJsonParse(raw); if (!r) return json({ error: 'Record unreadable.', errorCode: 'ORDER_NOT_FOUND' }, 404);
    const isVerified = Boolean(r.paymentVerified) || ['Paid', 'Deposit Paid', 'Confirmed', 'Completed'].includes(r.status);
    if (!isVerified) {
        return json({
            error: 'Payment for ' + r.id + ' has not been verified via M-Pesa yet. Complete M-Pesa checkout to activate tracking and receipts.',
            errorCode: 'PAYMENT_UNVERIFIED',
            id: r.id,
            status: r.status
        }, 402);
    }

    return json({
        ok: true,
        record: {
            id: r.id,
            kind: r.kind || (r.id.startsWith('SHB-') ? 'booking' : 'order'),
            maskedPhone: maskPhone(r.phone),
            item: r.item || r.pkg || '',
            flavor: r.flavor || r.flavors || '',
            qty: r.qty || r.guests || 1,
            type: r.type || r.zone || '',
            destination: r.destination || r.venue || '',
            eventDate: r.eventDate || '',
            eventType: r.eventType || '',
            total: r.total || 0,
            deposit: r.deposit || 0,
            balance: r.balance || 0,
            mpesaReceipt: r.mpesaReceipt || '',
            presetLabel: r.presetLabel || '',
            status: r.status,
            paymentVerified: true,
            date: r.date,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt
        }
    });
}
