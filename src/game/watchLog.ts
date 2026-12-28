/* ————————————————— v89 — دفتر نظارت پیام‌ها (Watch journal) —————————————————
   پشتیبانِ حالت GoD «چشم خدا»: یک آینهٔ بی‌صدا از همهٔ گفت‌وگوهای کلاب که
   «بدون دیده شدن» کار می‌کند — خواندنش هیچ نشان ناخوانده‌ای جابه‌جا نمی‌کند،
   هیچ توستی نمی‌فرستد و هیچ تغییری برای کاربران نمی‌سازد.

   پوشش:
   ۱) چت‌روم‌های باشگاه (اتاق اصلی + اتاق‌های ساختهٔ کادر) — از pushMsg صفحهٔ لابی
   ۲) پیام‌های شخصی (DM) و گروه‌های شخصی — از game/dms.ts
   ۳) پشتیبانی (بمبات → ناظر و Operator) — از game/support.ts
   ۴) تیکت رسمی مدیریت — از game/tickets.ts

   ذخیره: bombclub-watchlog-v1 — سقف ۴۰۰ ردیف (قدیمی‌ترین‌ها حذف می‌شوند).
———————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";

const KEY = "bombclub-watchlog-v1";
const MAX = 400;

export type WatchKind = "room" | "dm" | "group" | "support" | "ticket";

export interface WatchEntry {
  id: string;
  kind: WatchKind;
  /** شناسهٔ اتاق/گفت‌وگو */
  roomId: string;
  /** نام نمایشی اتاق — «چت روم باشگاه»، «پیام شخصی — فلان»، «گروه: فلان» */
  roomName: string;
  from: string;
  text: string;
  ts: number;
  /** پیام صوتی است (متن ندارد) */
  voice?: boolean;
}

const FALLBACK = (): { entries: WatchEntry[] } => ({ entries: [] });

const store = (() => {
  let state: { entries: WatchEntry[] } | null = null;
  let version = 0;
  const listeners = new Set<() => void>();
  const get = (): { entries: WatchEntry[] } => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as { entries?: WatchEntry[] }) : null;
      const clean: WatchEntry[] = [];
      if (parsed && Array.isArray(parsed.entries)) {
        for (const e of parsed.entries.slice(-MAX)) {
          if (!e || typeof e.from !== "string") continue;
          clean.push({
            id: typeof e.id === "string" ? e.id : `w${clean.length}`,
            kind: e.kind === "dm" || e.kind === "group" || e.kind === "support" || e.kind === "ticket" ? e.kind : "room",
            roomId: typeof e.roomId === "string" ? e.roomId.slice(0, 48) : "",
            roomName: typeof e.roomName === "string" ? e.roomName.slice(0, 60) : "",
            from: e.from.slice(0, 40),
            text: typeof e.text === "string" ? e.text.slice(0, 400) : "",
            ts: typeof e.ts === "number" && Number.isFinite(e.ts) ? e.ts : Date.now(),
            ...(e.voice === true ? { voice: true } : {}),
          });
        }
      }
      state = { entries: clean };
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: { entries: WatchEntry[] }): void => {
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

let seq = 0;

/** ثبت یک پیام در دفتر نظارت — کاملاً بی‌صدا */
export function watchRecord(entry: Omit<WatchEntry, "id">): void {
  const s = store.get();
  seq = (seq + 1) % 1e9;
  const row: WatchEntry = {
    id: `w-${Date.now().toString(36)}-${seq.toString(36)}`,
    kind: entry.kind,
    roomId: (entry.roomId || "").slice(0, 48),
    roomName: (entry.roomName || "").slice(0, 60),
    from: (entry.from || "").slice(0, 40),
    text: (entry.text || "").slice(0, 400),
    ts: entry.ts || Date.now(),
    ...(entry.voice ? { voice: true } : {}),
  };
  store.set({ entries: [...s.entries, row].slice(-MAX) });
}

export const watchEntries = (): WatchEntry[] => [...store.get().entries].sort((a, b) => b.ts - a.ts);

export const watchCount = (): number => store.get().entries.length;

export function watchClear(): void {
  store.set(FALLBACK());
}

export const watchVersion = (): number => store.version();

/** هوک React: دفتر نظارت زنده */
export function useWatchLog(): WatchEntry[] {
  useSyncExternalStore(store.subscribe, store.version, store.version);
  return watchEntries();
}

export const WATCH_KIND_LABEL: Record<WatchKind, { fa: string; en: string; color: string }> = {
  room: { fa: "چت‌روم", en: "Room", color: "#7dd3fc" },
  dm: { fa: "پیام شخصی", en: "DM", color: "#c4b5fd" },
  group: { fa: "گروه", en: "Group", color: "#86efac" },
  support: { fa: "پشتیبانی", en: "Support", color: "#fcd34d" },
  ticket: { fa: "تیکت رسمی", en: "Official", color: "#fda4af" },
};
