import { json, cleanText } from './_utils.js';

export async function onRequestPost(context) {
    const { request, env } = context;
    if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);

    const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
    const rlKey = 'rl:ord:' + ip;
    const rlCount = Number(await env.DB.get(rlKey)) || 0;
    if (rlCount >= 20) return json({ error: 'Too many orders submitted recently. Please wait a few minutes.' }, 429);
    await env.DB.put(rlKey, String(rlCount + 1), { expirationTtl: 300 });

    let body;
    try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON body.' }, 400); }

    const kind = body.kind === 'booking' ? 'booking' : (body.kind === 'merch' ? 'merch' : 'order');
    const phone = cleanText(body.phone, 30);
    if (phone.replace(/\D/g, '').length < 9) {
        return json({ error: 'Valid phone number is required.' }, 400);
    }

    const prefix = kind === 'booking' ? 'SHB-' : (kind === 'merch' ? 'SHM-' : 'SH-');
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
        let item = cleanText(body.item, 80);
        if (!item) return json({ error: 'Product name is required.' }, 400);
        const qty = Math.max(1, parseInt(body.qty, 10) || 1);
        const productId = cleanText(body.productId, 32).replace(/[^A-Za-z0-9_-]/g, '');
        let total = Math.max(0, Number(body.total) || 0);
        let presetLabel = cleanText(body.presetLabel, 60);

        if (productId) {
            const listKey = kind === 'merch' ? 'merch:list' : 'products:list';
            const list = await env.DB.get(listKey, 'json').catch(() => null);
            if (Array.isArray(list)) {
                const catalogItem = list.find((x) => String(x.id || '').replace(/[^A-Za-z0-9_-]/g, '') === productId);
                if (catalogItem) {
                    item = cleanText(catalogItem.name, 80);
                    if (catalogItem.stock !== undefined && catalogItem.stock !== null && catalogItem.stock !== '') {
                        const avail = Math.max(0, Number(catalogItem.stock) || 0);
                        if (avail <= 0) return json({ error: item + ' is currently out of stock.' }, 409);
                        if (qty > avail) return json({ error: 'Only ' + avail + ' left in stock for ' + item + '.' }, 409);
                    }
                    const presets = Array.isArray(catalogItem.presets) ? catalogItem.presets : [];
                    const matchedPreset = presets.find((pr) => Number(pr.qty) === qty && Number(pr.price) > 0);
                    if (matchedPreset) {
                        total = Math.round(Number(matchedPreset.price));
                        presetLabel = cleanText(matchedPreset.label || (qty + ' Pack Preset'), 60);
                    } else if (Number(catalogItem.price) > 0) {
                        total = Math.round(Number(catalogItem.price) * qty);
                    }
                }
            }
        }

        record = {
            id,
            kind,
            productId,
            phone,
            item,
            flavor: cleanText(body.flavor, 60),
            presetLabel,
            qty,
            type: body.type === 'Delivery' ? 'Delivery' : 'Pickup',
            destination: cleanText(body.destination, 120),
            total,
            status: 'Pending',
            date: new Date().toLocaleString('en-KE'),
            createdAt: nowIso,
            updatedAt: nowIso
        };
    }

    const revTs = String(9999999999999 - Date.now()).padStart(13, '0');
    await env.DB.put('id:' + id, JSON.stringify(record));
    await env.DB.put('rec:' + revTs + ':' + id, id);

    return json({ ok: true, id: record.id, total: record.total, status: record.status, createdAt: record.createdAt }, 201);
}
