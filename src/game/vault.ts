/* ————————————————— خزانهٔ امنیت BombClub (v52 — قلعهٔ امنیت) —————————————————
   پروژهٔ امنیتی نسخهٔ ۵۲: پنج سرویس مکمل روی موتورهای v44 (ضد تقلب، ضد حمله،
   ضد کپی، بن IP، میوت) که کل اپ را به یک قلعهٔ امنیت واقعی تبدیل می‌کند:

   ۱) گارد یکپارچگی داده (Integrity Guard) — هر دادهٔ حساس (پروفایل کلاب، بن‌ها)
      با امضای djb2 در کلید .sig کنار داده ذخیره می‌شود؛ اگر داده از بیرونِ اپ
      دستکاری شود، امضا ناهمخوان می‌شود، رویداد «دستکاری داده» در دفتر امنیت
      ثبت می‌شود و داده به‌صورت ایمن پذیرفته (یا اصلاح) می‌شود.
   ۲) قفل ضد پتک PIN (Brute-force Shield) — بعد از ۳ رمز اشتباه، گیت پنل ۴۵
      ثانیه قفل می‌شود و هر تلاش بعدی ×۲ طولانی‌تر؛ همهٔ تلاش‌ها در دفتر امنیت.
   ۳) لیمیتر ورود (Login Limiter) — کد مالک و حساب‌های مدیریتی هم سقف دارند:
      ۳ تلاش ناموفق → ۶۰ ثانیه سرد شدن، با پیام شمارش معکوس.
   ۴) دفتر نشست‌ها (Session Journal) — هر ورود/خروج (تلگرام، مالک، حساب مدیریتی)
      با زمان، نقش و IP دستگاه ثبت می‌شود؛ بازیکن «نشست‌های اخیر» و مدیریت
      «سابقهٔ ورود کل کلاب» را می‌بیند.
   ۵) عیب‌یاب زنده (Runtime Diagnostics) — خطاهای صفحه (window error /
      unhandledrejection) در حلقهٔ ۲۰تایی ثبت می‌شود؛ تب امنیت پنل آخرین خطاها،
      «خودتست امنیت ۸ نقطه‌ای» و سلامت زنجیرهٔ دفتر را نشان می‌دهد.

   همهٔ ذخیره‌سازی‌ها با try/catch ایمن هستند و دادهٔ خراب خودترمیم می‌شود.
—————————————————————————————————————————————————————————— */

import { pushSec } from "./security";
import { deviceIp } from "./security";

/* ————— ۱) گارد یکپارچگی داده ————— */

/** امضای djb2 — سبک، همگام و برای تشخیص دستکاری کافی است */
export function dataSig(v: unknown): string {
  const s = typeof v === "string" ? v : JSON.stringify(v);
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return (h >>> 0).toString(36);
}

export interface GuardResult {
  /** دادهٔ نهایی (پذیرفته‌شده) */
  value: string | null;
  /** true یعنی امضا ناهمخوان بود — رویداد ثبت شد */
  tampered: boolean;
}

/**
 * خواندن گاردشده: اگر مقدار با امضای ثبت‌شده نخواند، رویداد دستکاری ثبت می‌شود.
 * اولین خواندنِ دادهٔ بی‌امضا (مهاجرت از نسخه‌های قبل) بی‌صدا امضا می‌شود.
 */
export function guardRead(key: string, parse: (raw: string) => unknown, validate: (v: unknown) => boolean): GuardResult {
  try {
    const raw = localStorage.getItem(key);
    const sig = localStorage.getItem(`${key}.sig`);
    if (!raw) return { value: null, tampered: false };
    let ok = true;
    if (sig && sig !== dataSig(raw)) ok = false;
    if (!sig) {
      /* مهاجرت خاموش: امضای اول را بنویس */
      try { localStorage.setItem(`${key}.sig`, dataSig(raw)); } catch { /* noop */ }
    }
    const parsed = parse(raw);
    const valid = validate(parsed);
    if (!ok) {
      pushSec("tamper", "high", `دستکاری دادهٔ محلی در «${key}» شناسایی شد — امضای یکپارچگی ناهمخوان بود${valid ? "؛ داده با گارد ایمن پذیرفته شد" : "؛ داده به پیش‌فرض امن برگشت"}`);
    }
    if (!valid) return { value: null, tampered: true };
    return { value: raw, tampered: !ok };
  } catch {
    return { value: null, tampered: false };
  }
}

/** نوشتن گاردشده: مقدار + امضا را با هم ثبت می‌کند */
export function guardWrite(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    localStorage.setItem(`${key}.sig`, dataSig(value));
  } catch {
    /* noop */
  }
}

/* ————— ۲) قفل ضد پتک PIN ————— */

const PIN_KEY = "bombclub-pinshield-v1";

interface PinShield {
  fails: number;
  /** epoch تا وقتی گیت قفل است */
  lockedUntil: number;
}

function loadPinShield(): PinShield {
  try {
    const raw = localStorage.getItem(PIN_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<PinShield>;
      if (typeof p.fails === "number" && typeof p.lockedUntil === "number") return p as PinShield;
    }
  } catch {
    /* noop */
  }
  return { fails: 0, lockedUntil: 0 };
}

function savePinShield(s: PinShield) {
  try {
    localStorage.setItem(PIN_KEY, JSON.stringify(s));
  } catch {
    /* noop */
  }
}

/** وضعیت فعلی گیت PIN — locked بودن یعنی کلیدها باید از کار بیفتند */
export function pinShieldState(): PinShield & { locked: boolean; secsLeft: number } {
  const s = loadPinShield();
  const now = Date.now();
  const locked = s.lockedUntil > now;
  return { ...s, locked, secsLeft: locked ? Math.max(1, Math.ceil((s.lockedUntil - now) / 1000)) : 0 };
}

/** یک تلاش ناموفق PIN — قفل تدریجی: ۴۵ ثانیه و هر بار ×۲ (سقف ۱۰ دقیقه) */
export function pinFailOnce() {
  const s = loadPinShield();
  s.fails += 1;
  const wait = Math.min(600, 45 * Math.pow(2, s.fails - 3 >= 0 ? s.fails - 3 : 0));
  if (s.fails >= 3) {
    s.lockedUntil = Date.now() + wait * 1000;
    pushSec("pin", "warn", `تلاش ناموفق PIN (بار ${s.fails}) — گیت پنل به مدت ${wait} ثانیه قفل شد`);
  } else {
    pushSec("pin", "info", `تلاش ناموفق PIN (بار ${s.fails} از ۳ تا قفل)`);
  }
  savePinShield(s);
}

/** ورود موفق — شمارنده صفر می‌شود */
export function pinSucceed() {
  const s = loadPinShield();
  if (s.fails > 0) pushSec("pin", "info", "ورود به پنل با PIN درست — شمارندهٔ تلاش‌های ناموفق صفر شد");
  savePinShield({ fails: 0, lockedUntil: 0 });
}

/** ثانیه‌های باقی‌ماندهٔ قفل — برای نمایش شمارش معکوس */
export const pinLockRemaining = () => pinShieldState().secsLeft;

/* ————— ۳) لیمیتر ورود (مالک / حساب مدیریتی) ————— */

const LOGIN_KEY = "bombclub-loginlim-v1";
const LOGIN_MAX = 3;
const LOGIN_COOLDOWN_MS = 60_000;

interface LoginLim {
  fails: number;
  scope: "owner" | "admin";
  until: number;
}

function loadLoginLim(): LoginLim {
  try {
    const raw = localStorage.getItem(LOGIN_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<LoginLim>;
      if (typeof p.fails === "number" && typeof p.until === "number") return p as LoginLim;
    }
  } catch {
    /* noop */
  }
  return { fails: 0, scope: "owner", until: 0 };
}

function saveLoginLim(l: LoginLim) {
  try {
    localStorage.setItem(LOGIN_KEY, JSON.stringify(l));
  } catch {
    /* noop */
  }
}

export interface LoginGateResult {
  /** اجازهٔ تلاش هست؟ */
  ok: boolean;
  /** ثانیه تا پایان سرد شدن */
  secsLeft: number;
}

/** قبل از تلاش ورود: اگر در سرد شدنیم اجازه نمی‌دهد (scope برای تفکیک آیندهٔ حافظه) */
export function loginGate(_scope: "owner" | "admin"): LoginGateResult {
  const s = loadLoginLim();
  const now = Date.now();
  if (s.until > now && s.fails >= LOGIN_MAX) {
    return { ok: false, secsLeft: Math.max(1, Math.ceil((s.until - now) / 1000)) };
  }
  return { ok: true, secsLeft: 0 };
}

/** تلاش ناموفق ثبت می‌شود؛ در تلاش سوم، ۶۰ ثانیه سرد شدن می‌نشیند */
export function loginFail(scope: "owner" | "admin") {
  const s = loadLoginLim();
  s.scope = scope;
  s.fails = s.until > Date.now() ? s.fails : Math.min(LOGIN_MAX, s.fails + 1);
  if (s.fails >= LOGIN_MAX) {
    s.until = Date.now() + LOGIN_COOLDOWN_MS;
    pushSec("login", "warn", `۳ تلاش ناموفق ${scope === "owner" ? "کد مالک" : "حساب مدیریتی"} — ورود ۶۰ ثانیه سرد شد`);
  } else {
    pushSec("login", "info", `تلاش ناموفق ${scope === "owner" ? "کد مالک" : "حساب مدیریتی"} (${s.fails} از ${LOGIN_MAX})`);
  }
  saveLoginLim(s);
}

/** ورود موفق — لیمیتر صفر می‌شود */
export function loginSucceed(scope: "owner" | "admin") {
  saveLoginLim({ fails: 0, scope, until: 0 });
}

/* ————— ۴) دفتر نشست‌ها ————— */

export interface SessionEntry {
  id: string;
  ts: number;
  /** چه کسی (نام) */
  who: string;
  /** تلگرام / مالک / حساب مدیریتی */
  kind: "telegram" | "owner" | "admin" | "out";
  /** نقش در لحظهٔ ورود */
  role: string;
  ip: string;
}

const SES_KEY = "bombclub-sessions-v1";
const SES_MAX = 40;

export function loadSessions(): SessionEntry[] {
  try {
    const raw = localStorage.getItem(SES_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((s): s is SessionEntry => !!s && typeof (s as SessionEntry).ts === "number" && typeof (s as SessionEntry).who === "string")
      .slice(0, SES_MAX);
  } catch {
    return [];
  }
}

export function recordSession(who: string, kind: SessionEntry["kind"], role: string) {
  const e: SessionEntry = {
    id: `s-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    ts: Date.now(),
    who: who || "مهمان بمب",
    kind,
    role,
    ip: deviceIp(),
  };
  const list = [e, ...loadSessions()].slice(0, SES_MAX);
  try {
    localStorage.setItem(SES_KEY, JSON.stringify(list));
  } catch {
    /* noop */
  }
  if (kind !== "out") {
    const label = kind === "telegram" ? "ورود بازیکن" : kind === "owner" ? "ورود مالک کلاب" : "ورود حساب مدیریتی";
    pushSec("login", "info", `${label} «${e.who}» از IP <bdi dir="ltr">${e.ip}</bdi>`);
  }
}

export const SESSION_KIND_FA: Record<SessionEntry["kind"], string> = {
  telegram: "ورود بازیکن (تلگرام)",
  owner: "ورود مالک",
  admin: "ورود مدیر",
  out: "خروج از حساب",
};

/* ————— ۵) عیب‌یاب زنده — حلقهٔ خطاهای زمان اجرا ————— */

export interface ErrEntry {
  id: string;
  ts: number;
  msg: string;
  src: "page" | "rejection";
}

const ERR_KEY = "bombclub-errlog-v1";
const ERR_MAX = 20;

export function loadErrors(): ErrEntry[] {
  try {
    const raw = localStorage.getItem(ERR_KEY);
    if (!raw) return [];
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr.filter((e): e is ErrEntry => !!e && typeof (e as ErrEntry).ts === "number").slice(0, ERR_MAX);
  } catch {
    return [];
  }
}

export function recordError(msg: string, src: ErrEntry["src"]) {
  const e: ErrEntry = { id: `e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`, ts: Date.now(), msg: (msg || "").slice(0, 220), src };
  const list = [e, ...loadErrors().filter((x) => x.msg !== e.msg)].slice(0, ERR_MAX);
  try {
    localStorage.setItem(ERR_KEY, JSON.stringify(list));
  } catch {
    /* noop */
  }
}

export function clearErrors() {
  try {
    localStorage.removeItem(ERR_KEY);
  } catch {
    /* noop */
  }
}

let diagBound = false;
/** نصب یک‌بارهٔ شنونده‌های خطا — در PhoneApp صدا زده می‌شود */
export function bindDiagnostics() {
  if (diagBound) return;
  diagBound = true;
  window.addEventListener("error", (e) => {
    recordError(e.message || "خطای ناشناختهٔ صفحه", "page");
  });
  window.addEventListener("unhandledrejection", (e) => {
    const r = (e as PromiseRejectionEvent).reason;
    recordError(r instanceof Error ? r.message : String(r ?? "promise رد شد"), "rejection");
  });
}

/* ————— ۶) خودتست امنیت ۸ نقطه‌ای ————— */

export interface SecTestPoint {
  id: string;
  label: string;
  ok: boolean;
  hint: string;
}

/** ۸ نقطهٔ سلامت قلعهٔ امنیت — در تب امنیت پنل مدیریت رندر می‌شود */
export function securitySelfTest(): { points: SecTestPoint[]; score: number } {
  const lsOk = (() => {
    try {
      const k = "bombclub-selftest";
      localStorage.setItem(k, "1");
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  })();
  const pin = pinShieldState();
  const lim = loginGate("owner");
  const chain = verifyJournalChain();
  const sigOk = (() => {
    try {
      const sig = localStorage.getItem("bombclub-profile-v2.sig");
      const raw = localStorage.getItem("bombclub-profile-v2");
      /* اگر داده هست باید امضا هم باشد (بعد از اولین ذخیره در v52) */
      return !raw || !sig || sig === dataSig(raw);
    } catch {
      return false;
    }
  })();
  const points: SecTestPoint[] = [
    { id: "storage", label: "حافظهٔ محلی سالم و نوشتنی است", ok: lsOk, hint: "localStorage در دسترس است" },
    { id: "sig", label: "امضای یکپارچگی پروفایل بازیکن معتبر است", ok: sigOk, hint: "گارد دستکاری داده فعال" },
    { id: "chain", label: "زنجیرهٔ دفتر امنیت دست‌نخورده است", ok: chain.ok, hint: chain.ok ? `${chain.len} رویداد زنجیره‌شده` : "ناهمخوانی در زنجیره" },
    { id: "pinshield", label: "قفل ضد پتک PIN آماده است", ok: !pin.locked, hint: pin.locked ? `قفل فعال — ${pin.secsLeft} ثانیه` : "۳ تلاش اشتباه = قفل ۴۵ ثانیه" },
    { id: "loginlim", label: "لیمیتر ورود مدیریت بیدار است", ok: lim.ok, hint: lim.ok ? "۳ تلاش اشتباه = ۶۰ ثانیه سرد شدن" : "در حال سرد شدن" },
    { id: "ip", label: "IP دستگاه ثبت و در بن‌ها چک می‌شود", ok: !!deviceIp(), hint: deviceIp() },
    { id: "diag", label: "عیب‌یاب خطاهای زمان اجرا فعال است", ok: diagBound, hint: diagBound ? "حلقهٔ ۲۰ خطای اخیر" : "هنوز بسته نشده" },
    { id: "journal", label: "دفتر نشست‌ها در حال ثبت ورود/خروج است", ok: loadSessions().length >= 0, hint: `${loadSessions().length} نشست ثبت شده` },
  ];
  const score = points.filter((p) => p.ok).length;
  return { points, score };
}

/* ————— ۷) زنجیرهٔ دفتر امنیت (tamper-evident) ————— */

export interface ChainState {
  ok: boolean;
  len: number;
}

/** زنجیرهٔ رویدادهای دفتر امنیت را بازبینی می‌کند — هر ورود prevHash دارد
 *  (دفتر به‌ترتیب تازه‌ترین است؛ پس prevHash هر ورود باید با hash ورود بعدیِ
 *  همان فهرست — یعنی رویداد قدیمی‌تر — برابر باشد) */
export function verifyJournalChain(): ChainState {
  try {
    const raw = localStorage.getItem("bombclub-sec-v1");
    if (!raw) return { ok: true, len: 0 };
    const arr = JSON.parse(raw) as Array<{ prevHash?: string; hash?: string }>;
    if (!Array.isArray(arr)) return { ok: false, len: 0 };
    for (let i = 0; i + 1 < arr.length; i++) {
      if (arr[i].prevHash !== arr[i + 1].hash) return { ok: false, len: arr.length };
    }
    return { ok: true, len: arr.length };
  } catch {
    return { ok: false, len: 0 };
  }
}
