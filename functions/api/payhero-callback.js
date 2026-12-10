import { json, cleanText, safeEqual, parseResultCode, classifyPayheroFailure, promotePaidRecordOnce, safeJsonParse } from './_utils.js';

export async function onRequestPost({ request, env }) {
  if (!env.DB) return json({ received: false, errorCode: 'DB_WRITE_FAILED' }, 503);
  if (env.PAYHERO_CALLBACK_SECRET) {
    const token = new URL(request.url).searchParams.get('token') || '';
    if (!(await safeEqual(token, env.PAYHERO_CALLBACK_SECRET))) return json({ error: 'Forbidden' }, 403);
  }

  let body;
  try { body = await request.json(); } catch (_) { return json({ received: false }, 400); }
  const resp = body && body.response ? body.response : (body || {});
  const externalRef = cleanText(resp.ExternalReference || resp.external_reference || resp.reference || '', 24).replace(/[^A-Za-z0-9-]/g, '');
  if (!externalRef) return json({ received: true });

  let raw;
  try { raw = await env.DB.get('id:' + externalRef); } catch (_) { return json({ received: false, errorCode: 'DB_READ_FAILED' }, 503); }
  if (!raw) return json({ received: true });
  const record = safeJsonParse(raw);
  if (!record) return json({ received: true });

  const s = String(resp.Status || resp.status || '').trim().toLowerCase();
  const rc = parseResultCode(resp.ResultCode);
  const receipt = cleanText(resp.MpesaReceiptNumber || resp.mpesa_receipt || resp.TransactionReceipt || '', 40);
  const hasReceipt = receipt.replace(/[^A-Za-z0-9]/g, '').length >= 6;
  const isPending = s === 'queued' || s === 'pending' || s === 'initiated' || s === 'processing';
  const isFailure = s === 'failed' || s === 'cancelled' || s === 'canceled' || s === 'reversed' || s === 'timeout' || (rc !== null && rc !== 0);
  const isSuccess = !isPending && !isFailure && ((s === 'success' || s === 'successful' || s === 'completed') && (rc === null || rc === 0) || (rc === 0 && hasReceipt));

  const rawAmt = resp.Amount !== undefined ? resp.Amount : (resp.amount !== undefined ? resp.amount : null);
  const paidAmt = (rawAmt !== null && rawAmt !== '' && Number.isFinite(Number(rawAmt))) ? Number(rawAmt) : null;
  const expectedAmount = record.kind === 'booking' ? Number(record.deposit || 0) : Number(record.total || 0);

  try {
    if (isSuccess) {
      if (paidAmt !== null && paidAmt < expectedAmount) {
        record.lastErrorCode = 'AMOUNT_MISMATCH';
        record.lastPaymentNote = 'Paid amount (KSh ' + paidAmt + ') is lower than required KSh ' + expectedAmount + '.';
        record.updatedAt = new Date().toISOString();
        await env.DB.put('id:' + externalRef, JSON.stringify(record), { expirationTtl: 86400 });
        return json({ received: true });
      }
      await promotePaidRecordOnce(env, record, receipt, request.url);
      return json({ received: true });
    }
    if (!isPending && isFailure && !record.paymentVerified && record.status !== 'Paid' && record.status !== 'Deposit Paid') {
      const info = classifyPayheroFailure(rc, s, resp.ResultDesc || resp.status || '');
      record.lastErrorCode = info.code;
      record.lastPaymentNote = info.userMessage;
      record.updatedAt = new Date().toISOString();
      await env.DB.put('id:' + externalRef, JSON.stringify(record), { expirationTtl: 86400 });
    }
  } catch (_) {
    return json({ received: false, errorCode: 'DB_WRITE_FAILED' }, 503);
  }
  return json({ received: true });
}
