/**
 * v102 — پیشنهاد ویژهٔ امروز فروشگاه (deals of the day)
 * ─────────────────────────────────────────────────────
 * هر روز، `count` قلم از کاتالوگ با هش قطعی (شناسهٔ قلم + تاریخ روز) به‌عنوان
 * «پیشنهاد ویژهٔ امروز» انتخاب می‌شوند و درصد تخفیف استودیو (shopDealPct) می‌گیرند.
 * همین تابع دقیقاً هم در نمایش قیمت فروشگاه و هم در مسیر واقعی خرید (ClubOverlays)
 * مصرف می‌شود تا قیمت نمایش و مبلغ کسر همیشه یکی باشد.
 */
import { STORE_ITEMS, type StoreItem } from "./store";

/** هش قطعی FNV-1a — پایدار بین رفرش‌ها و بین دستگاه‌ها */
const hash32 = (s: string): number => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

/** شناسهٔ روز — با تغییر روز، پیشنهادها عوض می‌شوند */
const dayKey = (): string => new Date().toISOString().slice(0, 10);

/** قلم‌های واجد شرایط پیشنهاد ویژه — مصرفی‌ها و ViP و رایگان‌ها نه */
const DEAL_ELIGIBLE: StoreItem[] = STORE_ITEMS.filter(
  (i) => i.kind !== "health" && i.kind !== "pack" && i.kind !== "vip" && i.price > 0,
);

/** رتبهٔ امروز هر قلم — عدد کوچک‌تر یعنی شانس بیشتر برای پیشنهاد امروز */
const dealRank = (id: string): number => hash32(`${id}::${dayKey()}`) % 100_000;

/** آیا این قلم امروز جزو پیشنهادهای ویژه است؟ */
export function isDailyDeal(id: string, count: number): boolean {
  if (count <= 0) return false;
  const item = STORE_ITEMS.find((i) => i.id === id);
  if (!item || !DEAL_ELIGIBLE.some((i) => i.id === id)) return false;
  const rank = dealRank(id);
  const better = DEAL_ELIGIBLE.filter((i) => i.id !== id && dealRank(i.id) < rank).length;
  return better < count;
}

/** فهرست پیشنهادهای ویژهٔ امروز — مرتب بر اساس قیمت */
export function dailyDeals(count: number): StoreItem[] {
  if (count <= 0) return [];
  return [...DEAL_ELIGIBLE]
    .map((i) => ({ item: i, rank: dealRank(i.id) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, count)
    .map((x) => x.item);
}

/** ثانیهٔ باقی‌مانده تا نیمه‌شب UTC (برای شمارش معکوس) */
export function secsToMidnight(): number {
  const now = new Date();
  const next = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
  return Math.max(0, Math.round((next - now.getTime()) / 1000));
}

/** پرفروش‌های امروز — سه قلم با هش قطعی مستقل از پیشنهاد ویژه (نشان پرفروش) */
export function bestSellerIds(count = 3): string[] {
  return [...DEAL_ELIGIBLE]
    .map((i) => ({ id: i.id, rank: hash32(`${i.id}::best::${dayKey()}`) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, count)
    .map((x) => x.id);
}
