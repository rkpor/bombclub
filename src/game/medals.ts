/**
 * v72 · v79 — مدال‌های رتبهٔ کلاب
 * ─────────────────────────────────────────────
 * ده نشان حرفه‌ای از هنر وکتوری اختصاصی کلاب (سپر + نشان هندسی + برگ زیتون + گوهر).
 * v79: به درخواست کاربر همهٔ مدال‌های جانوری (اسب تک‌شاخ، گرگ، شیر، اژدها، ققنوس،
 * فرشته و…) با مدل حرفه‌ای تازه جایگزین شدند — دیگر هیچ جانوری در رنک‌ها نیست.
 * هر رتبهٔ نشان لول یک مدال دارد؛ رتبهٔ افسانه‌ای (۱۰۰+) همان فرمان زرین را
 * با حلقهٔ زرین چرخان می‌پوشد. قفسهٔ مدال‌های پروفایل هم از همین فهرست می‌خواند
 * تا مدال‌ها همه‌جا یکسان بمانند.
 */

import m01 from '@/assets/medals/m01.webp';
import m02 from '@/assets/medals/m02.webp';
import m03 from '@/assets/medals/m03.webp';
import m04 from '@/assets/medals/m04.webp';
import m05 from '@/assets/medals/m05.webp';
import m06 from '@/assets/medals/m06.webp';
import m07 from '@/assets/medals/m07.webp';
import m08 from '@/assets/medals/m08.webp';
import m09 from '@/assets/medals/m09.webp';
import m10 from '@/assets/medals/m10.webp';
import { BADGE_TIERS, type BadgeTier } from '@/game/levelBadge';

/** تصویر ده مدال — به ترتیب هنری شیت اصلی */
export const MEDAL_IMGS: string[] = [m01, m02, m03, m04, m05, m06, m07, m08, m09, m10];

/** مدال هر رتبهٔ نشان — ایندکس در MEDAL_IMGS (انتخاب بر اساس حال‌وهوای رنگ رتبه)
 *  v79: مجموعهٔ مدال‌ها کامل حرفه‌ای شد — به درخواست کاربر («اسب و اینجور چیزا حذف کن»)
 *  همهٔ مدال‌های جانوری (تک‌شاخ، گرگ، شیر، اژدها، ققنوس، فرشته…) با نشان‌های
 *  رسمی و حرفه‌ای جایگزین شدند: سپر + نشان هندسی + برگ زیتون + گوهر. */
export const TIER_MEDAL_IDX: Record<string, number> = {
  bronze: 0,   // چرخ‌دندهٔ برنز — شروع مسیر
  rose: 1,     // گل رز
  indigo: 5,   // الماس نیلی
  teal: 8,     // موج فیروزه
  gold: 2,     // ستارهٔ زرین با برگ زیتون
  violet: 3,   // شعلهٔ بنفش
  emerald: 9,  // درخت زندگی
  azure: 7,    // بال‌های آبی
  amethyst: 6, // تاج بنفش‌زرین
  butterfly: 4, // فرمان زرین — رگهٔ زرین
  crown: 4,    // فرمان زرین با حلقهٔ افسانه‌ای
};

export function medalImgOfTier(tier: BadgeTier): string {
  return MEDAL_IMGS[TIER_MEDAL_IDX[tier.id] ?? 0] ?? MEDAL_IMGS[0];
}

/** نام هنری هر مدال — در قفسهٔ مدال‌ها و تولتیپ‌ها (v79: نشان‌های حرفه‌ای) */
export const MEDAL_ART_NAMES: { fa: string; en: string }[] = [
  { fa: 'چرخ‌دندهٔ برنز', en: 'Bronze Cog' },
  { fa: 'گل رز', en: 'Rose Sigil' },
  { fa: 'ستارهٔ زرین', en: 'Golden Star' },
  { fa: 'شعلهٔ بنفش', en: 'Violet Flame' },
  { fa: 'فرمان زرین', en: 'Golden Command' },
  { fa: 'الماس نیلی', en: 'Indigo Diamond' },
  { fa: 'تاج بنفش‌زرین', en: 'Amethyst Crown' },
  { fa: 'بال‌های آبی', en: 'Azure Wings' },
  { fa: 'موج فیروزه', en: 'Teal Wave' },
  { fa: 'درخت زندگی', en: 'Tree of Life' },
];

export interface MedalShelfItem {
  img: string;
  artFa: string;
  artEn: string;
  tierFa: string;
  tierEn: string;
  /** lowest level that unlocks this medal */
  min: number;
  /** true for the legendary 100+ slot */
  legendary: boolean;
}

/** قفسهٔ مدال‌ها — ده خانهٔ یکتا (هر مدال یک خانه) به ترتیب ارتقا؛
 *  سطح باز شدن هر مدال = پایین‌ترین رتبهٔ نشانِ مالکِ آن مدال؛
 *  مدال ققنوس هم فرمان زرین (۹۰+) را باز می‌کند هم رتبهٔ افسانه‌ای ۱۰۰+ را. */
export const MEDAL_SHELF: MedalShelfItem[] = MEDAL_IMGS.map((img, idx) => {
  const tr = BADGE_TIERS.find((t) => (TIER_MEDAL_IDX[t.id] ?? -1) === idx) ?? BADGE_TIERS[0];
  const art = MEDAL_ART_NAMES[idx] ?? MEDAL_ART_NAMES[0];
  const legendary = BADGE_TIERS.some((t) => t.id === 'crown' && TIER_MEDAL_IDX[t.id] === idx);
  return {
    img,
    artFa: art.fa,
    artEn: art.en,
    tierFa: tr.fa,
    tierEn: tr.en,
    min: tr.min,
    legendary,
  };
});

/** ایندکس خانهٔ قفسه برای یک رتبهٔ نشان — همان مدال رتبه */
export function shelfIdxOfTier(tier: BadgeTier): number {
  return TIER_MEDAL_IDX[tier.id] ?? 0;
}
