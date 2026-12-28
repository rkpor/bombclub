/* ————————————————— توکن نشست امضاشده (HMAC، بدون وابستگی) (v92) —————————————————
   قالب: base64url(payload) + '.' + base64url(HMAC_SHA256(SECRET, payload))
   payload: { uid, role, iat, exp } — نقش فقط روی سرور تعیین می‌شود و در
   هر درخواست مدیریتی دوباره بررسی می‌گردد. */
import crypto from 'node:crypto';

export function signToken(payload, secret, ttlMs) {
  const body = { ...payload, iat: Date.now(), exp: Date.now() + ttlMs };
  const data = Buffer.from(JSON.stringify(body), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

export function verifyToken(token, secret) {
  const parts = String(token || '').split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expect = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expect, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (!payload || typeof payload.uid !== 'string') return null;
    if (payload.role !== 'user' && payload.role !== 'admin') return null;
    if (!Number.isFinite(payload.exp) || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}
