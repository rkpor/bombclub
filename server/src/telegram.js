/* ————————————————— اعتبارسنجی سمت سرورِ Telegram initData (v92) —————————————————
   طبق مستند رسمی تلگرام:
     secret_key   = HMAC_SHA256(key="WebAppData", data=BOT_TOKEN)
     computedHash = HMAC_SHA256(key=secret_key, data=dataCheckString)
   اگر computedHash === hash و auth_date تازه باشد، initData معتبر است و
   کاربر از فیلد user خوانده می‌شود. بدون توکن ربات، هیچ درخواستی تأیید نمی‌شود. */
import crypto from 'node:crypto';

export function validateInitData(raw, botToken, maxAgeMs) {
  if (!raw || typeof raw !== 'string') return { ok: false, reason: 'empty' };
  if (!botToken) return { ok: false, reason: 'no-bot-token' };

  const params = new URLSearchParams(raw);
  const hash = params.get('hash') || '';
  if (!/^[0-9a-f]{64}$/i.test(hash)) return { ok: false, reason: 'bad-hash' };

  /* data_check_string = همهٔ کلید/مقدارها (بدون hash) مرتب‌شده با \n */
  const pairs = [...params.entries()].filter(([k]) => k !== 'hash').sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const dataCheckString = pairs.map(([k, v]) => `${k}=${v}`).join('\n');

  const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
  const computed = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');
  const a = Buffer.from(computed, 'utf8');
  const b = Buffer.from(hash.toLowerCase(), 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return { ok: false, reason: 'bad-signature' };

  const authDate = Number(params.get('auth_date'));
  if (!Number.isFinite(authDate) || authDate <= 0) return { ok: false, reason: 'bad-auth-date' };
  if (maxAgeMs > 0 && Date.now() / 1000 - authDate > maxAgeMs / 1000) return { ok: false, reason: 'expired' };

  const userRaw = params.get('user');
  if (!userRaw) return { ok: false, reason: 'no-user' };
  let parsed;
  try {
    parsed = JSON.parse(userRaw);
  } catch {
    return { ok: false, reason: 'bad-user' };
  }
  const id = Number(parsed && parsed.id);
  if (!Number.isFinite(id) || id <= 0) return { ok: false, reason: 'bad-user' };

  return {
    ok: true,
    user: {
      id,
      first_name: String(parsed.first_name || '').slice(0, 64),
      last_name: String(parsed.last_name || '').slice(0, 64),
      username: String(parsed.username || '').slice(0, 64),
      photo_url: String(parsed.photo_url || ''),
    },
  };
}
