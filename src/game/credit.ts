/* ————————————————— سامانهٔ اعتبار بازیکن — Credit Score (v65) —————————————————
   درخواست کاربر: هر پروفایل یک «اعتبار» از ۰ تا ۱۱۰ دارد:
   · ورود روزانه: ۱ تا ۴ امتیاز (یک‌بار در هر روز)
   · هر warn کادر: ۱ امتیاز کم
   · ریپورت خروج از بازی آنلاین: ۵ امتیاز کم
   · خروج از ترنومنت در حین بازی: سیستم خودکار ۸ امتیاز کم می‌کند
   · ریپورت تأییدشدهٔ کادر: تا ۱۵ امتیاز کم
   · لایک بازیکن‌ها بعد از پایان بازی: ۱ امتیاز اضافه (یک لایک به هر بازیکن در روز)
   · پیشرفت صندوق گنجینه (هر بازیِ تمام‌شده): ۱ امتیاز
   · اگر اعتبار تا ۸۰ یا پایین‌تر افتاد: سیستم خودکار ۲ تا ۴ ساعت میوت و
     جلوگیری از شروع بازی جدید می‌کند.
   · ادمین می‌تواند به‌صورت دستی کم/زیاد کند.
   حساب هر بازیکن با کلید نامش ذخیره می‌شود — الگوی rap.ts (useSyncExternalStore).
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";

export const CREDIT_MAX = 110;
export const CREDIT_MUTE_AT = 80;
export const CREDIT_DAILY_MIN = 1;
export const CREDIT_DAILY_MAX = 4;

/* جریمه‌های استاندارد طبق قوانین کلاب */
export const CREDIT_COST = {
  warn: 1,
  leaveReport: 5,
  tournamentQuit: 8,
  reportMax: 15,
  like: 1,
  chest: 1,
} as const;

export type CreditKind =
  | "daily"
  | "warn"
  | "leave-report"
  | "report"
  | "tournament-quit"
  | "like"
  | "chest"
  | "admin"
  | "auto-mute";

export interface CreditEntry {
  ts: number;
  kind: CreditKind;
  /** تغییر امتیاز (مثبت/منفی) */
  delta: number;
  reason: string;
}

export interface CreditAccount {
  score: number;
  /** کلید روز آخرین پاداش ورود روزانه */
  day?: string;
  /** تعداد کل هشدارهای ثبت‌شده */
  warnings: number;
  /** لایک‌های دریافتی امروز: نام لایک‌کننده → کلید روز */
  likesFrom: Record<string, string>;
  /** پایان میوت خودکار (ms epoch) — ۰ یعنی بدون میوت */
  muteUntil: number;
  history: CreditEntry[];
}

export interface CreditState {
  byName: Record<string, CreditAccount>;
}

const KEY = "bombclub-credit-v1";
const HIST_MAX = 24;
const FALLBACK = (): CreditState => ({ byName: {} });

export const dayKeyOf = (at: number = Date.now()) => {
  const d = new Date(at);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const store = (() => {
  let state: CreditState | null = null;
  const listeners = new Set<() => void>();
  const get = (): CreditState => {
    if (state) return state;
    try {
      const raw = localStorage.getItem(KEY);
      const parsed = raw ? (JSON.parse(raw) as CreditState) : null;
      state = parsed && typeof parsed === "object" && parsed.byName ? parsed : FALLBACK();
    } catch {
      state = FALLBACK();
    }
    return state;
  };
  const set = (next: CreditState) => {
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* حافظهٔ مسدود — حالت درون‌حافظه */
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

const nameKey = (name: string) => (name || "").trim() || "بازیکن";

const accountOf = (s: CreditState, name: string): CreditAccount => {
  return (
    s.byName[nameKey(name)] ?? {
      score: CREDIT_MAX,
      day: undefined,
      warnings: 0,
      likesFrom: {},
      muteUntil: 0,
      history: [],
    }
  );
};

/** حساب زندهٔ اعتبار یک بازیکن — حساب تازه از سقف ۱۱۰ شروع می‌شود */
export const creditOf = (name: string): CreditAccount => accountOf(store.get(), name);

export function useCredit(name: string): CreditAccount {
  const state = useSyncExternalStore(store.subscribe, store.get, store.get);
  return accountOf(state, name);
}

const clamp = (v: number) => Math.max(0, Math.min(CREDIT_MAX, Math.round(v)));

function commit(name: string, mut: (acc: CreditAccount) => CreditAccount) {
  const s = store.get();
  const k = nameKey(name);
  const next: CreditState = { byName: { ...s.byName, [k]: mut(accountOf(s, name)) } };
  store.set(next);
}

/** هستهٔ تغییر امتیاز — با ثبت تاریخچه و برچسب نوع */
export function creditApply(name: string, delta: number, kind: CreditKind, reason: string): CreditAccount {
  const d = Math.round(delta);
  if (!isFinite(d) || d === 0) return creditOf(name);
  commit(name, (a) => ({
    ...a,
    score: clamp(a.score + d),
    warnings: a.warnings + (kind === "warn" ? 1 : 0),
    history: [{ ts: Date.now(), kind, delta: d, reason } as CreditEntry, ...a.history].slice(0, HIST_MAX),
  }));
  return creditOf(name);
}

/* ————— ۱) پاداش ورود روزانه: ۱ تا ۴ امتیاز، یک‌بار در روز ————— */
export function dailyLoginCredit(name: string): number {
  const acc = creditOf(name);
  const day = dayKeyOf();
  if (acc.day === day) return 0;
  const gain = CREDIT_DAILY_MIN + Math.floor(Math.random() * (CREDIT_DAILY_MAX - CREDIT_DAILY_MIN + 1));
  commit(name, (a) => ({
    ...a,
    score: clamp(a.score + gain),
    day,
    history: [{ ts: Date.now(), kind: "daily", delta: gain, reason: "پاداش ورود روزانه" } as CreditEntry, ...a.history].slice(0, HIST_MAX),
  }));
  return gain;
}

export const dailyLoginDone = (name: string): boolean => creditOf(name).day === dayKeyOf();

/* ————— ۲) هشدار کادر (warn): پیش‌فرض ۱ امتیاز کم — v66: کسر دلخواه هم ممکن است ————— */
export function creditWarn(name: string, reason: string, amount: number = CREDIT_COST.warn): CreditAccount {
  /* کسر دلخواه کادر — حداقل ۱ و حداکثر تا کل سقف اعتبار */
  const a = Math.max(1, Math.min(CREDIT_MAX, Math.round(Math.abs(amount || CREDIT_COST.warn))));
  return creditApply(name, -a, "warn", reason || "هشدار کادر");
}

/* ————— ۳) ریپورت خروج از بازی آنلاین: ۵ امتیاز کم ————— */
export function creditLeaveReport(name: string): CreditAccount {
  return creditApply(name, -CREDIT_COST.leaveReport, "leave-report", "ریپورت خروج از بازی آنلاین");
}

/* ————— ۴) خروج از ترنومنت در حین بازی: سیستم خودکار ۸ امتیاز کم می‌کند ————— */
export function creditTournamentQuit(name: string): CreditAccount {
  return creditApply(name, -CREDIT_COST.tournamentQuit, "tournament-quit", "خروج از ترنومنت در حین بازی");
}

/* ————— ۵) ریپورت تأییدشدهٔ کادر: تا ۱۵ امتیاز کم ————— */
export function creditReportPenalty(name: string, amount: number, reason: string): CreditAccount {
  const a = Math.max(1, Math.min(CREDIT_COST.reportMax, Math.round(Math.abs(amount))));
  return creditApply(name, -a, "report", reason || "ریپورت تأییدشده");
}

/* ————— ۶) لایک بعد از پایان بازی: ۱ امتیاز — یک لایک به هر بازیکن در روز ————— */
export function creditLike(from: string, to: string): { ok: boolean; score: number } {
  if ((from || "").trim().toLowerCase() === (to || "").trim().toLowerCase()) return { ok: false, score: creditOf(to).score };
  const acc = creditOf(to);
  const day = dayKeyOf();
  if (acc.likesFrom[nameKey(from)] === day) return { ok: false, score: acc.score };
  commit(to, (a) => ({
    ...a,
    score: clamp(a.score + CREDIT_COST.like),
    likesFrom: { ...a.likesFrom, [nameKey(from)]: day },
    history: [{ ts: Date.now(), kind: "like", delta: CREDIT_COST.like, reason: `لایک ${from} بعد از بازی` } as CreditEntry, ...a.history].slice(0, HIST_MAX),
  }));
  return { ok: true, score: creditOf(to).score };
}

export const likedToday = (from: string, to: string): boolean => creditOf(to).likesFrom[nameKey(from)] === dayKeyOf();

/* ————— ۷) پیشرفت صندوق گنجینه: هر بازیِ تمام‌شده ۱ امتیاز ————— */
export function creditChestProgress(name: string): void {
  creditApply(name, CREDIT_COST.chest, "chest", "پیشرفت صندوق گنجینه");
}

/* ————— ۸) تنظیم دستی ادمین ————— */
export function creditAdjust(name: string, delta: number, reason: string): CreditAccount {
  return creditApply(name, delta, "admin", reason || "تنظیم دستی مدیریت");
}

/* ————— ۹) میوت خودکار در ۸۰ یا پایین‌تر — ۲ تا ۴ ساعت ————— */
export interface CreditMute {
  active: boolean;
  until: number;
  remainingMs: number;
  /** آیا همین الان با این تغییر فعال شد؟ */
  fresh?: boolean;
}

export function maybeAutoMute(name: string): CreditMute {
  const acc = creditOf(name);
  const now = Date.now();
  if (acc.muteUntil > now) {
    return { active: true, until: acc.muteUntil, remainingMs: acc.muteUntil - now };
  }
  if (acc.score > CREDIT_MUTE_AT) return { active: false, until: 0, remainingMs: 0 };
  const hours = 2 + Math.random() * 2; /* ۲ تا ۴ ساعت */
  const until = now + Math.round(hours * 3600_000);
  commit(name, (a) => ({
    ...a,
    muteUntil: until,
    history: [
      { ts: now, kind: "auto-mute", delta: 0, reason: `میوت خودکار ${Math.round(hours * 10) / 10} ساعت — اعتبار ${a.score}` } as CreditEntry,
      ...a.history,
    ].slice(0, HIST_MAX),
  }));
  return { active: true, until, remainingMs: until - now, fresh: true };
}

export function creditMuteFor(name: string): CreditMute {
  const acc = creditOf(name);
  const now = Date.now();
  if (acc.muteUntil > now) return { active: true, until: acc.muteUntil, remainingMs: acc.muteUntil - now };
  return { active: false, until: 0, remainingMs: 0 };
}

/** آزادسازی دستی میوت توسط ادمین */
export function creditReleaseMute(name: string): void {
  commit(name, (a) => ({ ...a, muteUntil: 0 }));
}

/** با بالارفتن دوبارهٔ اعتبار بالای ۸۰، میوت خودکار قدیمی پاک می‌شود */
export function creditClearStaleMute(name: string): void {
  const acc = creditOf(name);
  if (acc.muteUntil > 0 && acc.score > CREDIT_MUTE_AT) commit(name, (a) => ({ ...a, muteUntil: 0 }));
}

/* ————— v82: آزادسازی همهٔ میوت‌های منقضی — کنش استودیو مدیریت ————— */
export function creditClearStaleMuteAll(): number {
  let n = 0;
  try {
    const raw = localStorage.getItem("bombclub-credit-v1");
    const parsed = raw ? (JSON.parse(raw) as { byName?: Record<string, { muteUntil?: number }> }) : null;
    const names = Object.keys(parsed?.byName ?? {});
    for (const name of names) {
      const acc = creditOf(name);
      if (acc.muteUntil > 0 && acc.muteUntil < Date.now()) {
        creditReleaseMute(name);
        n++;
      }
    }
  } catch {
    /* حافظهٔ مسدود */
  }
  return n;
}

/* ————— تیترهای اعتبار ————— */
export const CREDIT_TIERS: Array<{ max: number; label: string; fa: string; en: string; tone: "good" | "ok" | "warn" | "bad" }> = [
  { max: 110, label: "عالی", fa: "اعتبار عالی", en: "Excellent standing", tone: "good" },
  { max: 99, label: "خوب", fa: "اعتبار خوب", en: "Good standing", tone: "good" },
  { max: 89, label: "مراقب", fa: "نیاز به مراقبت", en: "Be careful", tone: "ok" },
  { max: 80, label: "در خطر", fa: "در آستانهٔ محدودیت", en: "Close to restriction", tone: "warn" },
  { max: -1, label: "محدود", fa: "محدودشده", en: "Restricted", tone: "bad" },
];

export function creditTierOf(score: number) {
  return CREDIT_TIERS.find((t) => score <= t.max) ?? CREDIT_TIERS[CREDIT_TIERS.length - 1];
}

/** فاصلهٔ زمانی به فارسی — برای شمارش معکوس میوت */
export function creditMuteRemaining(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} ساعت و ${m} دقیقه`;
  if (m > 0) return `${m} دقیقه`;
  return `${s} ثانیه`;
}

/* ————— ۱۰) مهاجرت نام (تغییر شناسهٔ بازی) —————
   اعتبار و لایک‌ها و هشدارها باید با شناسهٔ تازه همراه شوند. */
export function creditRename(oldName: string, newName: string): void {
  const s = store.get();
  const from = nameKey(oldName);
  const to = nameKey(newName);
  const acc = s.byName[from];
  if (!acc || from === to) return;
  const byName = { ...s.byName };
  delete byName[from];
  byName[to] = acc;
  /* لایک‌های ثبت‌شده توسط این بازیکن هم اسمشان عوض می‌شود */
  for (const [k, a] of Object.entries(byName)) {
    if (a.likesFrom[from]) {
      byName[k] = { ...a, likesFrom: { ...a.likesFrom, [to]: a.likesFrom[from] } };
      delete (byName[k] as CreditAccount).likesFrom[from];
    }
  }
  store.set({ byName });
}

export const CREDIT_LABEL = { fa: "اعتبار بازیکن", en: "Credit score" };
