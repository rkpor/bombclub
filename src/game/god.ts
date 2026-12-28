/* ————————————————— v89 — حالت GoD «چشم خدا» — فقط مالک —————————————————
   درخواست مالک: «یک حالت GoD برایه فقط مدیر بزاز چشم خدا ک به تمامی قسمت ها
   دسترسی داشته باشه بدون هیچ پرداختی یا کاری hide باشه نظارت کامل‌ برویه بازی
   ها و تمامی قسمت ها برایه نظارت کلی سیستم دسترسی کامل ب پیامها ناظران و گروه
   ها بدون دیده شدن»
   ─────────────────────────────────────────────
   قواعد طراحی:
   · فقط حساب مالک (adminRole === 'owner') می‌تواند GoD را روشن/خاموش کند؛
     کلید از پنل مدیریت — کارت مخفی «GoD · چشم خدا» — باز می‌شود و برای
     بازیکنان و حتی سایر حساب‌های کادر کاملاً نامرئی است.
   · وقتی روشن است: هیچ هزینه‌ای (بمب گلد، باتری، اعتبار، VIP) سر راه مالک
     نیست؛ همهٔ بخش‌ها، اتاق‌ها، میزها و بازی‌ها باز است.
   · نظارت بدون دیده شدن: کنسول «چشم خدا» همهٔ پیام‌های چت‌روم‌ها، پیام‌های
     شخصی، گروه‌های شخصی، پشتیبانی و تیکت‌های رسمی را از دفتر نظارت می‌خواند —
     خواندن هیچ نشان ناخوانده‌ای جابه‌جا نمی‌کند و هیچ اثری برای بقیه ندارد.
   · یک گوی کوچک چشم برای خودِ مالک روی صفحه می‌آید تا کنسول را باز کند؛
     برای هیچ‌کس دیگری نمایش داده نمی‌شود.
———————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";

const KEY = "bombclub-god-v1";

export interface GodState {
  /** چشم خدا فعال است؟ (فقط مالک می‌تواند تغییر دهد) */
  on: boolean;
  /** زمان آخرین روشن‌شدن */
  since: number;
  /** دفتر کنش‌های GoD خودِ مالک — حسابرسی شخصی */
  journal: Array<{ id: string; ts: number; text: string }>;
}

const FALLBACK = (): GodState => ({ on: false, since: 0, journal: [] });

const store = (() => {
  let state: GodState | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const get = (): GodState => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as GodState) : null;
      if (parsed && typeof parsed === "object") {
        state = {
          on: parsed.on === true,
          since: typeof parsed.since === "number" && Number.isFinite(parsed.since) ? parsed.since : 0,
          journal: Array.isArray(parsed.journal)
            ? parsed.journal
                .filter((j) => j && typeof j.ts === "number" && typeof j.text === "string")
                .slice(-30)
                .map((j, i) => ({ id: typeof j.id === "string" ? j.id : `gj${i}`, ts: j.ts, text: String(j.text).slice(0, 120) }))
            : [],
        };
      } else {
        state = FALLBACK();
      }
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: GodState): void => {
    state = next;
    version++;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* حافظهٔ مسدود */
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

/** آیا چشم خدا الان فعال است؟ (همیشه همراه چک مالک در فراخوانی‌های UI استفاده شود) */
export const godOn = (): boolean => store.get().on;

export const godState = (): GodState => store.get();

/** روشن/خاموش کردن — فقط از کارت مالک در پنل مدیریت صدا زده شود */
export function godSet(on: boolean, by: string): void {
  const s = store.get();
  const journal = [...s.journal, { id: `gj-${Date.now().toString(36)}`, ts: Date.now(), text: `${on ? "فعال" : "غیرفعال"} شد — ${by || "مالک"}` }].slice(-30);
  store.set({ on, since: on ? Date.now() : s.since, journal });
}

/** ثبت کنش در دفتر شخصی مالک */
export function godLog(text: string): void {
  const s = store.get();
  store.set({ ...s, journal: [...s.journal, { id: `gj-${Date.now().toString(36)}${Math.floor(Math.random() * 1e3).toString(36)}`, ts: Date.now(), text: text.slice(0, 120) }].slice(-30) });
}

export const godVersion = (): number => store.version();

/** هوک React: وضعیت زندهٔ GoD */
export function useGod(): GodState {
  useSyncExternalStore(store.subscribe, store.version, store.version);
  return store.get();
}
