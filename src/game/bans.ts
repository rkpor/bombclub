/* ————————————————— مسدودسازی بازیکن (v33 · v52) —————————————————
   سیستم بنِ کلاب: مدیر از پنل، یک بازیکن را با دلیل و مدت مشخص مسدود
   می‌کند. بن روی همین دستگاه با نام بازیکن یا شناسه چک می‌شود و تا
   پایان مدت، تمام اپ با صفحهٔ «حساب مسدود شد» قفل می‌شود.
   v52: لیست بن با گارد یکپارچگی خزانهٔ امنیت ذخیره می‌شود — دستکاری
   بیرونیِ فهرست بن در دفتر امنیت ثبت می‌شود.
—————————————————————————————————————————————————————————— */

import { guardRead, guardWrite } from "./vault";

export interface BanEntry {
  id: string;
  /** نام بازیکن مسدودشده */
  name: string;
  /** دلیل مسدودی — در صفحهٔ قفل نمایش داده می‌شود */
  reason: string;
  /** زمان شروع بن */
  ts: number;
  /** پایان بن — 0 یعنی دائمی */
  until: number;
  /** چه کسی مسدود کرد */
  by: string;
}

const KEY = "bombclub-bans-v1";

export const BAN_DURATIONS: Array<{ id: string; label: string; ms: number }> = [
  { id: "1h", label: "۱ ساعت", ms: 3600_000 },
  { id: "24h", label: "۲۴ ساعت", ms: 24 * 3600_000 },
  { id: "7d", label: "۷ روز", ms: 7 * 24 * 3600_000 },
  { id: "30d", label: "۳۰ روز", ms: 30 * 24 * 3600_000 },
  { id: "perm", label: "دائمی", ms: 0 },
];

export function loadBans(): BanEntry[] {
  /* v52: خواندن گاردشده — دادهٔ خراب خودترمیم، دستکاری ثبت می‌شود */
  const res = guardRead(
    KEY,
    JSON.parse,
    (v) => Array.isArray(v),
  );
  if (!res.value) return [];
  try {
    const arr = JSON.parse(res.value) as unknown;
    if (!Array.isArray(arr)) return [];
    return arr
      .filter((b): b is BanEntry => !!b && typeof (b as BanEntry).name === "string" && typeof (b as BanEntry).until === "number")
      .slice(0, 60);
  } catch {
    return [];
  }
}

export function saveBans(list: BanEntry[]) {
  guardWrite(KEY, JSON.stringify(list.slice(0, 60)));
}

export const newBanId = () => `ban-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

/** آیا این بن هنوز فعال است؟ (until = 0 یعنی دائمی) */
export const banActive = (b: BanEntry, at: number = Date.now()) => b.until === 0 || b.until > at;

/** بن فعالِ یک بازیکن بر اساس نام — بن دائمی یا جدیدترین بن فعال برنده است */
export function activeBanFor(list: BanEntry[], name: string, at: number = Date.now()): BanEntry | null {
  const n = (name || "").trim().toLowerCase();
  if (!n) return null;
  const hits = list.filter((b) => banActive(b, at) && (b.name || "").trim().toLowerCase() === n);
  if (hits.length === 0) return null;
  hits.sort((a, b) => (a.until === 0 ? -1 : b.until === 0 ? 1 : b.until - a.until));
  return hits[0];
}

/** بن‌های منقضی را از فهرست حذف می‌کند */
export const pruneBans = (list: BanEntry[], at: number = Date.now()) => list.filter((b) => banActive(b, at));

/** زمان باقی‌ماندهٔ بن به فارسی — برای نمایش در صفحهٔ قفل و پنل */
export function banRemaining(b: BanEntry, at: number = Date.now()): string {
  if (b.until === 0) return "دائمی";
  const s = Math.max(0, Math.floor((b.until - at) / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d} روز و ${h} ساعت`;
  if (h > 0) return `${h} ساعت و ${m} دقیقه`;
  if (m > 0) return `${m} دقیقه و ${sec} ثانیه`;
  return `${sec} ثانیه`;
}
