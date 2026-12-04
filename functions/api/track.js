import { json, cleanText, maskPhone } from './_utils.js';

export async function onRequestGet(context) {
    const { request, env } = context;
    if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);

    const url = new URL(request.url);
    const id = cleanText(url.searchParams.get('id'), 24).toUpperCase().replace(/[^A-Z0-9-]/g, '');
    if (!id) return json({ error: 'Missing order or booking ID.' }, 400);

    const raw = await env.DB.get('id:' + id);
    if (!raw) return json({ error: 'Order or booking not found.' }, 404);

    const r = JSON.parse(raw);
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
            date: r.date,
            createdAt: r.createdAt,
            updatedAt: r.updatedAt
        }
    });
}
