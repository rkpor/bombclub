/* ————————————————— چت GM (v47) —————————————————
   گفت‌وگوی دوطرفهٔ کادر مدیریت با بازیکن، از دل پروفایل شخصی:
   در پروفایل هر بازیکن یک آیکون بنفش «GM» هست که صفحهٔ گفت‌وگوی GM را باز می‌کند.
   پیام‌های کادر با یکی از سه عنوان رسمی ارسال می‌شود و کادرِ هر عنوان رنگ خودش را دارد:
     Owner → طلایی · GM → بنفش · Operator → آبی
   قواعد ارسال از سمت کادر (بر اساس سطح حساب مدیریتی):
     مالک (owner)        → هر سه عنوان
     مدیر ارشد (manager) → GM و Operator
     ناظر (moderator)    → فقط GM
     صندوق‌دار (cashier) → فقط Operator
   نام نمایشی هر عنوان از پنل مدیریت (تب تنظیمات) قابل تغییر است و بازیکن
   در هر دو سو می‌تواند بنویسد — این چت دوطرفه است.
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";
import type { AdminRole } from "./access";

/** سه عنوان رسمی کادر در چت GM — هر کدام با کادر رنگی متفاوت */
export type GmIdentity = "owner" | "gm" | "operator";

export const GM_IDENTITIES: GmIdentity[] = ["owner", "gm", "operator"];

export interface GmMsg {
  id: string;
  /** staff = پیام کادر مدیریت · player = پیام خود بازیکن */
  side: "staff" | "player";
  /** عنوان رسمی فرستنده — فقط برای پیام‌های کادر */
  identity: GmIdentity | null;
  /** نام واقعی حساب فرستنده (مدیر/ناظر/بازیکن) */
  from: string;
  text: string;
  ts: number;
}

export interface GmThread {
  /** `gm-<name>` */
  id: string;
  /** نام نمایشی بازیکن مقصد */
  player: string;
  messages: GmMsg[];
  /** پیام‌های ناخواندهٔ بازیکن از کادر — با باز کردن آیکون GM صفر می‌شود */
  unread: number;
  updatedAt: number;
}

const KEY = "bombclub-gmchat-v1";
const MAX_THREADS = 24;
const MSG_CAP = 80;

let state: GmThread[] | null = null;
const listeners = new Set<() => void>();

const str = (v: unknown, fb = ""): string => (typeof v === "string" ? v : v == null ? fb : String(v));
const num = (v: unknown, fb = 0): number => (typeof v === "number" && isFinite(v) && v >= 0 ? v : fb);

/** v47: هر ورودی حافظه پیش از رسیدن به UI پاک‌سازی می‌شود —
 *  دادهٔ خراب یا دست‌کاری‌شده در localStorage هرگز چت GM را نمی‌کند و پنل را نمی‌بندد */
const sanitizeMsg = (m: unknown, i: number): GmMsg | null => {
  if (!m || typeof m !== "object") return null;
  const o = m as Record<string, unknown>;
  const side = o.side === "player" ? "player" : "staff";
  const idRaw = typeof o.identity === "string" ? (o.identity as GmIdentity) : null;
  const identity = side === "staff" ? (idRaw && GM_IDENTITIES.includes(idRaw) ? idRaw : "gm") : null;
  return {
    id: str(o.id, `gm-fix-${i}-${Math.random().toString(36).slice(2, 6)}`),
    side,
    identity,
    from: str(o.from, side === "player" ? "بازیکن" : "کادر مدیریت"),
    text: str(o.text),
    ts: num(o.ts, Date.now()),
  };
};

const sanitizeThread = (x: unknown): GmThread | null => {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const msgsRaw = Array.isArray(o.messages) ? o.messages : [];
  const messages = msgsRaw.map(sanitizeMsg).filter((m): m is GmMsg => m !== null);
  return {
    id: str(o.id, `gm-fix-${Math.random().toString(36).slice(2, 8)}`),
    player: str(o.player, "بازیکن"),
    messages,
    unread: Math.max(0, Math.round(num(o.unread))),
    updatedAt: num(o.updatedAt, Date.now()),
  };
};

const get = (): GmThread[] => {
  if (state !== null) return state;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown[]) : null;
    const list = Array.isArray(parsed) ? parsed.slice(0, MAX_THREADS).map(sanitizeThread).filter((t): t is GmThread => t !== null) : [];
    state = list;
    /* ترمیم خودکار — نسخهٔ پاک‌سازی‌شده در حافظه بازنویسی می‌شود تا دستگاه کاربر هم خودش را ترمیم کند */
    const clean = JSON.stringify(list.slice(0, MAX_THREADS));
    if (raw !== clean) {
      try {
        localStorage.setItem(KEY, clean);
      } catch {
        /* noop */
      }
    }
  } catch {
    state = [];
    try {
      localStorage.setItem(KEY, "[]");
    } catch {
      /* noop */
    }
  }
  return state;
};

const set = (next: GmThread[]) => {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX_THREADS)));
  } catch {
    /* noop */
  }
  listeners.forEach((l) => l());
};

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useGmThreads(): GmThread[] {
  const list = useSyncExternalStore(subscribe, get, get);
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

const norm = (n: string) => (n || "").trim().toLowerCase();
export const gmIdOf = (name: string) => `gm-${norm(name).slice(0, 24) || "player"}`;

/** گفت‌وگوی GM یک بازیکن — اگر هنوز گفت‌وگو نبوده، رشتهٔ خالی موقت برمی‌گردد */
export function gmThreadFor(name: string): GmThread {
  const id = gmIdOf(name);
  return get().find((t) => t.id === id) ?? { id, player: (name || "").trim().slice(0, 24) || "بازیکن", messages: [], unread: 0, updatedAt: 0 };
}

export function useGmThreadOf(name: string): GmThread {
  const list = useSyncExternalStore(subscribe, get, get);
  const id = gmIdOf(name);
  return list.find((t) => t.id === id) ?? { id, player: (name || "").trim().slice(0, 24) || "بازیکن", messages: [], unread: 0, updatedAt: 0 };
}

const upsert = (id: string, patch: (t: GmThread) => GmThread): GmThread | null => {
  const list = get();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return null;
  const next = patch(list[idx]);
  set(list.map((t) => (t.id === id ? next : t)));
  return next;
};

/** پیام کادر مدیریت — ناظر/مدیر/مالک/اپراتور با عنوان رسمی خودش */
export function pushStaffGm(player: string, identity: GmIdentity, from: string, text: string): GmThread | null {
  const who = (player || "").trim();
  const body = (text || "").trim();
  if (!who || !body) return null;
  const id = gmIdOf(who);
  const list = get();
  const idx = list.findIndex((t) => t.id === id);
  const base: GmThread = idx >= 0 ? list[idx] : { id, player: who.slice(0, 24), messages: [], unread: 0, updatedAt: 0 };
  const msg: GmMsg = { id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, side: "staff", identity, from: (from || "").trim().slice(0, 24) || "کادر مدیریت", text: body.slice(0, 600), ts: Date.now() };
  const next: GmThread = { ...base, messages: [...base.messages.slice(-MSG_CAP), msg], unread: base.unread + 1, updatedAt: Date.now() };
  set(idx >= 0 ? list.map((t) => (t.id === id ? next : t)) : [next, ...list].slice(0, MAX_THREADS));
  return next;
}

/** پیام خود بازیکن — چت GM دوطرفه است */
export function pushPlayerGm(player: string, from: string, text: string): GmThread | null {
  const who = (player || "").trim();
  const body = (text || "").trim();
  if (!who || !body) return null;
  const id = gmIdOf(who);
  const list = get();
  const idx = list.findIndex((t) => t.id === id);
  const base: GmThread = idx >= 0 ? list[idx] : { id, player: who.slice(0, 24), messages: [], unread: 0, updatedAt: 0 };
  const msg: GmMsg = { id: `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`, side: "player", identity: null, from: (from || "").trim().slice(0, 24) || "بازیکن", text: body.slice(0, 600), ts: Date.now() };
  const next: GmThread = { ...base, messages: [...base.messages.slice(-MSG_CAP), msg], updatedAt: Date.now() };
  set(idx >= 0 ? list.map((t) => (t.id === id ? next : t)) : [next, ...list].slice(0, MAX_THREADS));
  return next;
}

/** باز کردن آیکون GM → همهٔ پیام‌های کادر خوانده می‌شوند */
export function markGmRead(name: string) {
  const id = gmIdOf(name);
  const th = get().find((t) => t.id === id);
  if (!th || th.unread === 0) return;
  upsert(id, (t) => ({ ...t, unread: 0 }));
}

/** اتمام گفت‌وگوی GM از سمت کادر — رشته به‌طور کامل از حافظه پاک می‌شود */
export function closeGmThread(name: string): boolean {
  const id = gmIdOf(name);
  const list = get();
  if (!list.some((t) => t.id === id)) return false;
  set(list.filter((t) => t.id !== id));
  return true;
}

export const gmUnreadFor = (name: string): number => get().find((t) => t.id === gmIdOf(name))?.unread ?? 0;

/* ————— رنگ کادر هر عنوان — حقیقت واحد برای پروفایل بازیکن و پنل مدیریت ————— */
export const GM_IDENTITY_META: Record<GmIdentity, { frame: string; badge: string; chip: string; dot: string; ringBtn: string }> = {
  owner: {
    frame: "ring-amber-300/45 bg-amber-400/[0.08]",
    badge: "bg-amber-400/15 text-amber-200 ring-1 ring-amber-300/40",
    chip: "bg-amber-400/25 text-amber-100 ring-1 ring-amber-300/60",
    dot: "bg-amber-300",
    ringBtn: "border-amber-300/40 bg-amber-400/10 text-amber-200",
  },
  gm: {
    frame: "ring-violet-300/45 bg-violet-500/[0.10]",
    badge: "bg-violet-500/20 text-violet-100 ring-1 ring-violet-300/40",
    chip: "bg-violet-500/30 text-violet-100 ring-1 ring-violet-300/60",
    dot: "bg-violet-300",
    ringBtn: "border-violet-300/40 bg-violet-500/10 text-violet-200",
  },
  operator: {
    frame: "ring-sky-300/45 bg-sky-500/[0.08]",
    badge: "bg-sky-500/15 text-sky-200 ring-1 ring-sky-300/40",
    chip: "bg-sky-500/25 text-sky-100 ring-1 ring-sky-300/60",
    dot: "bg-sky-300",
    ringBtn: "border-sky-300/40 bg-sky-500/10 text-sky-200",
  },
};

/** نام پیش‌فرض هر عنوان — اگر تنظیمات پنل خالی بود همان پیش‌فرض نشان داده می‌شود */
export const GM_IDENTITY_DEFAULT: Record<GmIdentity, string> = { owner: "Owner", gm: "GM", operator: "Operator" };

/** نام نمایشی یک عنوان با احترام به تنظیمات پنل مدیریت (خالی → پیش‌فرض) */
export const gmIdentityLabel = (id: GmIdentity, names?: { owner?: string; gm?: string; operator?: string }): string => {
  const raw = names ? (id === "owner" ? names.owner : id === "gm" ? names.gm : names.operator) : "";
  const v = (raw ?? "").trim().slice(0, 24);
  return v || GM_IDENTITY_DEFAULT[id];
};

/* ————— مجوز ارسال با هر عنوان — بر اساس سطح حساب مدیریتی —————
   مالک → هر سه · مدیر ارشد → GM و Operator · ناظر → فقط GM · صندوق‌دار → فقط Operator */
export function gmAllowedIdentities(role: AdminRole | null | undefined): GmIdentity[] {
  if (role === "owner") return ["owner", "gm", "operator"];
  if (role === "manager") return ["gm", "operator"];
  if (role === "moderator") return ["gm"];
  if (role === "cashier") return ["operator"];
  return ["gm"];
}

export const gmDefaultIdentity = (role: AdminRole | null | undefined): GmIdentity => gmAllowedIdentities(role)[0];
