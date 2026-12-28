/**
 * v83 — نشان سپری رنک‌ها (Rank Shield) — «به‌جای رنک‌ها در پروفایل و نام کاربری از این مدل‌ها استفاده کن»
 * v84 — قانون حرفه‌ای کاربر: «رنک برنز نوشته VIP — فیکس کن، فقط کاربران VIP آیکونشون VIP باشه»
 * ─────────────────────────────────────────────
 * بازآفرینی دقیق مدلِ نشان ارسالی کاربر: سپر شش‌ضلعی براق با دو بال گسترده و
 * تاج سه‌دندانه بالای سر، ردیف ستاره و — فقط برای اعضای واقعی ViP — واژهٔ «VIP».
 * سه مدل مرجعِ همان عکس: طلایی ۳★، برنزی ۲★، نقره‌ای ۱★ — و برای تیرهای دیگر
 * رنکِ بازی‌ها (آهنی، پلاتینی، الماسی، افسانه‌ای) همان هنر با پالت همان تیر.
 * v84: پیش‌فرض prop یعنی بدون واژهٔ VIP؛ نشان‌های رنک بازی و نشان لول هرگز VIP
 * نمی‌گویند و ستاره‌هایشان وسط سینهٔ سپر می‌نشیند. فقط نشان‌های عضویت ViP
 * (چیپ رنک ViP، مدال آواتار و مدال نوار بالای عضو) vipWord می‌گیرند.
 * همهٔ هنر SVG برداری است — در هر اندازه‌ای از ۱۴px چت تا ۵۸px پروفایل شارپ می‌ماند
 * و برخلاف گیف‌ها هیچ درخواست شبکه‌ای ندارد.
 */
import type { BadgeTier } from "@/game/levelBadge";
import { BADGE_TIERS } from "@/game/levelBadge";

export interface ShieldPalette {
  /** گرادیان بدنهٔ سپر (رو به بالا روشن، پایین تیره) */
  face: [string, string];
  /** خط دور سپر و تاج */
  rim: [string, string];
  /** پرهای بال — جلوهٔ سه‌بعدی */
  wing: [string, string];
  /** ستاره‌ها و واژهٔ VIP */
  star: string;
  /** سایهٔ رنگی پشت نشان */
  glow: string;
  /** نام فارسی مدل — برای tooltip */
  fa: string;
  en: string;
}

/* ————— پالت‌ها — سه مدل مرجع عکس اول، بقیه برای تیرهای رنک بازی‌ها ————— */
export const SHIELD_VARIANTS: Record<string, ShieldPalette> = {
  gold: {
    face: ["#ffe27a", "#e8a413"], rim: ["#fff3bd", "#c97f0a"],
    wing: ["#fff6c8", "#f5c14a"], star: "#fff3b0", glow: "rgba(255,205,80,.55)",
    fa: "ViP طلایی", en: "Golden ViP",
  },
  bronze: {
    face: ["#f0b98a", "#9c5f31"], rim: ["#ffe0bd", "#7a451f"],
    wing: ["#ffd9b3", "#cf9257"], star: "#ffdcb0", glow: "rgba(214,140,80,.5)",
    fa: "ViP برنزی", en: "Bronze ViP",
  },
  silver: {
    face: ["#eef2f7", "#9aa7b6"], rim: ["#ffffff", "#7d8b9c"],
    wing: ["#f9fbfe", "#c3cedb"], star: "#e8eef5", glow: "rgba(190,205,225,.5)",
    fa: "ViP نقره‌ای", en: "Silver ViP",
  },
  iron: {
    face: ["#c9d2dc", "#5f6b78"], rim: ["#e6edf4", "#414c58"],
    wing: ["#dfe6ee", "#8b98a6"], star: "#d9e2ec", glow: "rgba(150,165,185,.45)",
    fa: "آهنی", en: "Iron",
  },
  platinum: {
    face: ["#a9f2dd", "#17997f"], rim: ["#dcfff3", "#0e7a66"],
    wing: ["#d8fff2", "#6adec2"], star: "#d2ffee", glow: "rgba(80,220,180,.5)",
    fa: "پلاتینی", en: "Platinum",
  },
  diamond: {
    face: ["#a9c6ff", "#2f5fe0"], rim: ["#dfeaff", "#1c3ea8"],
    wing: ["#e6efff", "#7fa6ff"], star: "#dcebff", glow: "rgba(110,150,255,.55)",
    fa: "الماسی", en: "Diamond",
  },
  legend: {
    face: ["#ffb184", "#cf2214"], rim: ["#ffddc2", "#9e1508"],
    wing: ["#ffe3c6", "#ff9c72"], star: "#ffd9c0", glow: "rgba(255,110,70,.6)",
    fa: "افسانه‌ای", en: "Legendary",
  },
};

/** سه مدل مرجع عکس کاربر — طلایی ۳★، برنزی ۲★، نقره‌ای ۱★ */
export const VIP_SHIELD_TIERS = ["gold", "bronze", "silver"] as const;
export type VipShieldTier = (typeof VIP_SHIELD_TIERS)[number];

/** ستارهٔ هر مدل — دقیقاً مطابق عکس ارسالی */
export const VIP_SHIELD_STARS: Record<VipShieldTier, number> = { gold: 3, bronze: 2, silver: 1 };

/**
 * نگاشت تیر رنک بازی (RANK_TIERS) به مدل سپری + تعداد ستاره.
 * منطق ستاره از خود مدل می‌آید: خانوادهٔ نقره‌ای ۱★، برنزی ۲★، طلایی به بالا ۳★.
 */
export function shieldForRankTierId(id: string): { variant: ShieldPalette; stars: number; key: string } {
  switch (id) {
    case "iron": return { variant: SHIELD_VARIANTS.iron, stars: 1, key: "iron" };
    case "bronze": return { variant: SHIELD_VARIANTS.bronze, stars: 2, key: "bronze" };
    case "silver": return { variant: SHIELD_VARIANTS.silver, stars: 1, key: "silver" };
    case "gold": return { variant: SHIELD_VARIANTS.gold, stars: 3, key: "gold" };
    case "platinum": return { variant: SHIELD_VARIANTS.platinum, stars: 2, key: "platinum" };
    case "diamond": return { variant: SHIELD_VARIANTS.diamond, stars: 3, key: "diamond" };
    case "legend": return { variant: SHIELD_VARIANTS.legend, stars: 3, key: "legend" };
    default: return { variant: SHIELD_VARIANTS.silver, stars: 1, key: "silver" };
  }
}

/* ————— هندسهٔ هنر — viewBox ثابت ۱۰۰×۸۰ — ————— */
const SHIELD_BODY = "M50 12 L72 19 L72 44 Q72 62 50 74 Q28 62 28 44 L28 19 Z";
const SHIELD_INNER = "M50 17.5 L67.5 23.2 L67.5 44 Q67.5 58.8 50 68.6 Q32.5 58.8 32.5 44 L32.5 23.2 Z";

/** یک بال — با اسکیل منفی برای قرینه */
function Wing({ flip }: { flip?: boolean }) {
  return (
    <g transform={flip ? "translate(100 0) scale(-1 1)" : undefined}>
      {/* پرهای لایه‌لایه از پایین به بالا */}
      <path d="M34 30 C22 22 12 18 2 19 C8 24 11 27 12 31 C7 31 4 32 1 34 C6 37 10 39 14 41 C10 43 8 45 6 47 C13 49 22 48 30 44 Z" />
      <path d="M33 34 C24 30 15 28 7 30 C11 33 14 36 15 39 C11 40 8 42 6 44 C12 45 19 45 26 42 Z" opacity="0.75" />
    </g>
  );
}

/* مسیر کامل تاج (پایهٔ تاج روی لبهٔ سپر می‌نشیند) */
const CrownAllPath = "M35 13.5 L40.5 3.5 L46 10 L50 2.5 L54 10 L59.5 3.5 L65 13.5 Q50 9 35 13.5 Z";

export function RankShield({
  variant,
  stars = 1,
  size = 24,
  className,
  title,
  glow = true,
  /** v84: واژهٔ VIP فقط روی نشانِ عضویت واقعی ViP — رنک‌های بازی هرگز VIP نمی‌گویند */
  vipWord = false,
}: {
  variant: ShieldPalette;
  /** ۱ تا ۳ ستاره روی سینهٔ سپر */
  stars?: number;
  /** اندازهٔ نهایی نشان بر حسب پیکسل — عرضی */
  size?: number;
  className?: string;
  title?: string;
  /** هالهٔ رنگی پشت نشان */
  glow?: boolean;
  /** v84: true فقط برای نشان‌های عضویت ViP — پیش‌فرض false */
  vipWord?: boolean;
}) {
  const n = Math.max(1, Math.min(3, Math.round(stars || 1)));
  const uid = `${variant.en}-${n}`.replace(/[^a-zA-Z0-9-]/g, "");
  const h = Math.round((size * 80) / 100);
  const starXs = n === 1 ? [50] : n === 2 ? [44, 56] : [39.5, 50, 60.5];
  /* v84: بدون واژهٔ VIP ستاره‌ها وسط سینهٔ سپر می‌نشینند تا سپر خالی به نظر نرسد */
  const starY = vipWord ? 27.5 : 36;
  return (
    <svg
      viewBox="0 0 100 80"
      width={size}
      height={h}
      className={className}
      role="img"
      aria-label={title ?? variant.fa}
      style={glow ? { filter: `drop-shadow(0 1px 5px ${variant.glow})` } : undefined}
    >
      {title ? <title>{title}</title> : null}
      <defs>
        <linearGradient id={`rs-face-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={variant.face[0]} />
          <stop offset="100%" stopColor={variant.face[1]} />
        </linearGradient>
        <linearGradient id={`rs-rim-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={variant.rim[0]} />
          <stop offset="100%" stopColor={variant.rim[1]} />
        </linearGradient>
        <linearGradient id={`rs-wing-${uid}`} x1="0" y1="1" x2="1" y2="0">
          <stop offset="0%" stopColor={variant.wing[1]} />
          <stop offset="100%" stopColor={variant.wing[0]} />
        </linearGradient>
        <linearGradient id={`rs-shine-${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="rgba(255,255,255,.85)" />
          <stop offset="45%" stopColor="rgba(255,255,255,.12)" />
          <stop offset="100%" stopColor="rgba(255,255,255,0)" />
        </linearGradient>
      </defs>

      {/* بال‌ها — زیر سپر */}
      <g fill={`url(#rs-wing-${uid})`} stroke={variant.rim[1]} strokeWidth="0.8" strokeOpacity="0.5">
        <Wing />
        <Wing flip />
      </g>

      {/* تاج */}
      <path d={CrownAllPath} fill={`url(#rs-rim-${uid})`} stroke={variant.rim[1]} strokeWidth="0.6" />
      <g fill={variant.star}>
        <circle cx="41.5" cy="8.6" r="1" />
        <circle cx="50" cy="6.4" r="1.15" />
        <circle cx="58.5" cy="8.6" r="1" />
      </g>

      {/* بدنهٔ سپر */}
      <path d={SHIELD_BODY} fill={`url(#rs-face-${uid})`} stroke={`url(#rs-rim-${uid})`} strokeWidth="2.6" strokeLinejoin="round" />
      <path d={SHIELD_INNER} fill="none" stroke="rgba(255,255,255,.55)" strokeWidth="1.1" strokeLinejoin="round" />
      {/* جلوهٔ براق */}
      <path d="M50 12 L72 19 L72 36 Q50 30 28 36 L28 19 Z" fill={`url(#rs-shine-${uid})`} opacity="0.65" />

      {/* ستاره‌ها — v84: با واژهٔ VIP بالای واژه، بدون آن وسط سینهٔ سپر */}
      <g fill={variant.star} stroke="rgba(0,0,0,.28)" strokeWidth="0.5">
        {starXs.map((x, i) => (
          <StarPath key={i} x={x} y={starY} />
        ))}
      </g>

      {/* واژهٔ VIP — v84: فقط روی نشان عضویت واقعی ViP */}
      {vipWord && (
        <text
          x="50" y="44.6"
          textAnchor="middle"
          fontSize="12.2"
          fontWeight="900"
          fontStyle="italic"
          fontFamily="Arial Black, Lalezar, sans-serif"
          fill={variant.star}
          stroke="rgba(0,0,0,.35)"
          strokeWidth="0.55"
          style={{ letterSpacing: "0.5px" }}
        >
          VIP
        </text>
      )}
    </svg>
  );
}

/** ستارهٔ پنج‌پر با مرکز (x,y) و شعاع ~4.6/1.95 */
function StarPath({ x, y }: { x: number; y: number }) {
  const R = 4.6, r = 1.95;
  const pts: string[] = [];
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? R : r;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    pts.push(`${(x + rad * Math.cos(a)).toFixed(2)},${(y + rad * Math.sin(a)).toFixed(2)}`);
  }
  return <path d={`M${pts.join(" L")} Z`} />;
}

/* ————— v83: نگاشت رتبهٔ نشان لول (BadgeTier) به پالت سپری + ستاره ————— */
export function shieldOfBadgeTier(tier: BadgeTier): { variant: ShieldPalette; stars: number } {
  const idx = BADGE_TIERS.findIndex((tr) => tr.id === tier.id);
  const stars = idx <= 3 ? 1 : idx <= 7 ? 2 : 3;
  const variant: ShieldPalette = {
    face: tier.face,
    rim: tier.rim,
    wing: tier.wing ?? tier.face,
    star: tier.rim[0],
    glow: tier.glow,
    fa: tier.fa,
    en: tier.en,
  };
  return { variant, stars };
}
