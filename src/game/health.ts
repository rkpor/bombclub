/* ————————————————— BombClub Health (سیستم سلامت/انرژی) —————————————————
   v35: every player gets a free daily top-up (default 10 — admin-editable).
   · Losing a match costs health: online −2 · offline −1 (admin-editable)
   · Leaving / abandoning a table costs the same as losing
   · Health is bought in the store (per-unit price in BombGold, admin-editable),
     granted by the admin to any player, and can arrive as a tournament prize.
   · With 0 health the player cannot enter a new match until the next refill
     tick or a purchase/grant — admin accounts bypass the gate for QA.
   v55: باتری شارژ — واحد بعدی با تایمر پر می‌شود (پیش‌فرض هر ۴۵ دقیقه یک واحد،
   پنل‌پذیر ۱۰ تا ۱۸۰ دقیقه). پایان هر مسابقه هم یک هزینهٔ ثابت دارد
   (healthCostFinish — پیش‌فرض ۱ واحد، شامل برد و مساوی).
   · lastTick = آخرین باری که شمارندهٔ تایمر جابه‌جا شد؛ در اولین اجرا فقط
     شمارنده صفر می‌شود و هیچ واحدی بی‌دلیل اهداء نمی‌شود (سازگار با ذخیرهٔ قدیمی).
———————————————————————————————————————————————————————————————————————— */

/** persisted health of the local (this-browser) player */
export interface HealthState {
  /** last day (YYYY-MM-DD) the daily refill ran for */
  day: string;
  /** current health units */
  health: number;
  /** v55: last timestamp the timed-refill counter moved (ms epoch) */
  lastTick?: number;
}

export const HEALTH_KEY = "bombclub-health-v1";

/** day key in the player's local timezone — same format as club.todayKey() */
export function healthDayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const clampInt = (v: unknown, fb: number): number => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : NaN;
  return Number.isFinite(n) && n >= 0 ? Math.min(9999, n) : fb;
};

export function loadHealth(): HealthState {
  try {
    const raw = localStorage.getItem(HEALTH_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<HealthState>;
      /* v55: ذخیرهٔ قدیمی lastTick ندارد — شمارنده از همین حالت شروع می‌شود و
         هیچ واحدی به‌صورت یک‌جا اهداء نمی‌شود تا گیت صفرِ ذخیرهٔ قدیمی حفظ بماند */
      const lastTick = typeof p.lastTick === "number" && isFinite(p.lastTick) && p.lastTick > 0 ? p.lastTick : Date.now();
      return { day: typeof p.day === "string" ? p.day : "", health: clampInt(p.health, 10), lastTick };
    }
  } catch {
    /* noop */
  }
  return { day: "", health: 10, lastTick: Date.now() };
}

export function saveHealth(s: HealthState) {
  try {
    localStorage.setItem(HEALTH_KEY, JSON.stringify(s));
  } catch {
    /* noop */
  }
}

/**
 * Daily free refill — runs once per calendar day: health tops up to at least
 * `freeDaily` (never below what the player already has, purchased extras stay).
 */
export function applyDailyRefill(s: HealthState, freeDaily: number): HealthState {
  const today = healthDayKey();
  if (s.day === today) return s;
  const free = clampInt(freeDaily, 10);
  return { day: today, health: Math.max(s.health, free), lastTick: s.lastTick ?? Date.now() };
}

/* ————— v55: باتری شارژ — پر شدن واحد بعدی با تایمر ————— */

/** پیش‌فرض بازهٔ پر شدن هر واحد باتری (دقیقه) — پنل‌پذیر ۱۰ تا ۱۸۰ */
export const HEALTH_REFILL_MIN_DEFAULT = 45;

export const clampRefillMin = (v: unknown): number => {
  const n = typeof v === "number" && Number.isFinite(v) ? Math.round(v) : NaN;
  return Number.isFinite(n) && n >= 10 && n <= 180 ? n : HEALTH_REFILL_MIN_DEFAULT;
};

/** میلی‌ثانیهٔ باقی‌مانده تا واحد بعدی باتری — صفر یعنی همین حالا واحد می‌رسد */
export function msToNextUnit(s: HealthState, intervalMin: number): number {
  const iv = clampRefillMin(intervalMin) * 60000;
  const last = typeof s.lastTick === "number" && s.lastTick > 0 ? s.lastTick : Date.now();
  return Math.max(0, last + iv - Date.now());
}

/**
 * v55: تایمر باتری — هر `intervalMin` دقیقه یک واحد (تا سقف `cap`) پر می‌شود.
 * در هر فراخوانی همهٔ واحد‌های سررسیده یک‌جا اهداء می‌شوند؛ وقتی باتری پر است
 * شمارنده مکث می‌کند تا شارژ خریداری‌شده هدر نرود.
 */
export function applyTimedRefill(s: HealthState, intervalMin: number, cap: number): { next: HealthState; gained: number } {
  const iv = clampRefillMin(intervalMin) * 60000;
  const capV = clampInt(cap, 10);
  const last = typeof s.lastTick === "number" && s.lastTick > 0 ? s.lastTick : Date.now();
  const now = Date.now();
  if (s.health >= capV) {
    /* باتری پر است — شمارنده مکث می‌کند */
    return s.lastTick === now ? { next: s, gained: 0 } : { next: { ...s, lastTick: now }, gained: 0 };
  }
  const units = Math.floor((now - last) / iv);
  if (units <= 0) return { next: s, gained: 0 };
  const gained = Math.min(units, capV - s.health);
  /* شمارنده فقط به اندازهٔ واحد‌های مصرف‌شده جلو می‌رود تا مازاد انتظار از بین نرود */
  const nextLast = last + gained * iv;
  return { next: { ...s, health: s.health + gained, lastTick: Math.min(nextLast, now) }, gained };
}

/** add health (purchase / admin grant / prize / random offline reward) */
export function addHealth(s: HealthState, n: number): HealthState {
  const v = clampInt(n, 0);
  if (v <= 0) return s;
  return { ...s, health: clampInt(s.health + v, 0), lastTick: s.lastTick ?? Date.now() };
}

/** pay health (loss / leaving a table) — never below zero; returns the new state and what was actually paid */
export function payHealth(s: HealthState, cost: number): { next: HealthState; paid: number } {
  const c = clampInt(cost, 0);
  if (c <= 0) return { next: s, paid: 0 };
  const paid = Math.min(s.health, c);
  return { next: { ...s, health: s.health - paid }, paid };
}
