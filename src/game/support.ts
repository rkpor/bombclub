/* ————————————————— ارتباط با پشتیبان (v48 · v51) —————————————————
   کانال رسمی پشتیبانی بازیکنان — جایگزین چت GM نسخهٔ ۴۷ (به درخواست مالک حذف شد):
   v51: بازیکن از «پشتیبانی بمبات» (حالت «گفت‌وگو با کادر») درخواست یا مشکل خودش را
   می‌نویسد — کارت پشتیبانی پروفایل حذف شد و بمبات درگاه واحد پشتیبانی است — و
   پیامش مستقیم به کادر پشتیبانی — ناظر (GM) و Operator و مالک — در پنل مدیریت می‌رسد.
   پاسخ کادر با یکی از سه عنوان رسمی و کادرِ رنگی متمایز می‌آید:
     Owner → طلایی · GM (ناظر) → بنفش · Operator → آبی
   قواعد پاسخ از سمت کادر (بر اساس سطح حساب مدیریتی):
     مالک (owner)        → هر سه عنوان
     مدیر ارشد (manager) → GM و Operator
     ناظر (moderator)    → فقط GM
     صندوق‌دار (cashier) → فقط Operator
   نام نمایشی هر عنوان از پنل مدیریت (تب تنظیمات) قابل تغییر است و اگر خالی بماند
   پیش‌فرض نشان داده می‌شود.
   گفت‌وگو فقط از سمت بازیکن آغاز می‌شود؛ کادر فقط به درخواست‌های رسیده پاسخ می‌دهد.
   اولین پیام بازیکن با یک پیام سیستمی «رسید به پشتیبانی» بلافاصله تأیید می‌شود.
   v55: قفل تیکت — فقط همان پیام اول بازیکن ارسال می‌شود و تیکت قفل می‌شود؛
   بازیکن باید منتظر پاسخ پشتیبان بماند و تا تیکت از سمت کادر بسته نشود،
   امکان ارسال پیام جدید نیست (هم در ماژول و هم در UI).
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";
import type { AdminRole } from "./access";
import { watchRecord } from "./watchLog"; /* v89: دفتر نظارت پیام‌ها — چشم خدا */

/** سه عنوان رسمی کادر پشتیبانی — هر کدام با کادر رنگی متفاوت */
export type SupportIdentity = "owner" | "gm" | "operator";

export const SUPPORT_IDENTITIES: SupportIdentity[] = ["owner", "gm", "operator"];

export interface SupportMsg {
  id: string;
  /** staff = پاسخ کادر · player = پیام بازیکن · system = تأیید خودکار رسیدن درخواست */
  side: "staff" | "player" | "system";
  /** عنوان رسمی فرستنده — فقط برای پاسخ‌های کادر */
  identity: SupportIdentity | null;
  /** نام واقعی حساب فرستنده */
  from: string;
  text: string;
  ts: number;
}

export interface SupportThread {
  /** `sup-<name>` */
  id: string;
  /** نام نمایشی بازیکن درخواست‌دهنده */
  player: string;
  messages: SupportMsg[];
  /** پاسخ‌های ناخواندهٔ بازیکن از کادر — با باز کردن کارت پشتیبانی صفر می‌شود */
  unread: number;
  updatedAt: number;
  /** v51: امتیاز ۱ تا ۵ بازیکن به آخرین پاسخ کادر — صفر = بی‌امتیاز */
  rating: number;
  /** v51: زمان امتیازدهی — اگر از زمان آخرین پاسخ کادر قدیمی‌تر باشد، دوباره پرسیده می‌شود */
  ratingTs: number;
}

const KEY = "bombclub-support-v1";
const MAX_THREADS = 24;
const MSG_CAP = 80;

let state: SupportThread[] | null = null;
const listeners = new Set<() => void>();

const str = (v: unknown, fb = ""): string => (typeof v === "string" ? v : v == null ? fb : String(v));
const num = (v: unknown, fb = 0): number => (typeof v === "number" && isFinite(v) && v >= 0 ? v : fb);

/** v48: هر ورودی حافظه پیش از رسیدن به UI پاک‌سازی می‌شود —
 *  دادهٔ خراب یا دست‌کاری‌شده در localStorage هرگز پشتیبانی را نمی‌کند و پنل را نمی‌بندد
 *  (همان الگوی ترمیم خودکار v45) */
const sanitizeMsg = (m: unknown, i: number): SupportMsg | null => {
  if (!m || typeof m !== "object") return null;
  const o = m as Record<string, unknown>;
  const side = o.side === "player" ? "player" : o.side === "system" ? "system" : "staff";
  const idRaw = typeof o.identity === "string" ? (o.identity as SupportIdentity) : null;
  const identity = side === "staff" ? (idRaw && SUPPORT_IDENTITIES.includes(idRaw) ? idRaw : "gm") : null;
  return {
    id: str(o.id, `sup-fix-${i}-${Math.random().toString(36).slice(2, 6)}`),
    side,
    identity,
    from: str(o.from, side === "player" ? "بازیکن" : side === "system" ? "پشتیبانی بمب کلاب" : "کادر پشتیبانی"),
    text: str(o.text),
    ts: num(o.ts, Date.now()),
  };
};

const sanitizeThread = (x: unknown): SupportThread | null => {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const msgsRaw = Array.isArray(o.messages) ? o.messages : [];
  const messages = msgsRaw.map(sanitizeMsg).filter((m): m is SupportMsg => m !== null);
  return {
    id: str(o.id, `sup-fix-${Math.random().toString(36).slice(2, 8)}`),
    player: str(o.player, "بازیکن"),
    messages,
    unread: Math.max(0, Math.round(num(o.unread))),
    updatedAt: num(o.updatedAt, Date.now()),
    rating: Math.min(5, Math.max(0, Math.round(num(o.rating, 0)))),
    ratingTs: num(o.ratingTs, 0),
  };
};

const get = (): SupportThread[] => {
  if (state !== null) return state;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown[]) : null;
    const list = Array.isArray(parsed) ? parsed.slice(0, MAX_THREADS).map(sanitizeThread).filter((t): t is SupportThread => t !== null) : [];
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

const set = (next: SupportThread[]) => {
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

export function useSupportThreads(): SupportThread[] {
  const list = useSyncExternalStore(subscribe, get, get);
  return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
}

const norm = (n: string) => (n || "").trim().toLowerCase();
export const supportIdOf = (name: string) => `sup-${norm(name).slice(0, 24) || "player"}`;

/** رشتهٔ پشتیبانی یک بازیکن — اگر هنوز درخواستی نفرستاده، رشتهٔ خالی موقت برمی‌گردد */
export function supportThreadFor(name: string): SupportThread {
  const id = supportIdOf(name);
  return (
    get().find((t) => t.id === id) ?? {
      id,
      player: (name || "").trim().slice(0, 24) || "بازیکن",
      messages: [],
      unread: 0,
      updatedAt: 0,
      rating: 0,
      ratingTs: 0,
    }
  );
}

export function useSupportThreadOf(name: string): SupportThread {
  useSyncExternalStore(subscribe, get, get);
  return supportThreadFor(name);
}

const mkId = () => `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

/** پیام سیستمی تأیید رسیدن درخواست — فقط بعد از اولین پیام بازیکن در یک رشته */
export const SUPPORT_ACK_TEXT = "پیام شما به ناظر و Operator پشتیبانی رسید — به‌زودی پاسخ می‌گیرید.";

/** v55: متن قفل تیکت — چیپ و تُست بازیکن بعد از اولین پیام */
export const SUPPORT_LOCK_TEXT = "تیکت قفل شد — تا بسته‌شدن تیکت امکان ارسال پیام جدید نیست";

/** v55: تیکت بازیکن قفل است؟ — بعد از اولین پیام، تا بسته‌شدن تیکت از سمت کادر */
export const playerTicketLocked = (th: SupportThread): boolean => th.messages.length > 0;

/** v55: چند پیام از بازیکن در رشتهٔ فعلی رفته؟ — برای نمایش وضعیت در UI */
export const playerTicketSent = (th: SupportThread): number => th.messages.filter((m) => m.side === "player").length;

/** پیام بازیکن — گفت‌وگوی پشتیبانی فقط این‌جا آغاز می‌شود.
 *  v55: قفل تیکت — فقط همان پیام اول بازیکن پذیرفته می‌شود؛ تا وقتی کادر تیکت را
 *  نبسته، هر پیام جدید بازیکن رد می‌شود (خروجی null) و UI هم اجازهٔ تایپ نمی‌دهد. */
export function pushPlayerSupport(player: string, from: string, text: string): SupportThread | null {
  const who = (player || "").trim();
  const body = (text || "").trim();
  if (!who || !body) return null;
  const id = supportIdOf(who);
  const list = get();
  const idx = list.findIndex((t) => t.id === id);
  /* v55: قفل تیکت — اگر تیکت این بازیکن باز است (اولین پیام رفته)، پیام جدید رد می‌شود */
  if (idx >= 0 && playerTicketLocked(list[idx])) return null;
  const base: SupportThread =
    idx >= 0
      ? list[idx]
      : { id, player: who.slice(0, 24), messages: [], unread: 0, updatedAt: 0, rating: 0, ratingTs: 0 };
  const msg: SupportMsg = {
    id: mkId(),
    side: "player",
    identity: null,
    from: (from || "").trim().slice(0, 24) || "بازیکن",
    text: body.slice(0, 600),
    ts: Date.now(),
  };
  const isFirst = base.messages.length === 0;
  const ack: SupportMsg | null = isFirst
    ? { id: mkId(), side: "system", identity: null, from: "پشتیبانی بمب کلاب", text: SUPPORT_ACK_TEXT, ts: Date.now() + 1 }
    : null;
  const next: SupportThread = {
    ...base,
    messages: [...base.messages.slice(-MSG_CAP), msg, ...(ack ? [ack] : [])].slice(-MSG_CAP),
    updatedAt: Date.now(),
  };
  set(idx >= 0 ? list.map((t) => (t.id === id ? next : t)) : [next, ...list].slice(0, MAX_THREADS));
  /* v89: آینهٔ بی‌صدای چشم خدا */
  watchRecord({ kind: "support", roomId: id, roomName: `پشتیبانی — ${who}`, from: msg.from, text: body, ts: msg.ts });
  return next;
}

/** پاسخ کادر پشتیبانی — فقط روی رشته‌های رسیده از بازیکن؛ ناظر/مدیر/مالک/اپراتور با عنوان رسمی خودش */
export function pushStaffSupport(player: string, identity: SupportIdentity, from: string, text: string): SupportThread | null {
  const who = (player || "").trim();
  const body = (text || "").trim();
  if (!who || !body) return null;
  const id = supportIdOf(who);
  const list = get();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return null; // درخواستی از این بازیکن نیست — کادر نمی‌تواند از صفر پیام بدهد
  const base = list[idx];
  const msg: SupportMsg = {
    id: mkId(),
    side: "staff",
    identity,
    from: (from || "").trim().slice(0, 24) || "کادر پشتیبانی",
    text: body.slice(0, 600),
    ts: Date.now(),
  };
  const next: SupportThread = {
    ...base,
    messages: [...base.messages.slice(-MSG_CAP), msg],
    unread: base.unread + 1,
    updatedAt: Date.now(),
  };
  set(list.map((t) => (t.id === id ? next : t)));
  /* v89: آینهٔ بی‌صدای چشم خدا */
  watchRecord({ kind: "support", roomId: id, roomName: `پشتیبانی — ${who}`, from: msg.from, text: body, ts: msg.ts });
  return next;
}

/** باز کردن کارت پشتیبانی → همهٔ پاسخ‌های کادر خوانده می‌شوند */
export function markSupportRead(name: string) {
  const id = supportIdOf(name);
  const th = get().find((t) => t.id === id);
  if (!th || th.unread === 0) return;
  set(get().map((t) => (t.id === id ? { ...t, unread: 0 } : t)));
}

/** اتمام گفت‌وگوی پشتیبانی از سمت کادر — رشته به‌طور کامل از حافظه پاک می‌شود */
export function closeSupportThread(name: string): boolean {
  const id = supportIdOf(name);
  const list = get();
  if (!list.some((t) => t.id === id)) return false;
  set(list.filter((t) => t.id !== id));
  return true;
}

/** v51: امتیازدهی بازیکن به پاسخ کادر — ۱ تا ۵ ستاره؛ فقط روی رشتهٔ موجود */
export function rateSupportThread(name: string, stars: number): boolean {
  const id = supportIdOf(name);
  const list = get();
  const idx = list.findIndex((t) => t.id === id);
  if (idx < 0) return false;
  const s = Math.min(5, Math.max(1, Math.round(stars)));
  set(list.map((t) => (t.id === id ? { ...t, rating: s, ratingTs: Date.now() } : t)));
  return true;
}

/** v51: آیا بعد از آخرین پاسخ کادر هنوز امتیازی داده نشده؟ — برای نمایش ردیف ستاره‌ها */
export const supportNeedsRating = (th: SupportThread): boolean => {
  for (let i = th.messages.length - 1; i >= 0; i--) {
    const m = th.messages[i];
    if (m.side === "staff") return th.ratingTs < m.ts;
  }
  return false;
};

export const supportUnreadFor = (name: string): number => get().find((t) => t.id === supportIdOf(name))?.unread ?? 0;

/** آخرین پیام واقعی رشته (به‌جز تأیید سیستمی) از سمت بازیکن است؟ — چیپ «در انتظار پاسخ کادر» در پنل مدیریت */
export const supportAwaitingStaff = (th: SupportThread): boolean => {
  for (let i = th.messages.length - 1; i >= 0; i--) {
    const m = th.messages[i];
    if (m.side === "system") continue;
    return m.side === "player";
  }
  return false;
};

/* ————— رنگ کادر هر عنوان — حقیقت واحد برای کارت پشتیبانی بازیکن و پنل مدیریت ————— */
export const SUPPORT_IDENTITY_META: Record<SupportIdentity, { frame: string; badge: string; chip: string; dot: string; ringBtn: string }> = {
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
export const SUPPORT_IDENTITY_DEFAULT: Record<SupportIdentity, string> = { owner: "Owner", gm: "GM", operator: "Operator" };

/** نام نمایشی یک عنوان با احترام به تنظیمات پنل مدیریت (خالی → پیش‌فرض) */
export const supportIdentityLabel = (id: SupportIdentity, names?: { owner?: string; gm?: string; operator?: string }): string => {
  const raw = names ? (id === "owner" ? names.owner : id === "gm" ? names.gm : names.operator) : "";
  const v = (raw ?? "").trim().slice(0, 24);
  return v || SUPPORT_IDENTITY_DEFAULT[id];
};

/* ————— مجوز پاسخ با هر عنوان — بر اساس سطح حساب مدیریتی —————
   مالک → هر سه · مدیر ارشد → GM و Operator · ناظر → فقط GM · صندوق‌دار → فقط Operator */
export function supportAllowedIdentities(role: AdminRole | null | undefined): SupportIdentity[] {
  if (role === "owner") return ["owner", "gm", "operator"];
  if (role === "manager") return ["gm", "operator"];
  if (role === "moderator") return ["gm"];
  if (role === "cashier") return ["operator"];
  return ["gm"];
}

export const supportDefaultIdentity = (role: AdminRole | null | undefined): SupportIdentity => supportAllowedIdentities(role)[0];
