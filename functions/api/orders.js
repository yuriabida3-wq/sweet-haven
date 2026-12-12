import { json, cleanText, sameOriginOk, secureRefId } from './_utils.js';
import { mergeSettings, evaluateDiscounts } from './_pricing.js';

function daysBetweenTodayKenya(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(dateStr || ''))) return 0;
  const keNow = new Date(Date.now() + 3 * 3600 * 1000);
  const todayUtc = Date.UTC(keNow.getUTCFullYear(), keNow.getUTCMonth(), keNow.getUTCDate());
  const parts = String(dateStr).split('-').map(Number);
  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.round((targetUtc - todayUtc) / 86400000);
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!sameOriginOk(request)) return json({ error: 'Invalid request origin.' }, 403);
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

  const savedSettings = await env.DB.get('site:settings', 'json').catch(() => null);
  const settings = mergeSettings(savedSettings);
  const bc = settings.bookingConfig;
  const sc = settings.salesConfig;

  const idemKey = cleanText(body.idempotencyKey, 64).replace(/[^A-Za-z0-9_-]/g, '');
  if (idemKey.length >= 8) {
    const prevId = await env.DB.get('idem:' + idemKey).catch(() => null);
    if (prevId) {
      const prevRaw = await env.DB.get('id:' + prevId).catch(() => null);
      if (prevRaw) {
        try {
          const prev = JSON.parse(prevRaw);
          if (prev && !prev.paymentVerified) {
            return json({ ok: true, id: prev.id, name: prev.name || '', subtotal: prev.subtotal, discountAmount: prev.discountAmount || 0, discountLabel: prev.discountLabel || '', freeDelivery: Boolean(prev.freeDelivery), deposit: prev.deposit, balance: prev.balance, total: prev.total, status: prev.status, paymentVerified: false, createdAt: prev.createdAt }, 200);
          }
        } catch (_) {}
      }
    }
  }
  const prefix = kind === 'booking' ? 'SHB-' : (kind === 'merch' ? 'SHM-' : 'SH-');
  const id = secureRefId(prefix, 6);
  const nowIso = new Date().toISOString();
  const promoCode = cleanText(body.promoCode, 24);

  let record;
  if (kind === 'booking') {
    const name = cleanText(body.name, 80);
    const eventDate = cleanText(body.eventDate, 20);
    const venue = cleanText(body.venue, 120);
    if (!name || !eventDate || !venue) return json({ error: 'Name, event date, and venue are required.' }, 400);

    const daysAhead = daysBetweenTodayKenya(eventDate);
    if (daysAhead < bc.minDaysAhead) {
      return json({ error: 'Bookings must be at least ' + bc.minDaysAhead + ' days in advance.' }, 400);
    }

    const activePkgs = bc.packages.filter((p) => p.active !== false);
    const reqKey = cleanText(body.packageKey, 40).toLowerCase();
    const reqPkgName = cleanText(body.pkg, 60).toLowerCase();
    const matchedPkg = activePkgs.find((p) => p.key.toLowerCase() === reqKey)
      || activePkgs.find((p) => p.name.toLowerCase() === reqPkgName)
      || activePkgs[0];

    const guests = Math.max(1, parseInt(body.guests, 10) || (matchedPkg ? matchedPkg.limit : 20));
    let extraGuests = Math.max(0, parseInt(body.extraGuests, 10) || 0);
    const labels = Boolean(body.labels);
    let subtotal = Math.max(0, Number(body.total) || 0);
    let pkgName = cleanText(body.pkg, 60);
    let pkgHours = cleanText(body.hours, 30);
    let pkgKey = reqKey;

    if (matchedPkg) {
      pkgKey = matchedPkg.key;
      pkgName = matchedPkg.name;
      pkgHours = matchedPkg.hours;
      extraGuests = Math.max(0, guests - matchedPkg.limit);
      subtotal = Math.round(matchedPkg.price + (extraGuests * bc.extraGuestPrice) + (labels ? bc.labelsAddonPrice : 0));
    }

    const disc = evaluateDiscounts({
      salesConfig: sc,
      target: 'bookings',
      subtotal,
      qty: 1,
      promoCode,
      guests,
      daysAhead
    });

    const total = disc.finalTotal;
    const depositPercent = bc.depositPercent || 50;
    const deposit = Math.round(total * (depositPercent / 100));

    record = {
      id,
      kind: 'booking',
      name,
      phone,
      packageKey: pkgKey,
      pkg: pkgName,
      hours: pkgHours,
      guests,
      extraGuests,
      labels,
      eventDate,
      eventType: cleanText(body.eventType, 100),
      zone: cleanText(body.zone, 80),
      venue,
      flavors: cleanText(body.flavors, 160),
      colors: cleanText(body.colors, 80),
      subtotal: disc.subtotal,
      discountAmount: disc.discountAmount,
      discountLabel: disc.discountLabel,
      promoCode: disc.appliedCode,
      depositPercent,
      total,
      deposit,
      balance: Math.max(0, total - deposit),
      paymentVerified: false,
      status: 'Awaiting Payment',
      date: new Date().toLocaleString('en-KE'),
      createdAt: nowIso,
      updatedAt: nowIso
    };
  } else {
    let item = cleanText(body.item, 80);
    if (!item) return json({ error: 'Product name is required.' }, 400);
    const qty = Math.max(1, parseInt(body.qty, 10) || 1);
    const productId = cleanText(body.productId, 32).replace(/[^A-Za-z0-9_-]/g, '');
    let subtotal = Math.max(0, Number(body.subtotal || body.total) || 0);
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
            subtotal = Math.round(Number(matchedPreset.price));
            presetLabel = cleanText(matchedPreset.label || (qty + ' Pack Preset'), 60);
          } else if (Number(catalogItem.price) > 0) {
            subtotal = Math.round(Number(catalogItem.price) * qty);
          }
        }
      }
    }

    const disc = subtotal > 0
      ? evaluateDiscounts({
          salesConfig: sc,
          target: kind === 'merch' ? 'merch' : 'products',
          subtotal,
          qty,
          promoCode
        })
      : { subtotal: 0, discountAmount: 0, discountLabel: '', appliedCode: '', finalTotal: 0, freeDelivery: false };

    record = {
      id,
      kind,
      name: cleanText(body.name, 80),
      productId,
      phone,
      item,
      flavor: cleanText(body.flavor, 60),
      presetLabel,
      qty,
      type: body.type === 'Delivery' ? 'Delivery' : 'Pickup',
      destination: cleanText(body.destination, 120),
      subtotal: disc.subtotal,
      discountAmount: disc.discountAmount,
      discountLabel: disc.discountLabel,
      promoCode: disc.appliedCode,
      freeDelivery: Boolean(disc.freeDelivery),
      total: disc.finalTotal,
      paymentVerified: false,
      status: 'Awaiting Payment',
      date: new Date().toLocaleString('en-KE'),
      createdAt: nowIso,
      updatedAt: nowIso
    };
  }

  if (Number(record.total || 0) <= 0) {
    return json({ error: 'Items without a fixed price must be requested via the Inquiry Inbox or WhatsApp.' }, 400);
  }

  // Unpaid checkout session only (24h expiry). Indexed into active orders ONLY after PayHero verifies M-Pesa payment.
  try {
    await env.DB.put('id:' + id, JSON.stringify(record), { expirationTtl: 86400 });
    if (idemKey.length >= 8) await env.DB.put('idem:' + idemKey, id, { expirationTtl: 600 }).catch(() => {});
  } catch (_) {
    return json({ error: 'Database could not save your order draft. No payment was sent. Please try again.', errorCode: 'DB_WRITE_FAILED' }, 503);
  }

  return json({
    ok: true,
    id: record.id,
    name: record.name || '',
    subtotal: record.subtotal,
    discountAmount: record.discountAmount || 0,
    discountLabel: record.discountLabel || '',
    freeDelivery: Boolean(record.freeDelivery),
    deposit: record.deposit,
    balance: record.balance,
    total: record.total,
    status: record.status,
    paymentVerified: false,
    createdAt: record.createdAt
  }, 201);
}
