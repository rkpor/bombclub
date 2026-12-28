/* ————————————————— ریپورت بازیکن — Player Reports (v65) —————————————————
   درخواست کاربر: گزینهٔ ریپورت کاربر فعال شود و در تب کادر/پنل مدیریت ظاهر شود.
   · هر بازیکن می‌تواند بازیکن دیگری را با دلیل مشخص ریپورت کند
     (فحاشی / خروج از بازی آنلاین / تقلب / رفتار نامناسب / سایر).
   · وقتی حریف آنلاین وسط بازی خارج می‌شود، سیستم خودکار یک ریپورت
     «خروج از بازی آنلاین» ثبت می‌کند و ۵ اعتبار از او کم می‌شود.
   · ریپورت‌ها در تب چت پنل مدیریت با ابزار هشدار/میوت/بن/بایگانی مدیریت می‌شوند.
   الگوی ذخیره: useSyncExternalStore + localStorage (مثل rap.ts).
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";
import { dayKeyOf } from "./credit";

export type PlayerReportReason = "swear" | "leave" | "cheat" | "toxic" | "other";

export interface PlayerReport {
  id: string;
  /** گزارش‌دهنده — «سیستم» یعنی ریپورت خودکار خروج از بازی */
  from: string;
  target: string;
  reason: PlayerReportReason;
  note?: string;
  ts: number;
  status: "new" | "reviewed" | "dismissed";
  /** جریمهٔ اعتباری اعمال‌شده توسط کادر */
  penalty?: number;
}

export const REPORT_REASONS: Array<{ id: PlayerReportReason; fa: string; en: string; icon: string }> = [
  { id: "swear", fa: "فحاشی و توهین", en: "Swearing / insults", icon: "🤬" },
  { id: "leave", fa: "خروج از بازی آنلاین", en: "Left an online game", icon: "🚪" },
  { id: "cheat", fa: "تقلب در بازی", en: "Cheating", icon: "🎭" },
  { id: "toxic", fa: "رفتار نامناسب", en: "Toxic behavior", icon: "⚠️" },
  { id: "other", fa: "سایر", en: "Other", icon: "📝" },
];

export const reportReasonLabel = (r: PlayerReportReason, fa: boolean): string => {
  const hit = REPORT_REASONS.find((x) => x.id === r);
  return hit ? (fa ? hit.fa : hit.en) : r;
};

const KEY = "bombclub-preports-v1";
const MAX = 60;
const FALLBACK = (): PlayerReport[] => [];

const store = (() => {
  let state: PlayerReport[] | null = null;
  const listeners = new Set<() => void>();
  const get = (): PlayerReport[] => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as PlayerReport[]) : null;
      state = Array.isArray(parsed) ? parsed : FALLBACK();
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: PlayerReport[]) => {
    state = next.slice(0, MAX);
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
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

const sameName = (a: string, b: string) => (a || "").trim().toLowerCase() === (b || "").trim().toLowerCase();

/** ثبت ریپورت — هر گزارش‌دهنده به‌ازای هر هدف و هر دلیل فقط یک‌بار در روز */
export function filePlayerReport(input: { from: string; target: string; reason: PlayerReportReason; note?: string }): { ok: boolean; dup: boolean } {
  const from = (input.from || "").trim();
  const target = (input.target || "").trim();
  if (!target || !from || sameName(from, target)) return { ok: false, dup: false };
  const list = store.get();
  const day = dayKeyOf();
  const dup = list.some(
    (r) => sameName(r.from, from) && sameName(r.target, target) && r.reason === input.reason && dayKeyOf(r.ts) === day,
  );
  if (dup) return { ok: false, dup: true };
  store.set([
    {
      id: `pr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      from,
      target,
      reason: input.reason,
      note: input.note?.trim() || undefined,
      ts: Date.now(),
      status: "new",
    },
    ...list,
  ]);
  return { ok: true, dup: false };
}

/** ریپورت خودکار سیستم (خروج حریف از بازی آنلاین) — بدون محدودیت روزانه */
export function fileSystemReport(target: string, note?: string): void {
  const target2 = (target || "").trim();
  if (!target2) return;
  store.set([
    {
      id: `pr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      from: "سیستم",
      target: target2,
      reason: "leave",
      note: note?.trim() || undefined,
      ts: Date.now(),
      status: "new",
    },
    ...store.get(),
  ]);
}

export function usePlayerReports(): PlayerReport[] {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}

export const loadPlayerReports = (): PlayerReport[] => store.get();

export function setReportStatus(id: string, status: PlayerReport["status"], penalty?: number): void {
  store.set(store.get().map((r) => (r.id === id ? { ...r, status, penalty } : r)));
}

export function deletePlayerReport(id: string): void {
  store.set(store.get().filter((r) => r.id !== id));
}

export const newReportsCount = (): number => store.get().filter((r) => r.status === "new").length;
