/**
 * v82 — سامانهٔ حساب ViP باشگاه بمب — «فقط و فقط ادمین می‌تواند کاربر را VIP کند»
 * ─────────────────────────────────────────────
 * درخواست کاربر:
 *  · اکانت VIP فقط با اعطای مستقیم مدیریت کلاب ساخته می‌شود (grantVip)
 *  · امکان «خرید» VIP در فروشگاه هست، اما در پنل ادمین باز/بسته می‌شود (settings.vipShopOpen)
 *  · فروشگاه ویژهٔ ViP فقط و فقط برای دارندهٔ اکانت VIP دیده می‌شود
 *  · پروفایل حرفه‌ای VIP: رنک VIP + آیکون‌های ویژه
 *
 * الگوی ذخیره: name-keyed مثل credit/rap/gamerank — با مهاجرت نام (renameVip)
 * هم‌گام با Change ID. خرید موفق از فروشگاه هم از همین مسیر grantVip ثبت می‌شود
 * (منبع خرید در رکورد ذخیره می‌شود تا پنل ادمین ببیند).
 */
import { useSyncExternalStore } from "react";

const KEY = "bombclub-vip-v1";

export interface VipRecord {
  /** زمان اعطا/خرید */
  since: number;
  /** «admin» = اعطای مستقیم مدیریت، «shop» = خرید از فروشگاه (با باز بودن گیت ادمین) */
  source: "admin" | "shop";
  /** چه کسی اعطا کرده — نام حساب ادمین */
  by?: string;
}

export interface VipState {
  byName: Record<string, VipRecord>;
}

const FALLBACK = (): VipState => ({ byName: {} });

const sanitizeRecord = (v: unknown): VipRecord | null => {
  const o = (v && typeof v === "object" ? v : {}) as Partial<VipRecord>;
  if (typeof o.since !== "number" || !Number.isFinite(o.since)) return null;
  return {
    since: o.since,
    source: o.source === "shop" ? "shop" : "admin",
    by: typeof o.by === "string" ? o.by.slice(0, 40) : undefined,
  };
};

const store = (() => {
  let state: VipState | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const get = (): VipState => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as VipState) : null;
      const clean: VipState = { byName: {} };
      if (parsed && typeof parsed === "object" && parsed.byName && typeof parsed.byName === "object") {
        for (const [n, rec] of Object.entries(parsed.byName)) {
          const r = sanitizeRecord(rec);
          if (r) clean.byName[n] = r;
        }
      }
      state = clean;
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: VipState): void => {
    state = next;
    version++;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* noop — حافظهٔ مسدود */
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

const cleanName = (name: string): string => (name || "").trim() || "بازیکن";

/** آیا این بازیکن VIP است؟ */
export const isVip = (name: string): boolean => !!store.get().byName[cleanName(name)];

/** رکورد VIP یک بازیکن (یا null) */
export const vipOf = (name: string): VipRecord | null => store.get().byName[cleanName(name)] ?? null;

/** فهرست همهٔ اعضای VIP — برای پنل ادمین */
export const vipMembers = (): Array<{ name: string; rec: VipRecord }> =>
  Object.entries(store.get().byName)
    .map(([name, rec]) => ({ name, rec }))
    .sort((a, b) => a.rec.since - b.rec.since);

/** v82 قلب قانون: اعطای VIP — فقط از پنل مدیریت یا خرید رسمی فروشگاه فراخوانی شود */
export function grantVip(name: string, by: string, source: "admin" | "shop" = "admin"): VipRecord {
  const k = cleanName(name);
  const rec: VipRecord = { since: Date.now(), source, by: by || undefined };
  const s = store.get();
  store.set({ byName: { ...s.byName, [k]: rec } });
  return rec;
}

/** سلب VIP — فقط پنل مدیریت */
export function revokeVip(name: string): boolean {
  const k = cleanName(name);
  const s = store.get();
  if (!s.byName[k]) return false;
  const byName = { ...s.byName };
  delete byName[k];
  store.set({ byName });
  return true;
}

/** مهاجرت نام هم‌گام با Change ID */
export function renameVip(oldName: string, newName: string): void {
  const from = cleanName(oldName);
  const to = cleanName(newName);
  const s = store.get();
  const rec = s.byName[from];
  if (!rec || from === to) return;
  const byName = { ...s.byName };
  delete byName[from];
  byName[to] = rec;
  store.set({ byName });
}

/** پاک‌سازی کامل — فقط ابزار مدیریت */
export function vipResetAll(): void {
  store.set(FALLBACK());
}

/** نسخهٔ داده — برای بازرندر زنده */
export const vipVersion = (): number => store.version();

/** هوک React: عضویت VIP زنده */
export function useVip(name: string): VipRecord | null {
  useSyncExternalStore(store.subscribe, store.version, store.version);
  return vipOf(name);
}

/** هوک React: فقط تازگی داده (بدون رکورد) */
export function useVipVersion(): number {
  return useSyncExternalStore(store.subscribe, store.version, store.version);
}
