import { json, cleanText, safeEqual, deductStockOnce } from './_utils.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ error: 'DB not configured' }, 503);

  if (env.PAYHERO_CALLBACK_SECRET) {
    const token = new URL(request.url).searchParams.get('token') || '';
    const valid = await safeEqual(token, env.PAYHERO_CALLBACK_SECRET);
    if (!valid) return json({ error: 'Forbidden' }, 403);
  }

  let body;
  try { body = await request.json(); } catch (_) { return json({ received: false }, 400); }

  const resp = body && body.response ? body.response : (body || {});
  const externalRef = cleanText(
    resp.ExternalReference || resp.external_reference || resp.reference || '',
    24
  ).replace(/[^A-Za-z0-9-]/g, '');

  if (!externalRef) return json({ received: true });

  const raw = await env.DB.get('id:' + externalRef);
  if (!raw) return json({ received: true });
  const record = JSON.parse(raw);

  const statusStr = String(resp.Status || resp.status || '').toLowerCase();
  const resultCode = resp.ResultCode !== undefined ? Number(resp.ResultCode) : null;
  const isSuccess = statusStr === 'success' || statusStr === 'successful' || resultCode === 0;
  const mpesaReceipt = cleanText(resp.MpesaReceiptNumber || resp.mpesa_receipt || '', 40);
  const amountPaid = Number(resp.Amount || resp.amount || 0);
  const expectedAmount = record.kind === 'booking' ? Number(record.deposit || 0) : Number(record.total || 0);

  if (isSuccess && (amountPaid === 0 || amountPaid >= expectedAmount)) {
    record.status = record.kind === 'booking' ? 'Deposit Paid' : 'Paid';
    if (mpesaReceipt) record.mpesaReceipt = mpesaReceipt;
    record.paidAt = new Date().toISOString();
    record.updatedAt = record.paidAt;
    await deductStockOnce(env, record, request.url);
    await env.DB.put('id:' + externalRef, JSON.stringify(record));
  } else if (!isSuccess && record.status !== 'Paid' && record.status !== 'Deposit Paid') {
    record.lastPaymentNote = cleanText(resp.ResultDesc || resp.status || 'Payment not completed', 120);
    record.updatedAt = new Date().toISOString();
    await env.DB.put('id:' + externalRef, JSON.stringify(record));
  }

  return json({ received: true });
}
