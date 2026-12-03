import { json, cleanText, maskPhone, deductStockOnce } from '../_utils.js';

function getPayheroAuth(env) {
  if (env.PAYHERO_BASIC_AUTH) {
    const raw = String(env.PAYHERO_BASIC_AUTH).trim();
    return raw.startsWith('Basic ') ? raw : ('Basic ' + raw);
  }
  if (env.PAYHERO_API_USERNAME && env.PAYHERO_API_PASSWORD) {
    return 'Basic ' + btoa(env.PAYHERO_API_USERNAME + ':' + env.PAYHERO_API_PASSWORD);
  }
  return '';
}

export async function onRequestGet({ request, env }) {
  if (!env.DB) return json({ error: 'Database binding (DB) not configured.' }, 503);
  const id = cleanText(new URL(request.url).searchParams.get('id'), 24).replace(/[^A-Za-z0-9-]/g, '');
  if (!id) return json({ error: 'Missing order ID.' }, 400);

  const raw = await env.DB.get('id:' + id);
  if (!raw) return json({ error: 'Record not found.' }, 404);
  const record = JSON.parse(raw);

  if (record.status === 'Paid' || record.status === 'Deposit Paid') {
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
        { headers: { 'Authorization': authHeader, 'Content-Type': 'application/json' } }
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

        if (s === 'success' || s === 'successful' || rc === 0) {
          record.status = record.kind === 'booking' ? 'Deposit Paid' : 'Paid';
          if (receipt) record.mpesaReceipt = receipt;
          record.paidAt = new Date().toISOString();
          record.updatedAt = record.paidAt;
          await deductStockOnce(env, record);
          await env.DB.put('id:' + id, JSON.stringify(record));
          return json({
            ok: true,
            paid: true,
            id: record.id,
            status: record.status,
            mpesaReceipt: record.mpesaReceipt || '',
            amount: record.kind === 'booking' ? record.deposit : record.total
          });
        }
        if (s === 'failed' || s === 'cancelled' || (rc !== null && rc !== 0)) {
          return json({
            ok: true,
            paid: false,
            failed: true,
            status: record.status,
            message: cleanText(resp.ResultDesc || 'Payment was cancelled or failed.', 120)
          });
        }
      }
    } catch (_) {}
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
