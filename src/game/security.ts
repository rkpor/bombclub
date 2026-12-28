/* ————————————————— سامانهٔ امنیت کلاب (v44 · v52) —————————————————
   v52: موتورهای قبلی با «زنجیرهٔ دفتر امنیت» دست‌نخوردنی شدند — هر رویداد
   یک hash و prevHash دارد؛ دستکاری دفتر در خودتست امنیت لو می‌رود.
   انواع رویداد تازه: login (ورود/لیمیتر) · pin (قفل ضد پتک PIN)
   · tamper (دستکاری دادهٔ محلی) · session (نشست‌ها) · diag (عیب‌یابی).
   سه موتور حرفه‌ای در یک ماژول:

   ۱) ضد تقلب (Anticheat) — دفتر رویدادهای امنیتی: برد غیرعادی سریع،
      پرش غیرمنطقی امتیاز، رفتار ماشینی و… با سطح شدت (info/warn/high).
   ۲) ضد حمله (Antiddos) — لیمیتر سراسری اسلایiding-window روی کنش‌های
      حساس (پیام چت، ری‌اکشن، درخواست دوستی): وقتی اهنگ ارسال از حد
      تنظیم‌شدهٔ مدیریت عبور کند، کنش مسدود می‌شود، رویداد ثبت می‌شود و
      با تکرار، میوت زمان‌دار خودکار و بن IP خودکار اعمال می‌شود.
   ۳) بن IP و میوت زمان‌دار — بن به‌صورت IP (دستی از پنل یا خودکار) و
      میوت دقیقه‌ای تا ساعتی (دستی از پنل یا خودکار از موتور ضد حمله).

   همهٔ داده‌ها در localStorage می‌مانند و با هوک‌های useSyncExternalStore
   در UI زنده می‌شوند.
—————————————————————————————————————————————————————————— */

import { useSyncExternalStore } from "react";

/* ————— عاملیت فروشگاه کوچک (subscribe/get/emit) ————— */
function createStore<T>(KEY: string, fallback: () => T, cap?: (t: T) => T) {
  let state: T | null = null;
  const listeners = new Set<() => void>();
  const loaded = (): T => {
    if (state !== null) return state;
    try {
      const raw = localStorage.getItem(KEY);
      state = raw ? ((JSON.parse(raw) as T) ?? fallback()) : fallback();
      if (cap) state = cap(state);
    } catch {
      state = fallback();
    }
    return state;
  };
  const emit = () => listeners.forEach((l) => l());
  const set = (next: T) => {
    state = next;
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* noop */
    }
    emit();
  };
  return {
    get: loaded,
    set,
    subscribe: (l: () => void) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
}

/* ————————————————— ۱) دفتر رویدادهای امنیتی (ضد تقلب + ضد حمله) ————— */

export type SecKind =
  | "cheat"
  | "ddos"
  | "copy"
  | "mute"
  | "ipban"
  | "system"
  /* ————— v52: قلعهٔ امنیت ————— */
  | "login"
  | "pin"
  | "tamper"
  | "session"
  | "diag";
export type SecSev = "info" | "warn" | "high";

export interface SecEvent {
  id: string;
  ts: number;
  kind: SecKind;
  sev: SecSev;
  text: string;
  /** نام بازیکن مرتبط (اگر هست) */
  who?: string;
  /** v52: هش این رویداد — زنجیرهٔ دست‌نخوردنی دفتر امنیت */
  hash?: string;
  /** v52: هش رویداد قبلی — ناهمخوانی یعنی دستکاری دفتر */
  prevHash?: string;
}

const SEC_KEY = "bombclub-sec-v1";
const SEC_MAX = 80;
const secStore = createStore<SecEvent[]>(SEC_KEY, () => []);

export function pushSec(kind: SecKind, sev: SecSev, text: string, who?: string) {
  const prev = secStore.get()[0];
  const id = `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const ev: SecEvent = { id, ts: Date.now(), kind, sev, text, who };
  /* v52: زنجیرهٔ دست‌نخوردنی — hash این رویداد از متن + هش قبلی ساخته می‌شود */
  const seed = `${id}|${ev.ts}|${kind}|${sev}|${text}|${who ?? ""}|${prev?.hash ?? "genesis"}`;
  let h = 5381;
  for (let i = 0; i < seed.length; i++) h = ((h << 5) + h + seed.charCodeAt(i)) | 0;
  ev.prevHash = prev?.hash ?? "genesis";
  ev.hash = (h >>> 0).toString(36);
  secStore.set([ev, ...secStore.get()].slice(0, SEC_MAX));
  return ev;
}

export function clearSec() {
  secStore.set([]);
}

const SEC_SEV_FA: Record<SecSev, string> = { info: "اطلاع", warn: "هشدار", high: "بحرانی" };
export const secSevLabel = (s: SecSev) => SEC_SEV_FA[s];

const SEC_KIND_FA: Record<SecKind, string> = {
  cheat: "ضد تقلب",
  ddos: "ضد حمله",
  copy: "ضد کپی",
  mute: "میوت",
  ipban: "بن IP",
  system: "سامانه",
  login: "ورود و نشست",
  pin: "قفل PIN",
  tamper: "دستکاری داده",
  session: "نشست",
  diag: "عیب‌یابی",
};
export const secKindLabel = (k: SecKind) => SEC_KIND_FA[k];

/** هوک زندهٔ دفتر امنیت */
export function useSecEvents(): SecEvent[] {
  return useSyncExternalStore(secStore.subscribe, secStore.get, secStore.get);
}

/* ————————————————— ۲) بن IP ————— */

export interface IpBan {
  id: string;
  ip: string;
  reason: string;
  /** epoch پایان — 0 یعنی دائمی */
  until: number;
  by: string;
  /** خودکار (ضد حمله) یا دستی (پنل) */
  auto?: boolean;
}

const IP_KEY = "bombclub-ipbans-v1";
const IP_MAX = 60;
const ipStore = createStore<IpBan[]>(IP_KEY, () => [], (list) => (Array.isArray(list) ? list : []).slice(0, IP_MAX));

export const ipBanActive = (b: IpBan, at: number = Date.now()) => b.until === 0 || b.until > at;

export function activeIpBanFor(ip: string, at: number = Date.now()): IpBan | null {
  const v = (ip || "").trim();
  if (!v) return null;
  const hits = ipStore.get().filter((b) => ipBanActive(b, at) && b.ip.trim() === v);
  hits.sort((a, b) => (a.until === 0 ? -1 : b.until === 0 ? 1 : b.until - a.until));
  return hits[0] ?? null;
}

export function addIpBan(ip: string, reason: string, minutes: number, by: string, auto = false): IpBan {
  const ban: IpBan = {
    id: `ip-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    ip: ip.trim(),
    reason: reason.trim() || "نقض قوانین امنیتی کلاب",
    until: minutes <= 0 ? 0 : Date.now() + Math.round(minutes * 60_000),
    by,
    auto,
  };
  ipStore.set([ban, ...ipStore.get().filter((b) => !(b.ip === ban.ip && ipBanActive(b)))].slice(0, IP_MAX));
  pushSec("ipban", "high", `${auto ? "بن خودکار" : "بن دستی"} IP <bdi dir="ltr">${ban.ip}</bdi> — ${ban.reason}${ban.until === 0 ? " (دائمی)" : ` (${fmtMins(minutes)})`}`);
  return ban;
}

export function removeIpBan(id: string) {
  const all = ipStore.get();
  const b = all.find((x) => x.id === id);
  ipStore.set(all.filter((x) => x.id !== id));
  if (b) pushSec("ipban", "info", `بن IP <bdi dir="ltr">${b.ip}</bdi> رفع شد`);
}

export function useIpBans(): IpBan[] {
  return useSyncExternalStore(ipStore.subscribe, ipStore.get, ipStore.get);
}

/* ————————————————— ۳) میوت زمان‌دار (دقیقه تا ساعت) ————— */

export interface TimedMute {
  id: string;
  name: string;
  reason: string;
  until: number;
  by: string;
  auto?: boolean;
}

const TM_KEY = "bombclub-tmutes-v1";
const TM_MAX = 60;
const tmStore = createStore<TimedMute[]>(TM_KEY, () => [], (list) => (Array.isArray(list) ? list : []).slice(0, TM_MAX));

export const tmActive = (m: TimedMute, at: number = Date.now()) => m.until > at;

export function activeTimedMuteFor(name: string, at: number = Date.now()): TimedMute | null {
  const n = (name || "").trim().toLowerCase();
  if (!n) return null;
  const hits = tmStore.get().filter((m) => tmActive(m, at) && (m.name || "").trim().toLowerCase() === n);
  hits.sort((a, b) => b.until - a.until);
  return hits[0] ?? null;
}

export function addTimedMute(name: string, minutes: number, reason: string, by: string, auto = false): TimedMute {
  const mute: TimedMute = {
    id: `tm-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    name: name.trim(),
    reason: reason.trim() || "نقض قوانین چت کلاب",
    until: Date.now() + Math.max(1, Math.round(minutes)) * 60_000,
    by,
    auto,
  };
  tmStore.set([mute, ...tmStore.get()].slice(0, TM_MAX));
  pushSec("mute", "warn", `${auto ? "میوت خودکار" : "میوت دستی"} «${mute.name}» به مدت ${fmtMins(minutes)} — ${mute.reason}`, mute.name);
  return mute;
}

export function removeTimedMute(id: string) {
  const all = tmStore.get();
  const m = all.find((x) => x.id === id);
  tmStore.set(all.filter((x) => x.id !== id));
  if (m) pushSec("mute", "info", `میوت «${m.name}» زودتر از موعد آزاد شد`);
}

export function pruneExpired(list: TimedMute[], at: number = Date.now()): TimedMute[] {
  return list.filter((m) => tmActive(m, at));
}

export function useTimedMutes(): TimedMute[] {
  return useSyncExternalStore(tmStore.subscribe, tmStore.get, tmStore.get);
}

/* ————————————————— ۴) لیمیتر ضد حمله (اسلاییدینگ ویندو) ————— */

interface Bucket {
  stamps: number[];
  strikes: number;
  cooldownUntil: number;
}

const buckets = new Map<string, Bucket>();
let blockedCount = 0;

export interface RateResult {
  ok: boolean;
  /** چند کنش دیگر تا سقف */
  remaining: number;
  /** اگر مسدود شد: چند میلی‌ثانیه تا رفع کول‌داون */
  retryInMs: number;
  /** آیا این بارِ مسدود، یک «موج حمله» واقعی بود؟ (برای میوت/بن خودکار) */
  flood: boolean;
}

/**
 * یک کنش را در باکتِ scope ثبت و کنترل می‌کند.
 * maxPerWindow در پنل مدیریت تنظیم می‌شود؛ پنجره پیش‌فرض ۱۰ ثانیه.
 */
export function rateLimit(scope: string, maxPerWindow: number, windowMs = 10_000): RateResult {
  const at = Date.now();
  const b = buckets.get(scope) ?? { stamps: [], strikes: 0, cooldownUntil: 0 };
  if (at < b.cooldownUntil) {
    blockedCount += 1;
    return { ok: false, remaining: 0, retryInMs: b.cooldownUntil - at, flood: false };
  }
  b.stamps = b.stamps.filter((t) => at - t < windowMs);
  b.stamps.push(at);
  const ok = b.stamps.length <= maxPerWindow;
  if (!ok) {
    blockedCount += 1;
    b.strikes += 1;
    b.stamps = [];
    b.cooldownUntil = at + windowMs;
    buckets.set(scope, b);
    return { ok: false, remaining: 0, retryInMs: windowMs, flood: true };
  }
  buckets.set(scope, b);
  return { ok: true, remaining: Math.max(0, maxPerWindow - b.stamps.length), retryInMs: 0, flood: false };
}

/** تعداد موج‌های حملهٔ ثبت‌شدهٔ یک scope — برای بن خودکار بعد از ۳ موج */
export const strikesOf = (scope: string): number => buckets.get(scope)?.strikes ?? 0;

/** صفر کردن همهٔ شمارنده‌ها (دکمهٔ پنل مدیریت) */
export function resetRateLimits() {
  buckets.clear();
  blockedCount = 0;
  pushSec("ddos", "info", "شمارنده‌های محافظ ضد حمله صفر شد");
}

export const blockedTotal = () => blockedCount;

/* ————————————————— ۵) IP نمایشی دستگاه ————— */

const DEVICE_IP_KEY = "bombclub-device-ip";

/** یک IP پایدار نمایشی برای این دستگاه — مثل IP واقعی در نشست‌ها می‌ماند */
export function deviceIp(): string {
  try {
    let ip = localStorage.getItem(DEVICE_IP_KEY);
    if (!ip) {
      ip = `5.1${Math.floor(10 + Math.random() * 89)}.${Math.floor(10 + Math.random() * 89)}.${Math.floor(10 + Math.random() * 240)}`;
      localStorage.setItem(DEVICE_IP_KEY, ip);
    }
    return ip;
  } catch {
    return "5.112.44.120";
  }
}

/* ————————————————— v52: پاک‌سازی کاراکترهای نامرئی —————
   کاراکترهای صفرعرض و نشانه‌های جهت‌دار می‌توانند برای جعل نام، دور زدن فیلتر
   الفاظ و آشفتگی رندر استفاده شوند — قبل از ذخیره/ارسال هر پیام کاربر پاک می‌شوند. */
const INVISIBLE_RE = /[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
export function stripInvisible(s: string): string {
  return (s ?? "").replace(INVISIBLE_RE, "");
}

/* ————————————————— ابزار نمایش زمان ————— */

/** «۳۰ دقیقه» / «۲ ساعت و ۵ دقیقه» … */
export function fmtMins(mins: number): string {
  const m = Math.max(1, Math.round(mins));
  if (m < 60) return `${m} دقیقه`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  if (h < 24) return r ? `${h} ساعت و ${r} دقیقه` : `${h} ساعت`;
  const d = Math.floor(h / 24);
  return `${d} روز و ${h % 24} ساعت`;
}

/** زمان باقی‌ماندهٔ یک epoch تا حالا */
export function remainingUntil(until: number, at: number = Date.now()): string {
  if (until === 0) return "دائمی";
  return fmtMins(Math.max(0, (until - at) / 60_000));
}

/* ————————————————— گزینه‌های مدت در پنل مدیریت ————— */

export const MUTE_DURATIONS: Array<{ id: string; label: string; mins: number }> = [
  { id: "5m", label: "۵ دقیقه", mins: 5 },
  { id: "10m", label: "۱۰ دقیقه", mins: 10 },
  { id: "30m", label: "۳۰ دقیقه", mins: 30 },
  { id: "1h", label: "۱ ساعت", mins: 60 },
  { id: "3h", label: "۳ ساعت", mins: 180 },
  { id: "6h", label: "۶ ساعت", mins: 360 },
  { id: "12h", label: "۱۲ ساعت", mins: 720 },
  { id: "24h", label: "۲۴ ساعت", mins: 1440 },
];

export const IP_DURATIONS: Array<{ id: string; label: string; mins: number }> = [
  { id: "1h", label: "۱ ساعت", mins: 60 },
  { id: "6h", label: "۶ ساعت", mins: 360 },
  { id: "12h", label: "۱۲ ساعت", mins: 720 },
  { id: "24h", label: "۲۴ ساعت", mins: 1440 },
  { id: "7d", label: "۷ روز", mins: 10080 },
  { id: "perm", label: "دائمی", mins: 0 },
];
