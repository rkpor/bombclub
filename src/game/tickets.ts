/* ————————————————— تیکت رسمی مدیریت (v44) —————————————————
   تیکت یک‌طرفهٔ رسمی: ناظر یا مدیریت کلاب برای یک بازیکن، یک صفحهٔ
   رسمی باز می‌کند (اطلاعیهٔ رسمی، اخطار رسمی یا تبریک رسمی) و پیام
   می‌دهد. پیام‌ها را فقط ناظران و مدیریت می‌فرستند؛ بازیکن همان لحظه
   نوتیف می‌گیرد و صفحهٔ رسمی برایش باز می‌شود. با «اتمام چت» از سمت
   مدیریت، تیکت از حافظهٔ کل برنامه پاک می‌شود — یعنی صفحه کلاً ناپدید
   می‌شود و دیگر حتی در localStorage هم نیست.
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";
import { watchRecord } from "./watchLog"; /* v89: دفتر نظارت پیام‌ها — چشم خدا */

export type TicketKind = "notice" | "warn" | "congrats";

export interface TicketMsg {
  id: string;
  from: string;
  role: string;
  text: string;
  ts: number;
}

export interface OfficialTicket {
  id: string;
  /** نام بازیکن مقصد */
  player: string;
  kind: TicketKind;
  openedBy: string;
  role: string;
  openedAt: number;
  messages: TicketMsg[];
  status: "open" | "closed";
}

const KEY = "bombclub-tickets-v1";
const MAX = 12;

let state: OfficialTicket[] | null = null;
const listeners = new Set<() => void>();

const KINDS: TicketKind[] = ["notice", "warn", "congrats"];

const str = (v: unknown, fb = ""): string => (typeof v === "string" ? v : v == null ? fb : String(v));

/** v45: هر ورودی حافظه پیش از رسیدن به UI پاک‌سازی می‌شود —
 *  تیکت خراب یا دست‌کاری‌شده در localStorage دیگر هرگز باعث کرش پنل مدیریت یا صفحهٔ رسمی بازیکن نمی‌شود */
const sanitizeTicket = (x: unknown): OfficialTicket | null => {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  const msgsRaw = Array.isArray(o.messages) ? o.messages : [];
  const messages = msgsRaw
    .filter((m) => m && typeof m === "object")
    .map((m, i) => {
      const mm = m as Record<string, unknown>;
      return {
        id: str(mm.id, `m-fix-${i}-${Math.random().toString(36).slice(2, 6)}`),
        from: str(mm.from, "مدیریت کلاب"),
        role: str(mm.role, "مدیریت کلاب"),
        text: str(mm.text),
        ts: typeof mm.ts === "number" && mm.ts > 0 ? mm.ts : Date.now(),
      };
    });
  const kindRaw = str(o.kind) as TicketKind;
  return {
    id: str(o.id, `tk-fix-${Math.random().toString(36).slice(2, 8)}`),
    player: str(o.player),
    kind: KINDS.includes(kindRaw) ? kindRaw : "notice",
    openedBy: str(o.openedBy, "مدیریت کلاب"),
    role: str(o.role, "مدیریت کلاب"),
    openedAt: typeof o.openedAt === "number" && o.openedAt > 0 ? o.openedAt : Date.now(),
    status: o.status === "closed" ? "closed" : "open",
    messages,
  };
};

const get = (): OfficialTicket[] => {
  if (state !== null) return state;
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown[]) : null;
    const list = Array.isArray(parsed) ? parsed.slice(0, MAX).map(sanitizeTicket).filter((t): t is OfficialTicket => t !== null) : [];
    state = list;
    /* v45: ترمیم خودکار — نسخهٔ پاک‌سازی‌شده در حافظه بازنویسی می‌شود تا دستگاه کاربر هم خودش را ترمیم کند */
    const clean = JSON.stringify(list.slice(0, MAX));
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

const set = (next: OfficialTicket[]) => {
  state = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next.slice(0, MAX)));
  } catch {
    /* noop */
  }
  listeners.forEach((l) => l());
};

export function useTickets(): OfficialTicket[] {
  return useSyncExternalStore(subscribe, get, get);
}

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/* ————— v46: وضعیت باز بودن صفحهٔ رسمی — بین لایهٔ رسمی، نشان سپر،
   ورودی لابی باشگاه و پیش‌نمایش مدیریت مشترک است ————— */
let uiOpen = true;
const uiListeners = new Set<() => void>();

export const isTicketUiOpen = (): boolean => uiOpen;

export function setTicketUiOpen(v: boolean) {
  if (uiOpen === v) return;
  uiOpen = v;
  uiListeners.forEach((l) => l());
}

export function useTicketUiOpen(): boolean {
  return useSyncExternalStore(subUi, isTicketUiOpen, isTicketUiOpen);
}

function subUi(l: () => void) {
  uiListeners.add(l);
  return () => uiListeners.delete(l);
}

export const TICKET_KINDS: Record<TicketKind, { label: string; tone: string; hint: string }> = {
  notice: { label: "اطلاعیهٔ رسمی", tone: "sky", hint: "اطلاع‌رسانی رسمی کلاب برای این بازیکن" },
  warn: { label: "اخطار رسمی", tone: "rose", hint: "هشدار رسمی با ثبت در پروندهٔ امنیت" },
  congrats: { label: "تبریک رسمی", tone: "amber", hint: "قدردانی رسمی مدیریت از بازیکن" },
};

/** تیکت بازِ یک بازیکن (نام) — null یعنی صفحه‌ای باز نیست */
export function openTicketFor(name: string): OfficialTicket | null {
  const n = (name || "").trim().toLowerCase();
  if (!n) return null;
  return get().find((t) => t.status === "open" && t.player.trim().toLowerCase() === n) ?? null;
}

/** باز کردن تیکت رسمی — فقط ناظر/مدیریت (گیت سمت UI) */
export function openOfficialTicket(input: { player: string; kind: TicketKind; from: string; role: string; firstMessage: string }): OfficialTicket | null {
  const player = input.player.trim();
  const text = input.firstMessage.trim();
  if (!player || !text) return null;
  /* هر بازیکن در هر لحظه فقط یک تیکت باز دارد */
  const rest = get().filter((t) => !(t.status === "open" && t.player.trim().toLowerCase() === player.toLowerCase()));
  const t: OfficialTicket = {
    id: `tk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    player,
    kind: input.kind,
    openedBy: input.from.trim() || "مدیریت کلاب",
    role: input.role || "مدیریت کلاب",
    openedAt: Date.now(),
    status: "open",
    messages: [{ id: `m-${Date.now().toString(36)}`, from: input.from.trim() || "مدیریت کلاب", role: input.role || "مدیریت کلاب", text, ts: Date.now() }],
  };
  set([t, ...rest]);
  /* v89: آینهٔ بی‌صدای چشم خدا */
  watchRecord({ kind: "ticket", roomId: t.id, roomName: `تیکت رسمی — ${player}`, from: t.openedBy, text, ts: t.openedAt });
  return t;
}

/** پیام رسمی جدید — فقط سمت کادر (ناظر/مدیریت) */
export function replyOfficialTicket(id: string, from: string, role: string, text: string): boolean {
  const t = get().find((x) => x.id === id);
  if (!t || t.status !== "open" || !text.trim()) return false;
  const ts = Date.now();
  set(
    get().map((x) =>
      x.id === id
        ? { ...x, messages: [...x.messages, { id: `m-${ts.toString(36)}-${Math.random().toString(36).slice(2, 5)}`, from, role, text: text.trim(), ts }] }
        : x,
    ),
  );
  /* v89: آینهٔ بی‌صدای چشم خدا */
  watchRecord({ kind: "ticket", roomId: id, roomName: `تیکت رسمی — ${t.player}`, from, text: text.trim(), ts });
  return true;
}

/**
 * اتمام چت رسمی — تیکت کلاً از حافظه پاک می‌شود:
 * بعد از این لحظه هیچ اثری از صفحهٔ رسمی حتی در localStorage نیست.
 * v46: وضعیت باز بودن صفحه هم ریست می‌شود تا تیکت بعدی خودکار باز شود.
 */
export function closeOfficialTicket(id: string): boolean {
  const t = get().find((x) => x.id === id);
  if (!t) return false;
  set(get().filter((x) => x.id !== id));
  setTicketUiOpen(true);
  return true;
}

/** تیکت‌های باز برای نمایش در پنل مدیریت */
export const openTicketsAll = (): OfficialTicket[] => get().filter((t) => t.status === "open");

export const ticketCountOpen = (): number => get().filter((t) => t.status === "open").length;
