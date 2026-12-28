/* ————————————————— جریان باشگاه — Slow Mode · سخن روز کادر (v71) —————————————————
   دو قابلیت تازهٔ مدیریت برای باشگاه آنلاین:

   ۱) حالت آرامش چت (Slow Mode) — مدیریت یک فاصلهٔ اجباری بین دو پیام پیاپی می‌گذارد
      (خاموش / ۵ / ۱۰ / ۳۰ ثانیه). برای ناظر و مدیریت اعمال نمی‌شود. نشان «حالت آرام»
      کنار سرلوحهٔ چت دیده می‌شود.

   ۲) سخن روز کادر — پیام طلایی ثابت بالای چت کلاب که مدیریت از پنل تنظیم می‌کند
      (مثلاً «تورنومنت امشب ساعت ۲۱ — جایزهٔ ۵۰۰ بمب گلد»). با پاک کردن، حذف می‌شود.

   حافظه: localStorage با ترمیم خودکار (الگوی v45). ——————————————————————— */

const SLOW_KEY = 'bombclub-slowmode-v1';
const SLOW_LAST_KEY = 'bombclub-slowmode-last-v1';
const DAILY_KEY = 'bombclub-dailymsg-v1';
export const DAILY_MAX = 90;

/* ————— ۱) حالت آرامش ————— */
export const SLOW_OPTIONS = [0, 5, 10, 30];

export function getSlowMode(): number {
  try {
    const v = parseInt(localStorage.getItem(SLOW_KEY) || '0', 10);
    return SLOW_OPTIONS.includes(v) ? v : 0;
  } catch {
    return 0;
  }
}

export function setSlowMode(secs: number): void {
  try {
    localStorage.setItem(SLOW_KEY, String(SLOW_OPTIONS.includes(secs) ? secs : 0));
  } catch { /* بی‌صدا */ }
}

/** آخرین زمان ارسال به‌تفکیک اتاق — برای شمارش معکوس حالت آرام */
export function getLastSent(roomId: string): number {
  try {
    const map = JSON.parse(localStorage.getItem(SLOW_LAST_KEY) || '{}');
    return typeof map[roomId] === 'number' ? map[roomId] : 0;
  } catch {
    return 0;
  }
}

export function markSent(roomId: string, ts = Date.now()): void {
  try {
    const map = JSON.parse(localStorage.getItem(SLOW_LAST_KEY) || '{}');
    map[roomId] = ts;
    const keys = Object.keys(map);
    if (keys.length > 40) keys.sort((a, b) => map[a] - map[b]).slice(0, keys.length - 40).forEach((k) => delete map[k]);
    localStorage.setItem(SLOW_LAST_KEY, JSON.stringify(map));
  } catch { /* بی‌صدا */ }
}

/** گیت حالت آرام — ok=false یعنی هنوز صبر لازم است (waitMs باقی‌مانده) */
export function slowModeGate(roomId: string): { ok: boolean; waitMs: number; secs: number } {
  const secs = getSlowMode();
  if (!secs) return { ok: true, waitMs: 0, secs: 0 };
  const waitMs = Math.max(0, getLastSent(roomId) + secs * 1000 - Date.now());
  return { ok: waitMs === 0, waitMs, secs };
}

/* ————— ۲) سخن روز کادر ————— */
export interface DailyMsg {
  text: string;
  ts: number;
  by: string;
}

export function getDailyMsg(): DailyMsg | null {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || typeof o.text !== 'string' || !o.text.trim()) return null;
    return { text: String(o.text).slice(0, DAILY_MAX), ts: typeof o.ts === 'number' ? o.ts : Date.now(), by: String(o.by || 'کادر') };
  } catch {
    return null;
  }
}

export function setDailyMsg(text: string, by: string): DailyMsg {
  const msg: DailyMsg = { text: (text || '').trim().slice(0, DAILY_MAX), ts: Date.now(), by: (by || 'کادر').trim() };
  try {
    if (!msg.text) localStorage.removeItem(DAILY_KEY);
    else localStorage.setItem(DAILY_KEY, JSON.stringify(msg));
  } catch { /* بی‌صدا */ }
  return msg;
}
