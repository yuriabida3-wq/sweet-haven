import { json, cleanText, maskPhone, getPayheroAuth, parseResultCode, classifyPayheroFailure, promotePaidRecordOnce, safeJsonParse } from '../_utils.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'Database binding (DB) not configured.', errorCode: 'DB_READ_FAILED' }, 503);
  const id = cleanText(new URL(request.url).searchParams.get('id'), 24).replace(/[^A-Za-z0-9-]/g, '');
  if (!id) return json({ error: 'Missing order ID.', errorCode: 'BAD_REQUEST' }, 400);

  let raw;
  try { raw = await env.DB.get('id:' + id); } catch (_) {
    return json({ error: 'Database read failed while checking status.', errorCode: 'DB_READ_FAILED' }, 503);
  }
  if (!raw) return json({ error: 'Checkout session expired or not found.', errorCode: 'SESSION_EXPIRED' }, 404);
  const record = safeJsonParse(raw);
  if (!record) return json({ error: 'Checkout session unreadable.', errorCode: 'SESSION_EXPIRED' }, 404);

  if (record.paymentVerified && (record.status === 'Paid' || record.status === 'Deposit Paid')) {
    return json({
      ok: true, paid: true, id: record.id, status: record.status,
      mpesaReceipt: record.mpesaReceipt || '', phone: maskPhone(record.phone),
      amount: record.kind === 'booking' ? record.deposit : record.total
    });
  }

  const authHeader = getPayheroAuth(env);
  if (record.payheroRef && authHeader) {
    try {
      const checkRes = await fetch(
        'https://backend.payhero.co.ke/api/v2/transaction-status?reference=' + encodeURIComponent(record.payheroRef),
        { headers: { 'Authorization': authHeader, 'Content-Type': 'application/json', 'Accept': 'application/json', 'User-Agent': 'SweetHaven/1.0' } }
      );
      if (checkRes.ok) {
        const st = await checkRes.json().catch(() => ({}));
        const resp = st.response || st;
        const s = String(resp.Status || resp.status || st.status || '').trim().toLowerCase();
        const receipt = cleanText(resp.MpesaReceiptNumber || resp.mpesa_receipt || st.provider_reference || resp.TransactionReceipt || '', 40);
        const rc = parseResultCode(resp.ResultCode);
        const rawAmt = resp.Amount !== undefined ? resp.Amount : (st.amount !== undefined ? st.amount : null);
        const paidAmt = (rawAmt !== null && rawAmt !== '' && Number.isFinite(Number(rawAmt))) ? Number(rawAmt) : null;
        const expectedAmount = record.kind === 'booking' ? Number(record.deposit || 0) : Number(record.total || 0);

        const isPending = s === 'queued' || s === 'pending' || s === 'initiated' || s === 'processing' || s === 'in progress';
        const isFailure = s === 'failed' || s === 'cancelled' || s === 'canceled' || s === 'reversed' || s === 'timeout' || (rc !== null && rc !== 0);
        const isSuccessStatus = s === 'success' || s === 'successful' || s === 'completed';
        const hasReceipt = receipt.replace(/[^A-Za-z0-9]/g, '').length >= 6;

        if (!isPending && isFailure) {
          const info = classifyPayheroFailure(rc, s, resp.ResultDesc || st.message || '');
          return json({ ok: true, paid: false, failed: true, errorCode: info.code, title: info.title, status: record.status, message: info.userMessage });
        }

        if (!isPending && !isFailure && ((isSuccessStatus && (rc === null || rc === 0)) || (rc === 0 && hasReceipt))) {
          if (paidAmt !== null && paidAmt < expectedAmount) {
            return json({
              ok: true, paid: false, failed: true, errorCode: 'AMOUNT_MISMATCH',
              title: 'Incomplete Payment Amount',
              message: 'Amount received (KSh ' + paidAmt + ') is below required KSh ' + expectedAmount + '.'
            });
          }
          try {
            await promotePaidRecordOnce(env, record, receipt, request.url);
          } catch (_) {
            return json({
              ok: true, paid: false, failed: true, errorCode: 'DB_WRITE_FAILED',
              title: 'Database Save Error',
              message: 'M-Pesa confirmed your payment, but our database failed to record it. Tap Retry Verification — do NOT pay again.'
            }, 503);
          }
          return json({ ok: true, paid: true, id: record.id, status: record.status, mpesaReceipt: record.mpesaReceipt || '', amount: expectedAmount });
        }
      }
    } catch (_) {}
  }

  if (record.lastErrorCode) {
    const info = classifyPayheroFailure(null, record.lastErrorCode === 'CANCELLED' ? 'cancelled' : '', record.lastPaymentNote || '');
    return json({
      ok: true, paid: false, failed: true, errorCode: record.lastErrorCode,
      title: record.lastErrorCode === 'AMOUNT_MISMATCH' ? 'Incomplete Payment Amount' : (record.lastErrorCode === 'DB_WRITE_FAILED' ? 'Database Save Error' : info.title),
      status: record.status, message: record.lastPaymentNote || info.userMessage
    });
  }

  return json({ ok: true, paid: false, pending: true, id: record.id, status: record.status, amount: record.kind === 'booking' ? record.deposit : record.total });
}
