/**
 * سامانهٔ لول‌بندی بازیکنان BombClub (نسخهٔ ۳۹)
 * ─────────────────────────────────────────────
 * ۱۱ رتبهٔ نشان مطابق جدول مرجع: سپر برنزی (۱–۹) تا تاج افسانه‌ای (۱۰۰+).
 * هر رتبه یک نشان تصویری دارد: سپر، بال، تاج — با قرص عدد لول کنارش.
 * نشان فقط شکلی است و از «سطح کلاب» (levelOf) مشتق می‌شود؛
 * یعنی با هر بازی و برد، XP و لول بالا می‌رود و نشان ارتقا می‌گیرد.
 */

export interface BadgeTier {
  id: string;
  /** پایین‌ترین لول این رتبه */
  min: number;
  /** بالاترین لول این رتبه (Infinity = آخرین رتبه) */
  max: number;
  fa: string;
  en: string;
  /** گرادیان روی سپر */
  face: [string, string];
  /** گرادیان قاب فلزی سپر */
  rim: [string, string];
  gem: string;
  gemDeep: string;
  gemShape: 'triangle' | 'heart' | 'diamond' | 'hexagon' | 'pentagon' | 'round' | 'star' | 'flower' | 'butterfly' | 'none';
  wing: [string, string] | null;
  wingKind: 'none' | 'sm' | 'big' | 'butterfly';
  /** گرادیان قرص عدد لول */
  pill: [string, string];
  /** تاج طلایی روی سپر (رتبهٔ ۸۰–۸۹) */
  crestCrown?: [string, string];
  /** رتبهٔ ۱۰۰: تاج کامل جای سپر */
  crownFull?: [string, string];
  /** رنگ هالهٔ درخشش */
  glow: string;
}

export const BADGE_TIERS: BadgeTier[] = [
  {
    id: 'bronze', min: 1, max: 9, fa: 'سپر برنزی', en: 'Bronze Shield',
    face: ['#cf8f52', '#8a5225'], rim: ['#f6d3a0', '#a06a35'], gem: '#5b3a1a', gemDeep: '#3d2610',
    gemShape: 'triangle', wing: null, wingKind: 'none',
    pill: ['#b57a45', '#7d4d20'], glow: 'rgba(212,146,82,.55)',
  },
  {
    id: 'rose', min: 10, max: 19, fa: 'سپر رز', en: 'Rose Shield',
    face: ['#ff8ab0', '#dd3f78'], rim: ['#ffd6e3', '#e77ba4'], gem: '#9c1c4e', gemDeep: '#6e0f36',
    gemShape: 'heart', wing: ['#ffffff', '#ffc9dd'], wingKind: 'sm',
    pill: ['#ff6fa3', '#d23a70'], glow: 'rgba(255,111,163,.5)',
  },
  {
    id: 'indigo', min: 20, max: 29, fa: 'سپر نیلی', en: 'Indigo Shield',
    face: ['#7f8cff', '#4150d4'], rim: ['#c6cfff', '#6a77f0'], gem: '#1f2f9e', gemDeep: '#141f6b',
    gemShape: 'diamond', wing: ['#ffffff', '#cdd7ff'], wingKind: 'sm',
    pill: ['#7c85ff', '#4752df'], glow: 'rgba(124,133,255,.5)',
  },
  {
    id: 'teal', min: 30, max: 39, fa: 'سپر فیروزه', en: 'Teal Shield',
    face: ['#46d6a9', '#0d9772'], rim: ['#abf3da', '#2bb289'], gem: '#0a5c44', gemDeep: '#063d2e',
    gemShape: 'hexagon', wing: ['#eefff7', '#a5ecd4'], wingKind: 'sm',
    pill: ['#33c69c', '#0c8768'], glow: 'rgba(51,198,156,.5)',
  },
  {
    id: 'gold', min: 40, max: 49, fa: 'سپر زرین', en: 'Golden Shield',
    face: ['#ffca60', '#e29013'], rim: ['#ffeab2', '#d18a1c'], gem: '#8a5510', gemDeep: '#5e390a',
    gemShape: 'diamond', wing: ['#fff8e0', '#ffdf9e'], wingKind: 'sm',
    pill: ['#ffbe4f', '#dd8710'], glow: 'rgba(255,190,79,.55)',
  },
  {
    id: 'violet', min: 50, max: 59, fa: 'سپر بنفش', en: 'Violet Shield',
    face: ['#a66cff', '#6929d6'], rim: ['#dfc9ff', '#8a55f2'], gem: '#381478', gemDeep: '#240c50',
    gemShape: 'pentagon', wing: ['#f5eaff', '#cdb0ff'], wingKind: 'sm',
    pill: ['#9d5aff', '#7128d5'], glow: 'rgba(157,90,255,.5)',
  },
  {
    id: 'emerald', min: 60, max: 69, fa: 'سپر زمردی', en: 'Emerald Shield',
    face: ['#57d84a', '#149028'], rim: ['#bbf3b1', '#2fb03a'], gem: '#0b5816', gemDeep: '#07390e',
    gemShape: 'round', wing: ['#eeffeb', '#b0eeae'], wingKind: 'sm',
    pill: ['#43cb3b', '#128a26'], glow: 'rgba(67,203,59,.5)',
  },
  {
    id: 'azure', min: 70, max: 79, fa: 'بال‌های آبی', en: 'Azure Wings',
    face: ['#4f86ff', '#254dd2'], rim: ['#bcd6ff', '#4c7df0'], gem: '#13379a', gemDeep: '#0c245f',
    gemShape: 'star', wing: ['#e8efff', '#7ea6ff'], wingKind: 'big',
    pill: ['#57a4ff', '#2a64dc'], glow: 'rgba(87,164,255,.55)',
  },
  {
    id: 'amethyst', min: 80, max: 89, fa: 'تاج بنفش‌زرین', en: 'Amethyst Crest',
    face: ['#c26bff', '#7626d4'], rim: ['#f2daff', '#a25cf2'], gem: '#47107c', gemDeep: '#2d0952',
    gemShape: 'flower', wing: ['#ffeacb', '#d9a8ff'], wingKind: 'big',
    crestCrown: ['#ffdf9e', '#e0901c'],
    pill: ['#c55bff', '#8c2cd8'], glow: 'rgba(197,91,255,.55)',
  },
  {
    id: 'butterfly', min: 90, max: 99, fa: 'فرمان زرین', en: 'Golden Butterfly',
    face: ['#ffbf55', '#e28411'], rim: ['#ffecbc', '#cf8418'], gem: '#774106', gemDeep: '#4e2a04',
    gemShape: 'butterfly', wing: ['#ffe6b8', '#f7a83c'], wingKind: 'butterfly',
    pill: ['#ff9f35', '#e2740c'], glow: 'rgba(255,159,53,.55)',
  },
  {
    id: 'crown', min: 100, max: Infinity, fa: 'تاج افسانه‌ای', en: 'Legendary Crown',
    face: ['#ff8a5e', '#c22413'], rim: ['#ffd98e', '#d32714'], gem: '#5e0d06', gemDeep: '#3d0803',
    gemShape: 'none', wing: ['#ffe3c6', '#ff9c72'], wingKind: 'big',
    crownFull: ['#ff9c6e', '#cf2214'],
    pill: ['#ff6146', '#c92215'], glow: 'rgba(255,97,70,.6)',
  },
];

/** رتبهٔ نشانِ یک لول — آخرین رتبه برای ۱۰۰ به بالا */
export function badgeTierOf(level: number): BadgeTier {
  const lv = Math.max(1, Math.min(BRACKET_MAX, Math.floor(level || 1)));
  return BADGE_TIERS.find((tr) => lv <= tr.max) ?? BADGE_TIERS[BADGE_TIERS.length - 1];
}

/** سقف جدول لول‌بندی */
export const BRACKET_MAX = 100;

/** برچسب بازهٔ لول هر رتبه — «۱–۹» … «۱۰۰+» (با ارقام محلی) */
export function bracketLabel(tier: BadgeTier, digits: (s: string | number) => string): string {
  const a = digits(tier.min);
  const b = tier.max === Infinity ? `${digits(BRACKET_MAX)}+` : digits(tier.max);
  return `${a}–${b}`;
}

/* ————— v93: رجیستری کاربران واقعی سرور — لول/آمار ساختگی حذف شد —————
   store.tsx بعد از هر bootstrap این فهرست را پر می‌کند؛ از این‌جا به بعد
   لولِ هر نام از XP واقعی سرور محاسبه می‌شود و برای نام‌های ناشناخته
   (ربات‌های داخل بازی‌ها) «۱» صادقانه نمایش داده می‌شود. */

export interface RealUserEntry {
  id: string;
  name: string;
  photo?: string;
  xp: number;
  wins: number;
  losses: number;
  createdAt: number;
  vip: { until: number; rank: string } | null;
  scores: Record<string, { rating: number; best: number; wins: number; losses: number; plays: number }>;
  followers: number;
  followingCount: number;
}

const realUsersByName = new Map<string, RealUserEntry>();

const normKey = (n: string | undefined | null): string => ((n || '') as string).trim().toLowerCase().replace(/\s+/g, ' ').slice(0, 40);

/** به‌روزرسانی رجیستری از پاسخ bootstrap سرور */
export function setRealUsersIndex(users: RealUserEntry[] | undefined | null): void {
  realUsersByName.clear();
  for (const u of users || []) {
    if (!u || typeof u.name !== 'string' || !u.name.trim()) continue;
    realUsersByName.set(normKey(u.name), u);
  }
}

/** کاربر واقعی سرور با نام (یا null اگر ناشناخته است — مثلاً ربات داخل بازی) */
export function realUserOf(name: string | undefined | null): RealUserEntry | null {
  return realUsersByName.get(normKey(name)) ?? null;
}

/** کل کاربران واقعی رجیستری — برای آمار تجمیعی پنل مدیریت */
export function realUsersAll(): RealUserEntry[] {
  return [...realUsersByName.values()];
}

/** لول واقعی یک نام — از XP سرور؛ نام‌های ناشناخته (ربات‌ها) = ۱ */
export function realLevelOf(name: string | undefined | null): number {
  const u = realUserOf(name);
  if (!u) return 1;
  return Math.floor(Math.max(0, Number(u.xp) || 0) / 250) + 1;
}

/** لول نمایشی کنار نام‌ها — v93: کاملاً واقعی (قبلاً هشِ نام بود) */
export function demoLevelOf(name: string): number {
  return realLevelOf(name);
}
