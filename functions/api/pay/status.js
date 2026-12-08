import { json, cleanText, maskPhone, getPayheroAuth, classifyPayheroFailure, promotePaidRecordOnce, safeJsonParse } from '../_utils.js';

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);
  const id = cleanText(new URL(request.url).searchParams.get('id'), 24).replace(/[^A-Za-z0-9-]/g, '');
  if (!id) return json({ error: 'Missing order ID.', errorCode: 'BAD_REQUEST' }, 400);

  const raw = await env.DB.get('id:' + id);
  if (!raw) return json({ error: 'Checkout session expired or not found.', errorCode: 'SESSION_EXPIRED' }, 404);
  const record = safeJsonParse(raw); if (!record) return json({ error: 'Checkout session unreadable.', errorCode: 'SESSION_EXPIRED' }, 404);

  if (record.paymentVerified || record.status === 'Paid' || record.status === 'Deposit Paid') {
    return json({
      ok: true,
      paid: true,
      id: record.id,
      status: record.status,
      mpesaReceipt: record.mpesaReceipt || '',
      phone: maskPhone(record.phone),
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
        const s = String(resp.Status || resp.status || st.status || '').toLowerCase();
        const receipt = cleanText(
          resp.MpesaReceiptNumber || resp.mpesa_receipt || st.provider_reference || '',
          40
        );
        const rc = resp.ResultCode !== undefined ? Number(resp.ResultCode) : null;
        const paidAmt = Number(resp.Amount !== undefined ? resp.Amount : (st.amount !== undefined ? st.amount : 0));
        const expectedAmount = record.kind === 'booking' ? Number(record.deposit || 0) : Number(record.total || 0);

        if (s === 'success' || s === 'successful' || s === 'completed' || rc === 0) {
          if (paidAmt > 0 && paidAmt < expectedAmount) {
            return json({
              ok: true,
              paid: false,
              failed: true,
              errorCode: 'AMOUNT_MISMATCH',
              title: 'Incomplete Payment Amount',
              message: 'Amount received (KSh ' + paidAmt + ') is below required KSh ' + expectedAmount + '.'
            });
          }
          await promotePaidRecordOnce(env, record, receipt, request.url);
          return json({
            ok: true,
            paid: true,
            id: record.id,
            status: record.status,
            mpesaReceipt: record.mpesaReceipt || '',
            amount: expectedAmount
          });
        }

        if (s === 'failed' || s === 'cancelled' || (rc !== null && rc !== 0)) {
          const info = classifyPayheroFailure(rc, s, resp.ResultDesc || st.message || '');
          return json({
            ok: true,
            paid: false,
            failed: true,
            errorCode: info.code,
            title: info.title,
            status: record.status,
            message: info.userMessage
          });
        }
      }
    } catch (_) {}
  }

  if (record.lastErrorCode) {
    const info = classifyPayheroFailure(null, record.lastErrorCode === 'CANCELLED' ? 'cancelled' : '', record.lastPaymentNote || '');
    return json({
      ok: true,
      paid: false,
      failed: true,
      errorCode: record.lastErrorCode,
      title: record.lastErrorCode === 'AMOUNT_MISMATCH' ? 'Incomplete Payment Amount' : info.title,
      status: record.status,
      message: record.lastPaymentNote || info.userMessage
    });
  }

  return json({
    ok: true,
    paid: false,
    pending: true,
    id: record.id,
    status: record.status,
    amount: record.kind === 'booking' ? record.deposit : record.total
  });
}
