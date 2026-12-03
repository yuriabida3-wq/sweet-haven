import { json, cleanText } from './_utils.js';

export async function onRequestPost(context) {
    const { request, env } = context;
    if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);

    let body;
    try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON body.' }, 400); }

    const kind = body.kind === 'booking' ? 'booking' : 'order';
    const phone = cleanText(body.phone, 30);
    if (phone.replace(/\D/g, '').length < 9) {
        return json({ error: 'Valid phone number is required.' }, 400);
    }

    const prefix = kind === 'booking' ? 'SHB-' : 'SH-';
    const rawId = cleanText(body.id, 20).replace(/[^A-Za-z0-9-]/g, '');
    const id = rawId.startsWith(prefix) ? rawId : (prefix + Math.floor(1000 + Math.random() * 9000));
    const nowIso = new Date().toISOString();

    let record;
    if (kind === 'booking') {
        const name = cleanText(body.name, 80);
        const eventDate = cleanText(body.eventDate, 20);
        const venue = cleanText(body.venue, 120);
        if (!name || !eventDate || !venue) return json({ error: 'Name, event date, and venue are required.' }, 400);
        const total = Math.max(0, Number(body.total) || 0);
        const deposit = Math.round(total * 0.5);
        record = {
            id,
            kind: 'booking',
            name,
            phone,
            pkg: cleanText(body.pkg, 60),
            hours: cleanText(body.hours, 30),
            guests: Math.max(1, parseInt(body.guests, 10) || 1),
            extraGuests: Math.max(0, parseInt(body.extraGuests, 10) || 0),
            labels: Boolean(body.labels),
            eventDate,
            eventType: cleanText(body.eventType, 100),
            zone: cleanText(body.zone, 80),
            venue,
            flavors: cleanText(body.flavors, 160),
            colors: cleanText(body.colors, 80),
            total,
            deposit,
            balance: Math.max(0, total - deposit),
            status: 'Pending Deposit',
            date: new Date().toLocaleString('en-KE'),
            createdAt: nowIso,
            updatedAt: nowIso
        };
    } else {
        const item = cleanText(body.item, 80);
        if (!item) return json({ error: 'Product name is required.' }, 400);
        record = {
            id,
            kind: 'order',
            phone,
            item,
            flavor: cleanText(body.flavor, 60),
            qty: Math.max(1, parseInt(body.qty, 10) || 1),
            type: body.type === 'Delivery' ? 'Delivery' : 'Pickup',
            destination: cleanText(body.destination, 120),
            total: Math.max(0, Number(body.total) || 0),
            status: 'Pending',
            date: new Date().toLocaleString('en-KE'),
            createdAt: nowIso,
            updatedAt: nowIso
        };
    }

    const revTs = String(9999999999999 - Date.now()).padStart(13, '0');
    await env.DB.put('id:' + id, JSON.stringify(record));
    await env.DB.put('rec:' + revTs + ':' + id, id);

    return json({ ok: true, id: record.id, status: record.status, createdAt: record.createdAt }, 201);
}
