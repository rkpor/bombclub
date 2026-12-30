/* ————————————————— BombClub Lucky Wheel (گردونهٔ شانس) —————————————————
   The classic wheel is back, professionally rebuilt:

   · 10 segments: 1 … 10 BombGold (هر برد گردونه بین ۱ تا ۱۰ بمب گلد)
   · ONE free spin per day (per browser) — extra spins need the admin test mode
   · مقصد جایزه را مدیر تعیین می‌کند (پنل مدیریت):
       gold  → بمب گلد مستقیم به کیف بازیکن
       chest → واریز همان مبلغ به صندوقچهٔ جایزهٔ تورنومنت
   · اگر حالت صندوقچه باشد ولی تورنومنتی فعال نباشد، جایزه به کیف بازیکن
     برمی‌گردد و در لاگ مدیر ثبت می‌شود.
———————————————————————————————————————————————————————————— */

export const WHEEL_SEGMENTS: number[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export interface WheelState {
  day: string;
  /** epoch ms of today's spin (0 = not spun today) */
  lastSpin: number;
  /** today's wins (BombGold), newest first — max 12 */
  history: Array<{ v: number; to: "gold" | "chest"; ts: number }>;
}

const KEY = "bombclub-wheel-v1";

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function loadWheel(): WheelState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<WheelState>;
      if (p.day === todayKey()) {
        return {
          day: p.day,
          lastSpin: typeof p.lastSpin === "number" ? p.lastSpin : 0,
          history: Array.isArray(p.history) ? p.history.slice(0, 12) : [],
        };
      }
    }
  } catch {
    /* noop */
  }
  return { day: todayKey(), lastSpin: 0, history: [] };
}

export function saveWheel(w: WheelState) {
  try {
    localStorage.setItem(KEY, JSON.stringify(w));
  } catch {
    /* noop */
  }
}

export const spunToday = (w: WheelState): boolean => !!w.lastSpin;

/** the winning segment index (uniform 0..9) */
export const spinIndex = (): number => Math.floor(Math.random() * WHEEL_SEGMENTS.length);

/**
 * Final wheel rotation (deg) that lands the pointer on `idx`.
 * The wheel is drawn with segment 0 centred at the top under a top pointer;
 * each segment spans 36° and its centre sits at idx*36, so a clockwise spin
 * must rotate 360 - idx*36 (plus six full turns for a dramatic spin).
 */
export const rotationFor = (idx: number): number => 360 * 6 + ((360 - idx * 36) % 360);
