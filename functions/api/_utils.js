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
    return String(val == null ? '' : val).trim().slice(0, max);
}

export function maskPhone(phone) {
    const d = String(phone || '').replace(/\D/g, '');
    if (d.length < 6) return '***';
    return d.slice(0, 3) + '****' + d.slice(-3);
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
    const origin = request.headers.get('Origin');
    if (!origin) return true;
    try {
        return new URL(origin).host === new URL(request.url).host;
    } catch (_) {
        return false;
    }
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
