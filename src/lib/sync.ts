/* ————————————————— BombClub live sync (v96) —————————————————
   هستهٔ «دیتابیس واقعی + اعمال فوری روی کاربر»:
   · هر تغییر اقتصادی محلی (برد بازی، صندوق، خرید، XP و …) به‌صورت delta
     روی POST /api/economy به دیتابیس دائمی سرور اعمال می‌شود؛ هنگام آفلاین
     در pending می‌ماند و با اولین اتصال خودکار پُست می‌شود.
   · SSE ‎/api/events?t=…‎ — هر تغییر روی سرور (اهدای XP/گلد از پنل، تأیید رسید،
     پیام چت و …) بلافاصله push می‌شود؛ کلاینت همان لحظه bootstrap می‌کشد و
     بدون ریلود دستی همه‌چیز درجا به‌روز می‌شود.
   · نسخهٔ تازهٔ سرور → یک‌بار location.reload خودکار («ریلود اتوماتیک درجا») */
import { api, apiState, ApiError } from './api';

export interface EconomyDelta {
  coins?: number;
  xp?: number;
  scores?: Record<string, { rating?: number; best?: number; wins?: number; losses?: number; plays?: number }>;
}

type SyncListener = (rev: number) => void;

const RELOAD_KEY = 'bombclub-reloaded-for';

let pending: EconomyDelta = {};
let flushTimer: number | null = null;
let flushing = false;
let bootVersion = '';
let lastRev = 0;
let es: EventSource | null = null;
let esConnected = false;
const listeners = new Set<SyncListener>();

/* محافظ ضدحلقه: وقتی مقدارها از سرور اعمال می‌شوند، watcher نباید همان را دوباره پُست کند */
let guard: { coins: number; xp: number } | null = null;

/** مقدارهای تازه‌رسیده از سرور را علامت بزن تا watcher دلتا را پُش نکند */
export function markServerApply(coins: number, xp: number) {
  guard = { coins, xp };
}

/** watcher این را مصرف می‌کند: اگر وضعیت فعلی دقیقاً همان اعمالِ سرور است، دلتا صفر است */
export function consumeServerGuard(coins: number, xp: number): boolean {
  if (guard && guard.coins === coins && guard.xp === xp) {
    guard = null;
    return true;
  }
  return false;
}

function queueFlush() {
  if (flushTimer !== null) return;
  flushTimer = window.setTimeout(() => {
    flushTimer = null;
    void flushPending();
  }, 1200);
}

/** پُست دلتاهای انباشته به سرور — در خطا دلتاها برای تلاش بعدی می‌مانند */
async function flushPending(): Promise<void> {
  if (flushing || !apiState.token) return;
  const payload = pending;
  const hasCoins = typeof payload.coins === 'number' && payload.coins !== 0;
  const hasXp = typeof payload.xp === 'number' && payload.xp !== 0;
  const hasScores = payload.scores && Object.keys(payload.scores).length > 0;
  if (!hasCoins && !hasXp && !hasScores) return;
  flushing = true;
  pending = {};
  try {
    const res = await api.economy(payload);
    lastRev = res.rev || lastRev;
    /* مقدارهای واقعی سرور (شامل همین دلتا) — استور با markServerApply اعمال می‌کند */
    onEconomyApplied?.(res.me);
  } catch (e) {
    /* دلتا برمی‌گردد به صف */
    pending.coins = (payload.coins || 0) + (pending.coins || 0);
    pending.xp = (payload.xp || 0) + (pending.xp || 0);
    if (payload.scores) pending.scores = payload.scores;
    if (e instanceof ApiError && e.offline) {
      /* آفلاین — بی‌خود تایمر نمی‌چرخانیم؛ با اولین bootstrap موفق kickEconomyFlush صدا می‌شود */
      return;
    }
    /* خطای دیگر (۴۲۹ و …) — تلاش دوباره با مکث بیشتر */
    if (flushTimer === null) flushTimer = window.setTimeout(() => { flushTimer = null; void flushPending(); }, 4000);
  } finally {
    flushing = false;
  }
}

/** فوری‌سازی flush — بعد از bootstrap موفق (برگشتن اتصال) صدا زده می‌شود */
export function kickEconomyFlush() {
  if (flushTimer !== null) {
    window.clearTimeout(flushTimer);
    flushTimer = null;
  }
  void flushPending();
}

/** بازخوانی اعمال‌شده‌ها — استور این را ست می‌کند تا مقدارهای سرور authoritative شوند */
let onEconomyApplied: ((me: import('./api').ApiMe) => void) | null = null;
export function setEconomyAppliedHandler(fn: ((me: import('./api').ApiMe) => void) | null) {
  onEconomyApplied = fn;
}

/** ثبت دلتای محلی — همیشه امن: آفلاین در pending می‌ماند، آنلاین با تأخیر کوتاه پُست می‌شود */
export function noteEconomyDelta(delta: EconomyDelta) {
  if (delta.coins) pending.coins = Math.round(((pending.coins || 0) + delta.coins) * 100) / 100;
  if (delta.xp) pending.xp = (pending.xp || 0) + delta.xp;
  if (delta.scores) {
    pending.scores = pending.scores || {};
    for (const [g, p] of Object.entries(delta.scores)) {
      const cur = (pending.scores[g] ||= {});
      cur.rating = p.rating !== undefined ? Math.max(cur.rating || 0, p.rating) : cur.rating;
      cur.best = p.best !== undefined ? Math.max(cur.best || 0, p.best) : cur.best;
      cur.wins = (cur.wins || 0) + (p.wins || 0);
      cur.losses = (cur.losses || 0) + (p.losses || 0);
      cur.plays = (cur.plays || 0) + (p.plays || 0);
    }
  }
  queueFlush();
}

/* ————— نسخهٔ سرور + ریلود اتوماتیک ————— */
export function noteBootVersion(v: string) {
  bootVersion = v || '';
}

/** نسخهٔ گزارش‌شدهٔ سرور (bootstrap/SSE) — اگر با نسخهٔ بوت فرق کند، یک‌بار ریلود می‌شود */
export function noteServerVersion(v: string): boolean {
  const nv = String(v || '').trim();
  if (!nv || !bootVersion || nv === bootVersion) return false;
  try {
    if (sessionStorage.getItem(`${RELOAD_KEY}:${nv}`)) return false;
    sessionStorage.setItem(`${RELOAD_KEY}:${nv}`, '1');
  } catch {
    /* حافظهٔ مسدود — بدون گارد ریلود می‌کنیم ولی فقط یک‌بار در همین تیک */
  }
  return true;
}

/* ————— SSE ————— */
export function subscribeSync(fn: SyncListener): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

function dispatch(rev: number) {
  lastRev = rev || lastRev;
  listeners.forEach((l) => {
    try { l(lastRev); } catch { /* شنوندهٔ خراب بقیه را نمی‌شکند */ }
  });
  /* رویداد سراسری برای صفحه‌هایی که سابسکرایب مستقیم ندارند (مثل چت زندهٔ Live) */
  try { window.dispatchEvent(new CustomEvent('bombclub-sync', { detail: { rev: lastRev } })); } catch { /* noop */ }
}

export const sseState = {
  get connected() {
    return esConnected;
  },
};

/** اتصال SSE نشست فعلی — در قطعی خودش وصل می‌شود (retry در سرور: ۳ ثانیه)
 *  v97: force — بعد از بازیابی خودکار نشست، استریم قدیمی با توکن مُرده بسته و با توکن تازه ساخته می‌شود */
export function connectSSE(token: string, opts?: { force?: boolean }) {
  if (!token || typeof EventSource === 'undefined') return;
  if (es) {
    if (esConnected && !opts?.force) return;
    es.close();
    es = null;
  }
  esConnected = false;
  try {
    es = new EventSource(`/api/events?t=${encodeURIComponent(token)}`);
  } catch {
    es = null;
    return;
  }
  es.onopen = () => {
    esConnected = true;
  };
  es.onmessage = (ev) => {
    try {
      const data = JSON.parse(String(ev.data || '{}'));
      if (data.t === 'hello') {
        esConnected = true;
        if (noteServerVersion(String(data.version || ''))) dispatch(data.rev || lastRev);
      } else if (data.t === 'sync') {
        dispatch(data.rev || 0);
      }
    } catch {
      /* payload خراب — نادیده */
    }
  };
  es.onerror = () => {
    esConnected = false;
    /* EventSource خودش دوباره وصل می‌شود؛ اگر بستنش لازم شد این‌جا مدیریت می‌شود */
  };
}

export function disconnectSSE() {
  try { es?.close(); } catch { /* noop */ }
  es = null;
  esConnected = false;
}

/** v96: ناهمگامی نسخه یا rev — استور بعد از هر bootstrap صدا می‌زند */
export function noteServerRev(rev: number) {
  if (Number.isFinite(rev) && rev > 0) lastRev = rev;
}

export function currentRev(): number {
  return lastRev;
}
