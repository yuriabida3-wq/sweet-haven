import { json, cleanText } from '../_utils.js';

function normalizeKenyanPhone(raw) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('254') && d.length === 12) return d;
  if (d.startsWith('0') && d.length === 10) return '254' + d.slice(1);
  if ((d.startsWith('7') || d.startsWith('1')) && d.length === 9) return '254' + d;
  return '';
}

function getPayheroAuth(env) {
  if (env.PAYHERO_BASIC_AUTH) {
    let raw = String(env.PAYHERO_BASIC_AUTH).trim().replace(/^["']|["']$/g, '').replace(/[\r\n\t]+/g, '').trim();
    if (raw.toLowerCase().startsWith('basic ')) raw = raw.slice(6).trim();
    if (raw.includes(':')) raw = btoa(raw);
    return raw ? ('Basic ' + raw) : '';
  }
  if (env.PAYHERO_API_USERNAME && env.PAYHERO_API_PASSWORD) {
    const u = String(env.PAYHERO_API_USERNAME).trim().replace(/^["']|["']$/g, '').replace(/[\r\n\t]+/g, '');
    const p = String(env.PAYHERO_API_PASSWORD).trim().replace(/^["']|["']$/g, '').replace(/[\r\n\t]+/g, '');
    return 'Basic ' + btoa(u + ':' + p);
  }
  return '';
}

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);

  const authHeader = getPayheroAuth(env);
  const channelId = Number(String(env.PAYHERO_CHANNEL_ID || '').replace(/\D/g, '')) || 0;
  if (!authHeader || !channelId) {
    return json({ error: 'PayHero credentials not configured on server yet.' }, 503);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rlKey = 'rl:stk:' + ip;
  const rlCount = Number(await env.DB.get(rlKey)) || 0;
  if (rlCount >= 10) return json({ error: 'Too many payment requests. Please wait a few minutes.' }, 429);
  await env.DB.put(rlKey, String(rlCount + 1), { expirationTtl: 300 });

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid JSON.' }, 400); }

  const orderId = cleanText(body.orderId || body.id, 24).replace(/[^A-Za-z0-9-]/g, '');
  const phone = normalizeKenyanPhone(body.phone);
  if (!orderId) return json({ error: 'Order/Booking ID is required.' }, 400);
  if (!phone) return json({ error: 'Enter a valid Kenyan M-Pesa phone number (e.g. 0712345678).' }, 400);

  const raw = await env.DB.get('id:' + orderId);
  if (!raw) return json({ error: 'Order or booking record not found.' }, 404);
  const record = JSON.parse(raw);

  if (record.status === 'Paid' || record.status === 'Deposit Paid') {
    return json({ ok: true, alreadyPaid: true, status: record.status, mpesaReceipt: record.mpesaReceipt || '' });
  }

  const depRate = (Number(record.depositPercent) > 0 && Number(record.depositPercent) <= 100) ? (Number(record.depositPercent) / 100) : 0.5;
  const amount = record.kind === 'booking'
    ? Math.round(Number(record.deposit) > 0 ? Number(record.deposit) : Math.round((Number(record.total) || 0) * depRate))
    : Math.round(Number(record.total) || 0);

  if (amount <= 0) {
    return json({ error: 'This custom order has no fixed price yet. Please confirm via WhatsApp.' }, 400);
  }

  const origin = new URL(request.url).origin;
  const callbackUrl = env.PAYHERO_CALLBACK_SECRET
    ? (origin + '/api/payhero-callback?token=' + encodeURIComponent(env.PAYHERO_CALLBACK_SECRET))
    : (origin + '/api/payhero-callback');

  const payload = {
    amount: amount,
    phone_number: phone,
    channel_id: channelId,
    provider: 'm-pesa',
    external_reference: orderId,
    customer_name: cleanText(record.name || 'Sweet Haven Client', 60),
    callback_url: callbackUrl
  };

  let phRes;
  let phData = {};
  let rawText = '';
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 15000);
  try {
    phRes = await fetch('https://backend.payhero.co.ke/api/v2/payments', {
      method: 'POST',
      headers: {
        'Authorization': authHeader,
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'User-Agent': 'SweetHaven/1.0'
      },
      body: JSON.stringify(payload),
      signal: ac.signal
    });
    rawText = await phRes.text();
    try { phData = JSON.parse(rawText); } catch (_) { phData = {}; }
  } catch (err) {
    clearTimeout(timer);
    const reason = err && err.name === 'AbortError'
      ? 'PayHero gateway timed out (15s). Please try again.'
      : cleanText('PayHero connection error: ' + (err && err.message ? err.message : 'network error'), 150);
    return json({ error: reason }, 502);
  }
  clearTimeout(timer);

  if (!phRes.ok || phData.success === false) {
    const msg = phData.message || phData.error_message || phData.error || (rawText && !rawText.trim().startsWith('<') ? rawText : '') || 'STK push rejected';
    return json({
      error: cleanText('PayHero (' + phRes.status + '): ' + msg, 160)
    }, 502);
  }

  const payheroRef = cleanText(
    phData.reference || phData.CheckoutRequestID || (phData.data && phData.data.reference) || '',
    100
  );

  record.paymentMethod = 'M-Pesa STK Push';
  record.payheroRef = payheroRef;
  record.mpesaPhone = phone;
  record.paymentRequestedAt = new Date().toISOString();
  record.updatedAt = new Date().toISOString();
  await env.DB.put('id:' + orderId, JSON.stringify(record));

  return json({
    ok: true,
    id: orderId,
    amount: amount,
    payheroRef: payheroRef,
    status: record.status
  });
}
