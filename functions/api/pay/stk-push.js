import { json, cleanText, normalizeKenyanPhone, getPayheroAuth, sameOriginOk, safeJsonParse } from '../_utils.js';

export async function onRequestPost({ request, env }) {
  if (!sameOriginOk(request)) return json({ error: 'Invalid request origin.', errorCode: 'FORBIDDEN' }, 403);
  if (!env.DB) return json({ error: 'Database binding (DB) not configured.', errorCode: 'SERVER_ERROR' }, 503);

  const authHeader = getPayheroAuth(env);
  const channelId = Number(String(env.PAYHERO_CHANNEL_ID || '').replace(/\D/g, '')) || 0;
  if (!authHeader || !channelId) {
    return json({ error: 'PayHero payment gateway is not configured on the server yet.', errorCode: 'GATEWAY_CONFIG' }, 503);
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'unknown';
  const rlKey = 'rl:stk:' + ip;
  const rlCount = Number(await env.DB.get(rlKey)) || 0;
  if (rlCount >= 12) {
    return json({ error: 'Too many payment attempts in a short window. Please wait a few minutes before retrying.', errorCode: 'RATE_LIMIT' }, 429);
  }
  await env.DB.put(rlKey, String(rlCount + 1), { expirationTtl: 300 });

  let body;
  try { body = await request.json(); } catch (_) { return json({ error: 'Invalid request body.', errorCode: 'BAD_REQUEST' }, 400); }

  const orderId = cleanText(body.orderId || body.id, 24).replace(/[^A-Za-z0-9-]/g, '');
  const phone = normalizeKenyanPhone(body.phone);
  if (!orderId) return json({ error: 'Missing order or booking reference.', errorCode: 'BAD_REQUEST' }, 400);
  if (!phone) return json({ error: 'Please enter a valid Safaricom Kenyan M-Pesa number (e.g. 0712345678).', errorCode: 'INVALID_NUMBER' }, 400);

  let raw;
  try { raw = await env.DB.get('id:' + orderId); } catch (_) {
    return json({ error: 'Database error loading your order. No M-Pesa prompt was sent.', errorCode: 'DB_READ_FAILED' }, 503);
  }
  if (!raw) return json({ error: 'Your checkout session expired. Please submit your details again.', errorCode: 'SESSION_EXPIRED' }, 404);
  const record = safeJsonParse(raw); if (!record) return json({ error: 'Checkout record corrupted. Please re-submit.', errorCode: 'SESSION_EXPIRED' }, 404);

  if (record.paymentVerified || record.status === 'Paid' || record.status === 'Deposit Paid') {
    return json({ ok: true, alreadyPaid: true, status: record.status, mpesaReceipt: record.mpesaReceipt || '' });
  }

  const depRate = (Number(record.depositPercent) > 0 && Number(record.depositPercent) <= 100) ? (Number(record.depositPercent) / 100) : 0.5;
  const amount = record.kind === 'booking'
    ? Math.round(Number(record.deposit) > 0 ? Number(record.deposit) : Math.round((Number(record.total) || 0) * depRate))
    : Math.round(Number(record.total) || 0);

  if (amount <= 0) {
    return json({ error: 'This item requires a custom quote before payment.', errorCode: 'ZERO_AMOUNT' }, 400);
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
    const isAbort = err && err.name === 'AbortError';
    return json({
      error: isAbort ? 'M-Pesa gateway took too long to respond. Please tap Check Status first or retry.' : 'Could not reach the M-Pesa gateway. Check your internet connection.',
      errorCode: isAbort ? 'GATEWAY_TIMEOUT' : 'NETWORK_ERROR'
    }, 502);
  }
  clearTimeout(timer);

  if (!phRes.ok || phData.success === false) {
    const rawMsg = phData.message || phData.error_message || phData.error || (rawText && !rawText.trim().startsWith('<') ? rawText : '') || 'STK push could not be sent.';
    const lower = String(rawMsg).toLowerCase();
    const errorCode = (lower.includes('phone') || lower.includes('msisdn') || lower.includes('number') || lower.includes('invalid'))
      ? 'INVALID_NUMBER'
      : 'GATEWAY_REJECTED';
    return json({ error: cleanText(rawMsg, 160), errorCode }, 502);
  }

  const payheroRef = cleanText(
    phData.reference || phData.CheckoutRequestID || (phData.data && phData.data.reference) || '',
    100
  );

  record.paymentMethod = 'M-Pesa STK Push';
  record.payheroRef = payheroRef;
  record.mpesaPhone = phone;
  if (!record.phone) record.phone = phone;
  record.paymentRequestedAt = new Date().toISOString();
  record.updatedAt = record.paymentRequestedAt;
  delete record.lastErrorCode;
  delete record.lastPaymentNote;

  try {
    await env.DB.put('id:' + orderId, JSON.stringify(record), { expirationTtl: 86400 });
  } catch (_) {
    return json({ error: 'M-Pesa prompt sent, but database failed to save the tracking reference. Complete PIN only if prompted, then tap Verify Status.', errorCode: 'DB_WRITE_FAILED', stkSent: true, payheroRef }, 503);
  }

  return json({
    ok: true,
    id: orderId,
    amount: amount,
    payheroRef: payheroRef,
    status: record.status
  });
}
