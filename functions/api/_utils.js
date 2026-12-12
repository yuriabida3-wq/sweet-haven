export function json(data, status = 200, extraHeaders = {}) {
    return new Response(JSON.stringify(data), {
        status,
        headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store',
            ...extraHeaders
        }
    });
}

export function cleanText(val, max = 160) {
    return String(val == null ? '' : val).replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, max);
}

export function safeJsonParse(raw, fallback = null) {
    if (typeof raw !== 'string' || !raw) return fallback;
    try { return JSON.parse(raw); } catch (_) { return fallback; }
}

export function secureRefId(prefix, len = 6) {
    const alphabet = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
    const bytes = new Uint8Array(len);
    crypto.getRandomValues(bytes);
    let out = String(prefix || 'SH-');
    for (let i = 0; i < len; i++) out += alphabet[bytes[i] % alphabet.length];
    return out;
}

export function sanitizeCatalogImage(url) {
    const val = String(url || '').trim();
    if (!val) return '';
    if (/^(https:\/\/|data:image\/(png|jpeg|jpg|gif|webp);base64,|logo3\.(png|webp)$|poster\.webp$|[a-zA-Z0-9_-]+\.(png|jpe?g|webp|gif)$)/i.test(val)) {
        return val;
    }
    return '';
}

export function maskPhone(phone) {
    const d = String(phone || '').replace(/\D/g, '');
    if (d.length < 6) return '***';
    return d.slice(0, 3) + '****' + d.slice(-3);
}

export function normalizeKenyanPhone(raw) {
    let d = String(raw || '').replace(/\D/g, '');
    if (d.startsWith('254') && d.length === 12) return d;
    if (d.startsWith('0') && d.length === 10) return '254' + d.slice(1);
    if ((d.startsWith('7') || d.startsWith('1')) && d.length === 9) return '254' + d;
    return '';
}

export async function checkRateLimit(env, bucket, ip, maxCount, ttlSeconds) {
    if (!env.DB) return false;
    const rlKey = 'rl:' + bucket + ':' + ip;
    try {
        const count = Number(await env.DB.get(rlKey)) || 0;
        if (count >= maxCount) return true;
        await env.DB.put(rlKey, String(count + 1), { expirationTtl: ttlSeconds });
    } catch (_) {}
    return false;
}

export function getPayheroAuth(env) {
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

export function parseResultCode(val) {
  if (val === undefined || val === null || String(val).trim() === '') return null;
  const n = Number(val);
  return Number.isFinite(n) ? n : null;
}

export function classifyPayheroFailure(resultCode, statusStr, descStr) {
    const rc = (resultCode !== undefined && resultCode !== null && resultCode !== '') ? Number(resultCode) : null;
    const st = String(statusStr || '').toLowerCase();
    const desc = String(descStr || '').toLowerCase();

    if (rc === 1032 || st === 'cancelled' || desc.includes('cancel') || desc.includes('dismiss')) {
        return {
            code: 'CANCELLED',
            title: 'Payment Prompt Cancelled',
            userMessage: 'You cancelled or closed the M-Pesa PIN prompt on your phone. No money was deducted.'
        };
    }
    if (rc === 1 || desc.includes('insufficient') || desc.includes('balance') || desc.includes('funds')) {
        return {
            code: 'INSUFFICIENT_FUNDS',
            title: 'Insufficient M-Pesa Balance',
            userMessage: 'Your M-Pesa account balance could not cover this payment. Top up or use another M-Pesa number.'
        };
    }
    if (rc === 2001 || rc === 17 || desc.includes('pin') || desc.includes('initiator') || desc.includes('credential') || desc.includes('wrong')) {
        return {
            code: 'WRONG_PIN',
            title: 'Incorrect M-Pesa PIN',
            userMessage: 'The M-Pesa PIN entered was incorrect. Please check your PIN carefully and retry.'
        };
    }
    if (rc === 1037 || rc === 1036 || desc.includes('timeout') || desc.includes('timed out') || desc.includes('unreachable') || desc.includes('expired')) {
        return {
            code: 'TIMEOUT',
            title: 'M-Pesa Prompt Timed Out',
            userMessage: 'The M-Pesa PIN window expired before confirmation. Unlock your phone and request a fresh prompt.'
        };
    }
    if (rc === 1001 || rc === 1019 || desc.includes('invalid') || desc.includes('msisdn') || desc.includes('subscriber') || desc.includes('phone')) {
        return {
            code: 'INVALID_NUMBER',
            title: 'Invalid M-Pesa Number',
            userMessage: 'Safaricom M-Pesa could not reach that phone number. Enter an active Safaricom mobile number.'
        };
    }
    return {
        code: 'PAYMENT_FAILED',
        title: 'Payment Not Completed',
        userMessage: cleanText(descStr, 140) || 'Your M-Pesa payment was not completed. No order was placed.'
    };
}

function toHex(buf) {
    return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}

function fromHex(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    return bytes;
}

async function getHmacKey(secret, usage) {
    return crypto.subtle.importKey(
        'raw',
        new TextEncoder().encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        [usage]
    );
}

export async function signToken(payloadObj, secret) {
    const data = btoa(JSON.stringify(payloadObj));
    const key = await getHmacKey(secret, 'sign');
    const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(data));
    return data + '.' + toHex(sig);
}

export async function verifyToken(token, secret) {
    if (!token || !secret || !token.includes('.')) return null;
    const [data, sigHex] = token.split('.');
    if (!data || !sigHex || sigHex.length % 2 !== 0) return null;
    try {
        const key = await getHmacKey(secret, 'verify');
        const ok = await crypto.subtle.verify('HMAC', key, fromHex(sigHex), new TextEncoder().encode(data));
        if (!ok) return null;
        const payload = JSON.parse(atob(data));
        if (!payload.exp || Date.now() > payload.exp) return null;
        return payload;
    } catch (_) {
        return null;
    }
}

export async function safeEqual(a, b) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.generateKey({ name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    const mac = await crypto.subtle.sign('HMAC', key, enc.encode(String(a)));
    return crypto.subtle.verify('HMAC', key, mac, enc.encode(String(b)));
}

export function getCookie(request, name) {
    const raw = request.headers.get('Cookie') || '';
    for (const part of raw.split(';')) {
        const idx = part.indexOf('=');
        if (idx === -1) continue;
        if (part.slice(0, idx).trim() === name) return decodeURIComponent(part.slice(idx + 1).trim());
    }
    return '';
}

export function sameOriginOk(request) {
    const secFetchSite = String(request.headers.get('Sec-Fetch-Site') || '').toLowerCase();
    if (secFetchSite === 'cross-site') return false;
    let reqHost = '';
    try { reqHost = new URL(request.url).host; } catch (_) { return false; }

    const origin = request.headers.get('Origin');
    if (origin) {
        try { return new URL(origin).host === reqHost; } catch (_) { return false; }
    }
    const referer = request.headers.get('Referer');
    if (referer) {
        try { return new URL(referer).host === reqHost; } catch (_) { return false; }
    }
    return true;
}

export async function deductStockOnce(env, record, requestUrl) {
    if (!env.DB || !record || record.stockDeducted || !record.productId) return;
    const key = record.kind === 'merch' ? 'merch:list' : 'products:list';
    try {
        const list = await env.DB.get(key, 'json');
        if (!Array.isArray(list)) return;
        const pid = String(record.productId).replace(/[^a-zA-Z0-9_-]/g, '');
        const idx = list.findIndex((x) => String(x.id || '').replace(/[^a-zA-Z0-9_-]/g, '') === pid);
        if (idx === -1) return;
        if (list[idx].stock !== undefined && list[idx].stock !== null && list[idx].stock !== '') {
            const curr = Math.max(0, Number(list[idx].stock) || 0);
            const qty = Math.max(1, parseInt(record.qty, 10) || 1);
            list[idx].stock = Math.max(0, curr - qty);
            await env.DB.put(key, JSON.stringify(list));
            try { if (requestUrl) { const base = record.kind === 'merch' ? '/api/merch' : '/api/products'; await caches.default.delete(new Request(new URL(base, requestUrl).toString(), { method: 'GET' })); } } catch (_) {}
        }
        record.stockDeducted = true;
    } catch (_) {}
}

export async function promotePaidRecordOnce(env, record, mpesaReceipt, requestUrl) {
    if (!env.DB || !record) return record;
    const nowIso = new Date().toISOString();
    record.paymentVerified = true;
    record.status = record.kind === 'booking' ? 'Deposit Paid' : 'Paid';
    if (mpesaReceipt) {
        record.mpesaReceipt = cleanText(mpesaReceipt, 40);
        const cleanRec = record.mpesaReceipt.toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (cleanRec.length >= 6) {
            try { await env.DB.put('mrec:' + cleanRec, record.id); } catch (_) {}
        }
    }
    if (!record.paidAt) record.paidAt = nowIso;
    record.updatedAt = nowIso;
    delete record.lastErrorCode;
    delete record.lastPaymentNote;

    await deductStockOnce(env, record, requestUrl);

    try {
        const latest = safeJsonParse(await env.DB.get('id:' + record.id).catch(() => null));
        if (latest && latest.indexedAt) record.indexedAt = latest.indexedAt;
        if (!record.indexedAt) {
            const tsMs = Date.parse(record.createdAt || record.paidAt) || Date.now();
            const revTs = String(9999999999999 - tsMs).padStart(13, '0');
            await env.DB.put('rec:' + revTs + ':' + record.id, record.id);
            record.indexedAt = record.paidAt;
        }
        await env.DB.put('id:' + record.id, JSON.stringify(record));
    } catch (_) {
        const err = new Error('Database could not record confirmed payment.');
        err.code = 'DB_WRITE_FAILED';
        throw err;
    }
    return record;
}
