/* ————————————————— سامانهٔ امتیاز رپ (RAP — v44) —————————————————
   رپ = امتیاز رتبهٔ بازیکن (Rank Points) بمب کلاب.

   · هر برد آنلاین و آفلاین، به‌طور خودکار رپ می‌گیرد (نرخ‌ها از پنل
     مدیریت: rapPerWinOffline / rapPerWinOnline).
   · مدیریت می‌تواند به هر بازیکن رپ اهداء کند (کارت پنل + نوتیف).
   · رپ هر بازیکن در لِدِربرد رپ ماندگار است؛ رپ بازیکن همین دستگاه
     با کلید نامش ذخیره می‌شود تا کارت پروفایل زنده نشان دهد.
   · تیترهای رتبه: از «تازه‌کار» تا «اسطورهٔ بمب».
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";

export interface RapEntry {
  ts: number;
  amount: number;
  /** منبع رپ: برد آنلاین/آفلاین یا اهدای مدیریت */
  reason: string;
}

export interface RapAccount {
  rp: number;
  history: RapEntry[];
}

export interface RapState {
  /** نام بازیکن → حساب رپ */
  byName: Record<string, RapAccount>;
}

const KEY = "bombclub-rap-v1";
const HIST_MAX = 30;

const FALLBACK = (): RapState => ({ byName: {} });

const store = (() => {
  let state: RapState | null = null;
  const listeners = new Set<() => void>();
  const get = (): RapState => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as RapState) : null;
      state = parsed && typeof parsed === "object" && parsed.byName ? parsed : FALLBACK();
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: RapState) => {
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* noop */
    }
    listeners.forEach((l) => l());
  };
  return {
    get,
    set,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
})();

const accountOf = (s: RapState, name: string): RapAccount => {
  const k = (name || "").trim() || "بازیکن";
  return s.byName[k] ?? { rp: 0, history: [] };
};

/** افزودن رپ به یک بازیکن — مقدار مثبت اضافه می‌کند؛ نتیجهٔ کامل برمی‌گردد */
export function addRap(name: string, amount: number, reason: string): { rp: number; gained: number } {
  const gain = Math.round(amount);
  if (!isFinite(gain) || gain === 0) {
    return { rp: accountOf(store.get(), name).rp, gained: 0 };
  }
  const s = store.get();
  const acc = accountOf(s, name);
  const next: RapState = {
    byName: {
      ...s.byName,
      [accName(name)]: {
        rp: Math.max(0, acc.rp + gain),
        history: [{ ts: Date.now(), amount: gain, reason }, ...acc.history].slice(0, HIST_MAX),
      },
    },
  };
  store.set(next);
  return { rp: next.byName[accName(name)].rp, gained: gain };
}

const accName = (name: string) => (name || "").trim() || "بازیکن";

export const rapOf = (name: string): RapAccount => accountOf(store.get(), name);

/* ————— v65: مهاجرت نام — تغییر شناسهٔ بازی (Change ID) ————— */
export function renameRap(oldName: string, newName: string): void {
  const s = store.get();
  const from = accName(oldName);
  const to = accName(newName);
  const acc = s.byName[from];
  if (!acc || from === to) return;
  const byName = { ...s.byName };
  delete byName[from];
  /* اگر مقصد از قبل حساب داشت، رپ‌ها جمع می‌شوند */
  const prev = byName[to];
  byName[to] = prev
    ? {
        rp: prev.rp + acc.rp,
        history: [...acc.history, ...prev.history].slice(0, HIST_MAX),
      }
    : acc;
  store.set({ byName });
}

export function useRap(name: string): RapAccount {
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  return accountOf(state, name);
}

/* ————— تیترهای رتبهٔ رپ ————— */
export const RAP_TIERS: Array<{ min: number; label: string }> = [
  { min: 0, label: "تازه‌کار میدان" },
  { min: 100, label: "بازیکن جدی" },
  { min: 300, label: "حرفه‌ای کلاب" },
  { min: 700, label: "ستارهٔ میزها" },
  { min: 1200, label: "امپراتور رپ" },
  { min: 2000, label: "اسطورهٔ بمب" },
];

export const rapTierOf = (rp: number): string =>
  RAP_TIERS.reduce((acc, t) => (rp >= t.min ? t.label : acc), RAP_TIERS[0].label);

/** رتبهٔ یک بازیکن در لِدِربرد رپ (۱-مبنا؛ 0 اگر ثبت نشده) */
export function rapRankOf(name: string): { rank: number; total: number } {
  const s = store.get();
  const rows = Object.entries(s.byName)
    .map(([n, a]) => ({ n, rp: a.rp }))
    .filter((r) => r.rp > 0)
    .sort((a, b) => b.rp - a.rp);
  const k = accName(name);
  const idx = rows.findIndex((r) => r.n === k);
  return { rank: idx >= 0 ? idx + 1 : 0, total: rows.length };
}

/** فهرست لِدِربرد رپ — برای کارت پنل مدیریت */
export const rapLeaderboard = (): Array<{ name: string; rp: number }> =>
  Object.entries(store.get().byName)
    .map(([n, a]) => ({ name: n, rp: a.rp }))
    .filter((r) => r.rp > 0)
    .sort((a, b) => b.rp - a.rp)
    .slice(0, 10);
