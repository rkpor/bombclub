/* ————————————————— v89 — نوار پیام ناظران و مدیران (Mod ticker) —————————————————
   درخواست مالک: «یک نوار حرکتی بزاز برایه پیام ناظران و مدیران»
   ─────────────────────────────────────────────
   نوار حرکتی (marquee) بالای همهٔ صفحه‌های اصلی کلاب؛ پیام‌ها فقط از سمت
   ناظران و مدیریت (Owner/GM/Operator) ساخته می‌شوند و برای همهٔ بازیکنان
   به‌صورت متنِ در حال حرکت نمایش داده می‌شود. لمس نوار، فهرست کامل پیام‌های
   فعال را باز می‌کند.

   · هر پیام: متن + لحن (اطلاعیه/رویداد/هشدار/ViP) + نویسنده + عنوان رسمی
   · کلید خاموش/روشن کل نوار در پنل مدیریت (settings.tickerEnabled)
   · هر پیام هم مستقل روشن/خاموش می‌شود
   · ذخیره: bombclub-ticker-v1 با الگوی استور vip.ts (useSyncExternalStore)
———————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";

const KEY = "bombclub-ticker-v1";
const MAX_ITEMS = 24;
const TEXT_MAX = 180;

export type TickerTone = "info" | "event" | "warn" | "vip";

export interface TickerItem {
  id: string;
  text: string;
  tone: TickerTone;
  author: string;
  /** عنوان رسمی نویسنده — مالک / مدیر ارشد / ناظر / Operator */
  role: string;
  ts: number;
  active: boolean;
}

export interface TickerState {
  items: TickerItem[];
}

const FALLBACK = (): TickerState => ({ items: [] });

/* v92: هیچ پیام ساختگی‌ای ساخته نمی‌شود — نوار پیام فقط با پیام‌های واقعی
   کادر از پنل مدیریت (در حالت زنده از سرور) پر می‌شود. */
const seed = FALLBACK;

const store = (() => {
  let state: TickerState | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const get = (): TickerState => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as TickerState) : null;
      if (parsed && Array.isArray(parsed.items)) {
        const items: TickerItem[] = [];
        for (const it of parsed.items.slice(0, MAX_ITEMS)) {
          if (!it || typeof it.id !== "string" || typeof it.text !== "string") continue;
          items.push({
            id: it.id,
            text: String(it.text).slice(0, TEXT_MAX),
            tone: it.tone === "warn" || it.tone === "event" || it.tone === "vip" ? it.tone : "info",
            author: typeof it.author === "string" ? it.author.slice(0, 40) : "کادر کلاب",
            role: typeof it.role === "string" ? it.role.slice(0, 30) : "کادر",
            ts: typeof it.ts === "number" && Number.isFinite(it.ts) ? it.ts : Date.now(),
            active: it.active !== false,
          });
        }
        state = { items };
      } else {
        state = seed();
      }
    } catch {
      state = seed();
    }
    return state;
  };
  const set = (next: TickerState): void => {
    state = next;
    version++;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* حافظهٔ مسدود — نسخهٔ حافظه‌ای */
    }
    listeners.forEach((l) => l());
  };
  return {
    get,
    set,
    version: () => version,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
})();

const sanitizeText = (raw: string): string => (raw || "").replace(/\s+/g, " ").trim().slice(0, TEXT_MAX);

/** همهٔ پیام‌ها — برای پنل مدیریت */
export const tickerItems = (): TickerItem[] => store.get().items;

/** فقط پیام‌های فعال — برای نوار حرکتی بازیکنان */
export const activeTickerItems = (): TickerItem[] => store.get().items.filter((i) => i.active);

export function addTickerItem(input: { text: string; tone?: TickerTone; author?: string; role?: string }): TickerItem | null {
  const text = sanitizeText(input.text);
  if (!text) return null;
  const item: TickerItem = {
    id: `tk-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`,
    text,
    tone: input.tone ?? "info",
    author: (input.author || "کادر کلاب").slice(0, 40),
    role: (input.role || "کادر").slice(0, 30),
    ts: Date.now(),
    active: true,
  };
  const s = store.get();
  store.set({ items: [item, ...s.items].slice(0, MAX_ITEMS) });
  return item;
}

export function removeTickerItem(id: string): boolean {
  const s = store.get();
  if (!s.items.some((i) => i.id === id)) return false;
  store.set({ items: s.items.filter((i) => i.id !== id) });
  return true;
}

export function setTickerItemActive(id: string, active: boolean): boolean {
  const s = store.get();
  if (!s.items.some((i) => i.id === id)) return false;
  store.set({ items: s.items.map((i) => (i.id === id ? { ...i, active } : i)) });
  return true;
}

export function editTickerItem(id: string, text: string): boolean {
  const clean = sanitizeText(text);
  if (!clean) return false;
  const s = store.get();
  if (!s.items.some((i) => i.id === id)) return false;
  store.set({ items: s.items.map((i) => (i.id === id ? { ...i, text: clean } : i)) });
  return true;
}

/** پاک‌سازی کامل — ابزار مدیریت */
export function tickerResetAll(): void {
  store.set(FALLBACK());
}

export const tickerVersion = (): number => store.version();

/** هوک React: کل وضعیت نوار */
export function useTicker(): TickerState {
  useSyncExternalStore(store.subscribe, store.version, store.version);
  return store.get();
}

/** برچسب فارسی/انگلیسی لحن پیام */
export const TICKER_TONE_LABEL: Record<TickerTone, { fa: string; en: string; color: string }> = {
  info: { fa: "اطلاعیه", en: "Notice", color: "#7dd3fc" },
  event: { fa: "رویداد", en: "Event", color: "#86efac" },
  warn: { fa: "هشدار", en: "Warning", color: "#fda4af" },
  vip: { fa: "ViP", en: "ViP", color: "#fcd34d" },
};

/* ————— v92: همگام‌سازی نوار پیام با سرور واقعی —————
   پیام‌های واقعی کادر (مالک/ناظران) که روی سرور ثبت شده‌اند، وضعیت محلی نوار
   را جایگزین می‌کنند — در حالت آفلاین نوار فقط پیام‌های محلی پنل را نشان می‌دهد. */
export function syncTickerFromServer(
  items: Array<{ id: string; text: string; tone: string; author: string; role: string; ts: number; active?: boolean }>,
): void {
  if (!Array.isArray(items)) return;
  const clean = items
    .filter((i) => i && typeof i.text === 'string' && i.text.trim())
    .slice(0, MAX_ITEMS)
    .map((i) => ({
      id: String(i.id || `srv-${i.ts}`),
      text: String(i.text).slice(0, TEXT_MAX),
      tone: (['info', 'event', 'warn', 'vip'].includes(i.tone) ? i.tone : 'info') as TickerTone,
      author: String(i.author || 'کادر کلاب').slice(0, 40),
      role: String(i.role || 'کادر').slice(0, 30),
      ts: Number(i.ts) || Date.now(),
      active: i.active !== false,
    }));
  store.set({ items: clean });
}
