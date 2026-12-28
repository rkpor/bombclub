import type { ReactElement } from 'react';
import { cn } from '@/utils/cn';

/* ————— v41: لوگوی حرفه‌ای هر بازی — آیکون‌های سه‌بعدی SVG با گرادیان، برق و سایهٔ نرم —————
   قبلاً کاور بازی‌ها فقط یک ایموجی بزرگ روی گرادیان ساده بود؛ حالا هر بازی لوگوی
   اختصاصی و طراحیشدهٔ خودش را دارد: حکم (تاج + بادبزن کارت)، شلم (پرتاب ستاره‌دار)،
   اسپیک (پیک براق نقره‌ای)، نرد (تختهٔ سه‌بعدی + تاس)، فوتبال انگشتی (توپ با خطوط حرکت)،
   تورنومنت (جام طلای برگ‌دار) و گنجینه (صندوقچهٔ سکه‌باران). ————— */

interface GameLogoProps {
  id: string;
  /** fallback emoji when a game has no dedicated art */
  emoji?: string;
  size?: number;
  className?: string;
}

/** unique gradient ids per instance are unnecessary — ids are namespaced per game */
const Defs = ({ gid }: { gid: string }) => (
  <defs>
    <linearGradient id={`${gid}-gold`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffe9a8" />
      <stop offset="0.45" stopColor="#f6c453" />
      <stop offset="1" stopColor="#b97e1c" />
    </linearGradient>
    <linearGradient id={`${gid}-silver`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#f4f6fb" />
      <stop offset="0.5" stopColor="#c3cad8" />
      <stop offset="1" stopColor="#8d95a8" />
    </linearGradient>
    <linearGradient id={`${gid}-card`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#ffffff" />
      <stop offset="1" stopColor="#dfe3ee" />
    </linearGradient>
    <linearGradient id={`${gid}-violet`} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#c4b5fd" />
      <stop offset="0.55" stopColor="#8b5cf6" />
      <stop offset="1" stopColor="#5b21b6" />
    </linearGradient>
    <linearGradient id={`${gid}-wood`} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stopColor="#c98a4b" />
      <stop offset="0.5" stopColor="#9a5f28" />
      <stop offset="1" stopColor="#6b3d14" />
    </linearGradient>
    <radialGradient id={`${gid}-glow`} cx="0.5" cy="0.42" r="0.6">
      <stop offset="0" stopColor="rgba(255,255,255,0.28)" />
      <stop offset="0.6" stopColor="rgba(255,255,255,0.06)" />
      <stop offset="1" stopColor="rgba(255,255,255,0)" />
    </radialGradient>
  </defs>
);

/** soft ellipse shadow under every emblem */
const Ground = ({ cy = 106, rx = 34, opacity = 0.4 }: { cy?: number; rx?: number; opacity?: number }) => (
  <ellipse cx="60" cy={cy} rx={rx} ry={7} fill="rgba(0,0,0,1)" opacity={opacity} />
);

/** a small glossy playing card rotated around its own center */
const MiniCard = ({ x, y, rot, gid, pip, pipColor }: { x: number; y: number; rot: number; gid: string; pip: 'spade' | 'heart' | 'diamond' | 'club'; pipColor: string }) => (
  <g transform={`translate(${x} ${y}) rotate(${rot})`}>
    <rect x="-17" y="-24" width="34" height="48" rx="5" fill="rgba(0,0,0,0.35)" opacity="0.45" transform="translate(2.5 3)" />
    <rect x="-17" y="-24" width="34" height="48" rx="5" fill={`url(#${gid}-card)`} stroke="rgba(255,255,255,0.75)" strokeWidth="1" />
    <rect x="-14.5" y="-21.5" width="29" height="43" rx="3.5" fill="none" stroke="rgba(120,90,200,0.18)" strokeWidth="1" />
    {pip === 'spade' && (
      <path d="M0 -13 C -7 -4 -11 0 -11 5 C -11 10 -7 12 -3.5 11 L -5 16 L 5 16 L 3.5 11 C 7 12 11 10 11 5 C 11 0 7 -4 0 -13 Z" fill={pipColor} />
    )}
    {pip === 'heart' && (
      <path d="M0 14 C -11 5 -14 -2 -10 -8 C -6 -13 0 -11 0 -6 C 0 -11 6 -13 10 -8 C 14 -2 11 5 0 14 Z" fill={pipColor} />
    )}
    {pip === 'diamond' && (
      <path d="M0 -14 L 9 0 L 0 14 L -9 0 Z" fill={pipColor} />
    )}
    {pip === 'club' && (
      <g fill={pipColor}>
        <circle cx="0" cy="-7" r="5.4" />
        <circle cx="-5.4" cy="2" r="5.4" />
        <circle cx="5.4" cy="2" r="5.4" />
        <path d="M-1.8 8 L -4 16 L 4 16 L 1.8 8 Z" />
      </g>
    )}
  </g>
);

/** Hokm — golden crown above a fanned trio of cards */
const HokmArt = ({ gid }: { gid: string }) => (
  <>
    <Ground />
    <circle cx="60" cy="58" r="44" fill={`url(#${gid}-glow)`} />
    <MiniCard gid={gid} x={38} y={64} rot={-18} pip="club" pipColor="#16a34a" />
    <MiniCard gid={gid} x={82} y={64} rot={18} pip="diamond" pipColor="#dc2626" />
    <MiniCard gid={gid} x={60} y={60} rot={0} pip="heart" pipColor="#e11d48" />
    {/* crown */}
    <g transform="translate(0 -46)">
      <ellipse cx="60" cy="30" rx="17" ry="4.5" fill="rgba(0,0,0,0.3)" />
      <path
        d="M42 34 L46 18 L53 27 L60 12 L67 27 L74 18 L78 34 C 78 38 70 41 60 41 C 50 41 42 38 42 34 Z"
        fill={`url(#${gid}-gold)`}
        stroke="rgba(255,244,200,0.8)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="60" cy="10.5" r="3" fill="#fde68a" stroke="#b97e1c" strokeWidth="0.8" />
      <circle cx="46" cy="16" r="2.1" fill="#f472b6" stroke="#b97e1c" strokeWidth="0.7" />
      <circle cx="74" cy="16" r="2.1" fill="#60a5fa" stroke="#b97e1c" strokeWidth="0.7" />
      <rect x="42" y="36" width="36" height="4.5" rx="2.2" fill={`url(#${gid}-gold)`} stroke="rgba(255,244,200,0.7)" strokeWidth="0.8" />
    </g>
    <ellipse cx="52" cy="46" rx="14" ry="5" fill="rgba(255,255,255,0.35)" transform="rotate(-18 52 46)" />
  </>
);

/** Shelem — bidding burst: crossed cards with a violet star flash */
const ShelemArt = ({ gid }: { gid: string }) => (
  <>
    <Ground />
    <circle cx="60" cy="58" r="44" fill={`url(#${gid}-glow)`} />
    <MiniCard gid={gid} x={44} y={60} rot={-22} pip="diamond" pipColor="#dc2626" />
    <MiniCard gid={gid} x={76} y={60} rot={22} pip="spade" pipColor="#1e293b" />
    {/* star burst */}
    <g transform="translate(60 44)">
      <path
        d="M0 -16 L 4.2 -5.2 L 16 -4.4 L 7 3 L 10.4 14 L 0 8 L -10.4 14 L -7 3 L -16 -4.4 L -4.2 -5.2 Z"
        fill={`url(#${gid}-violet)`}
        stroke="rgba(232,224,255,0.85)"
        strokeWidth="1.1"
        strokeLinejoin="round"
      />
      <circle cx="0" cy="0" r="3.2" fill="#fde68a" />
    </g>
    <ellipse cx="48" cy="42" rx="12" ry="4.6" fill="rgba(255,255,255,0.32)" transform="rotate(-22 48 42)" />
  </>
);

/** Spades — a big glossy obsidian spade in a silver ring */
const SpadesArt = ({ gid }: { gid: string }) => (
  <>
    <Ground cy={104} rx={30} opacity={0.5} />
    <circle cx="60" cy="56" r="42" fill={`url(#${gid}-glow)`} />
    <circle cx="60" cy="56" r="38" fill="none" stroke={`url(#${gid}-silver)`} strokeWidth="3.4" />
    <circle cx="60" cy="56" r="38" fill="none" stroke="rgba(255,255,255,0.35)" strokeWidth="1" strokeDasharray="2 6" />
    <path
      d="M60 22 C 46 40 36 48 36 60 C 36 70 44 75 51 73 L 47 84 L 73 84 L 69 73 C 76 75 84 70 84 60 C 84 48 74 40 60 22 Z"
      fill="#0b1220"
      stroke={`url(#${gid}-silver)`}
      strokeWidth="2.2"
      strokeLinejoin="round"
    />
    <path d="M52 32 C 46 42 42 48 41 54" fill="none" stroke="rgba(255,255,255,0.5)" strokeWidth="2.6" strokeLinecap="round" />
    <ellipse cx="60" cy="96" rx="20" ry="4" fill={`url(#${gid}-silver)`} opacity="0.85" />
  </>
);

/** Backgammon — a 3D board with pointed triangles, two dice and checkers */
const BackgammonArt = ({ gid }: { gid: string }) => (
  <>
    <Ground cy={104} rx={36} opacity={0.5} />
    {/* board frame */}
    <g transform="translate(60 58) rotate(-8)">
      <rect x="-44" y="-28" width="88" height="56" rx="7" fill={`url(#${gid}-wood)`} stroke="rgba(255,222,170,0.65)" strokeWidth="1.6" />
      <rect x="-38" y="-22" width="76" height="44" rx="4" fill="#122018" />
      {/* points */}
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <g key={i}>
          <path d={`M${-34 + i * 12.4} -20 L ${-28 + i * 12.4} -2 L ${-22 + i * 12.4} -20 Z`} fill={i % 2 ? '#e8dcc0' : '#c0392b'} opacity={i % 2 ? 0.92 : 0.85} />
          <path d={`M${-34 + i * 12.4} 20 L ${-28 + i * 12.4} 2 L ${-22 + i * 12.4} 20 Z`} fill={i % 2 ? '#c0392b' : '#e8dcc0'} opacity={0.85} />
        </g>
      ))}
      {/* bar */}
      <rect x="-2.5" y="-22" width="5" height="44" fill={`url(#${gid}-wood)`} stroke="rgba(255,222,170,0.5)" strokeWidth="0.8" />
      {/* checkers */}
      <circle cx="-28" cy="12" r="5.2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
      <circle cx="-16" cy="12" r="5.2" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
      <circle cx="28" cy="-12" r="5.2" fill="#7c2d12" stroke="#fbbf24" strokeWidth="1" />
      <ellipse cx="-28" cy="10.4" rx="3.4" ry="1.6" fill="rgba(255,255,255,0.75)" />
    </g>
    {/* dice */}
    <g transform="translate(30 88) rotate(12)">
      <rect x="-9" y="-9" width="18" height="18" rx="4.5" fill="rgba(0,0,0,0.4)" transform="translate(2 2.4)" />
      <rect x="-9" y="-9" width="18" height="18" rx="4.5" fill={`url(#${gid}-card)`} stroke="#cbd5e1" strokeWidth="1" />
      {[[0, 0], [-3.6, -3.6], [3.6, 3.6], [-3.6, 3.6], [3.6, -3.6], [0, 3.8]].map(([dx, dy], i) => (
        <circle key={i} cx={dx} cy={dy} r="1.7" fill="#1e293b" />
      ))}
    </g>
    <g transform="translate(88 90) rotate(-14)">
      <rect x="-8" y="-8" width="16" height="16" rx="4" fill="rgba(0,0,0,0.4)" transform="translate(1.8 2.2)" />
      <rect x="-8" y="-8" width="16" height="16" rx="4" fill={`url(#${gid}-card)`} stroke="#cbd5e1" strokeWidth="1" />
      {[[-2.8, -2.8], [2.8, 0], [-2.8, 2.8]].map(([dx, dy], i) => (
        <circle key={i} cx={dx} cy={dy} r="1.6" fill="#dc2626" />
      ))}
    </g>
  </>
);

/** Finger football — a glossy ball with motion arcs on an emerald pitch */
const FootballArt = ({ gid }: { gid: string }) => (
  <>
    <Ground cy={106} rx={34} opacity={0.45} />
    <circle cx="60" cy="58" r="44" fill={`url(#${gid}-glow)`} />
    {/* pitch arcs */}
    <ellipse cx="60" cy="88" rx="42" ry="12" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2" />
    <ellipse cx="60" cy="88" rx="24" ry="7" fill="rgba(16,185,129,0.18)" />
    {/* motion arcs */}
    <path d="M14 44 C 26 30 44 24 60 26" fill="none" stroke="rgba(255,255,255,0.4)" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="1 7" />
    <path d="M20 56 C 32 44 46 40 58 42" fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth="2.2" strokeLinecap="round" strokeDasharray="1 6" />
    {/* ball */}
    <g transform="translate(60 54)">
      <circle cx="2" cy="3" r="24" fill="rgba(0,0,0,0.42)" />
      <circle cx="0" cy="0" r="24" fill={`url(#${gid}-card)`} stroke="#cbd5e1" strokeWidth="1.2" />
      <path d="M0 -11 L 10.5 -3.6 L 6.4 8.6 L -6.4 8.6 L -10.5 -3.6 Z" fill="#111827" />
      <path d="M0 -24 L 0 -11 M10.5 -3.6 L 22.8 -7.4 M6.4 8.6 L 13.8 19.4 M-6.4 8.6 L -13.8 19.4 M-10.5 -3.6 L -22.8 -7.4" stroke="#111827" strokeWidth="2.4" />
      <path d="M-12 -14 C -6 -20 2 -22 9 -19" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2.8" strokeLinecap="round" />
    </g>
    {/* mini goal */}
    <g transform="translate(96 76)" opacity="0.9">
      <rect x="-12" y="-10" width="24" height="16" rx="2" fill="none" stroke="rgba(255,255,255,0.65)" strokeWidth="1.6" />
      <path d="M-12 -10 L 12 6 M-4 -10 L 12 2 M4 -10 L 12 -2 M-12 -2 L 12 6 M-12 6 L 12 6" stroke="rgba(255,255,255,0.4)" strokeWidth="0.8" />
    </g>
  </>
);

/** Tournament — golden laurel cup */
const TournamentArt = ({ gid }: { gid: string }) => (
  <>
    <Ground cy={104} rx={32} opacity={0.5} />
    <circle cx="60" cy="54" r="44" fill={`url(#${gid}-glow)`} />
    {/* rays */}
    <g stroke="rgba(253,224,71,0.4)" strokeWidth="2.4" strokeLinecap="round">
      <path d="M60 8 L 60 16" />
      <path d="M30 20 L 35 27" />
      <path d="M90 20 L 85 27" />
      <path d="M18 46 L 26 48" />
      <path d="M102 46 L 94 48" />
    </g>
    {/* laurels */}
    <g fill="none" stroke={`url(#${gid}-gold)`} strokeWidth="2.4" strokeLinecap="round">
      <path d="M26 74 C 22 62 24 50 32 40" />
      <path d="M94 74 C 98 62 96 50 88 40" />
    </g>
    {[0, 1, 2, 3].map((i) => (
      <g key={i} fill="#f6c453">
        <ellipse cx={27 - i * 0.4} cy={66 - i * 9} rx="3.4" ry="1.9" transform={`rotate(${-52 + i * 8} ${27 - i * 0.4} ${66 - i * 9})`} />
        <ellipse cx={93 + i * 0.4} cy={66 - i * 9} rx="3.4" ry="1.9" transform={`rotate(${52 - i * 8} ${93 + i * 0.4} ${66 - i * 9})`} />
      </g>
    ))}
    {/* cup */}
    <g transform="translate(60 52)">
      <ellipse cx="0" cy="40" rx="18" ry="4.6" fill="rgba(0,0,0,0.35)" />
      <path d="M-9 34 L 9 34 L 12 42 L -12 42 Z" fill={`url(#${gid}-gold)`} stroke="rgba(255,244,200,0.7)" strokeWidth="0.9" />
      <rect x="-14" y="42" width="28" height="7" rx="3" fill={`url(#${gid}-gold)`} stroke="rgba(255,244,200,0.75)" strokeWidth="1" />
      <path d="M-24 -22 L 24 -22 C 24 6 12 22 0 22 C -12 22 -24 6 -24 -22 Z" fill={`url(#${gid}-gold)`} stroke="rgba(255,246,214,0.85)" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M-24 -16 C -34 -14 -34 2 -22 4 M24 -16 C 34 -14 34 2 22 4" fill="none" stroke={`url(#${gid}-gold)`} strokeWidth="4" strokeLinecap="round" />
      <path d="M-16 -18 C -16 -4 -10 8 -4 14" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="2.6" strokeLinecap="round" />
      <rect x="-24" y="-26" width="48" height="6" rx="3" fill={`url(#${gid}-gold)`} stroke="rgba(255,246,214,0.8)" strokeWidth="1" />
      <circle cx="0" cy="-34" r="3.4" fill="#fde68a" stroke="#b97e1c" strokeWidth="0.9" />
    </g>
  </>
);

/** Treasure — a coin-spilling chest */
const TreasureArt = ({ gid }: { gid: string }) => (
  <>
    <Ground cy={104} rx={34} opacity={0.5} />
    <circle cx="60" cy="54" r="44" fill={`url(#${gid}-glow)`} />
    {/* sparkles */}
    <g fill="#fde68a">
      <path d="M24 34 l1.8 4.2 4.2 1.8 -4.2 1.8 -1.8 4.2 -1.8 -4.2 -4.2 -1.8 4.2 -1.8 Z" />
      <path d="M96 40 l1.4 3.4 3.4 1.4 -3.4 1.4 -1.4 3.4 -1.4 -3.4 -3.4 -1.4 3.4 -1.4 Z" opacity="0.8" />
    </g>
    {/* coins behind lid */}
    <g>
      <circle cx="52" cy="52" r="6.4" fill={`url(#${gid}-gold)`} stroke="#b97e1c" strokeWidth="0.9" />
      <circle cx="62" cy="49" r="6.4" fill={`url(#${gid}-gold)`} stroke="#b97e1c" strokeWidth="0.9" />
      <circle cx="72" cy="53" r="6.4" fill={`url(#${gid}-gold)`} stroke="#b97e1c" strokeWidth="0.9" />
    </g>
    {/* chest */}
    <g transform="translate(60 62)">
      <rect x="-32" y="-6" width="64" height="40" rx="6" fill={`url(#${gid}-wood)`} stroke="rgba(255,222,170,0.7)" strokeWidth="1.6" />
      <path d="M-32 -6 C -32 -22 -14 -28 0 -28 C 14 -28 32 -22 32 -6 Z" fill={`url(#${gid}-wood)`} stroke="rgba(255,222,170,0.7)" strokeWidth="1.6" />
      <rect x="-32" y="-10" width="64" height="7" rx="2.4" fill="#7c4a12" stroke="rgba(255,222,170,0.55)" strokeWidth="1" />
      <rect x="-6" y="-14" width="12" height="15" rx="3" fill={`url(#${gid}-gold)`} stroke="#8a5a12" strokeWidth="1.1" />
      <circle cx="0" cy="-6" r="2.1" fill="#43210a" />
      <path d="M-26 4 L 26 4 M-26 16 L 26 16" stroke="rgba(60,32,8,0.5)" strokeWidth="2.2" />
      <ellipse cx="-12" cy="-16" rx="9" ry="3.4" fill="rgba(255,255,255,0.3)" transform="rotate(-14 -12 -16)" />
    </g>
    {/* spilled coins */}
    <g>
      <circle cx="36" cy="96" r="5.4" fill={`url(#${gid}-gold)`} stroke="#b97e1c" strokeWidth="0.9" />
      <circle cx="46" cy="100" r="4.6" fill={`url(#${gid}-gold)`} stroke="#b97e1c" strokeWidth="0.8" />
      <circle cx="82" cy="98" r="5.2" fill={`url(#${gid}-gold)`} stroke="#b97e1c" strokeWidth="0.9" />
    </g>
  </>
);

/** v79 — پینت‌بال — گوی رنگ روی پاشش رنگ با دو مادهٔ سفانگر/فیروزه‌ای */
const PaintballArt = ({ gid }: { gid: string }) => (
  <>
    <Ground cy={104} rx={34} opacity={0.5} />
    <circle cx="60" cy="56" r="44" fill={`url(#${gid}-glow)`} />
    {/* پاشش رنگ — سفانگر */}
    <g fill="#ff9a00" opacity="0.95">
      <ellipse cx="44" cy="78" rx="26" ry="20" />
      <ellipse cx="70" cy="88" rx="16" ry="12" />
      <circle cx="26" cy="66" r="6" />
      <circle cx="88" cy="70" r="4.6" />
      <circle cx="34" cy="94" r="3.4" />
    </g>
    {/* پاشش فیروزه‌ای */}
    <g fill="#04b5ab" opacity="0.9">
      <ellipse cx="86" cy="42" rx="15" ry="11" />
      <circle cx="102" cy="34" r="4.4" />
      <circle cx="76" cy="26" r="3.4" />
    </g>
    {/* گوی رنگ اصلی */}
    <g transform="translate(60 50)">
      <circle cx="3" cy="4" r="26" fill="rgba(0,0,0,0.4)" />
      <circle cx="0" cy="0" r="26" fill="#ffb347" stroke="#ffe6b8" strokeWidth="1.6" />
      <path d="M-26 4 C -26 16 -14 25 0 25 C 14 25 26 16 26 4 C 12 14 -12 14 -26 4 Z" fill="#e28a10" opacity="0.75" />
      <ellipse cx="-8" cy="-11" rx="11" ry="7.5" fill="#ffffff" opacity="0.85" transform="rotate(-18 -8 -11)" />
      <circle cx="12" cy="-14" r="4" fill="#ffffff" opacity="0.6" />
    </g>
    {/* گوی کوچک پرنده */}
    <g transform="translate(94 62) rotate(12)">
      <circle r="9" fill="#e3174f" stroke="#ffd1dd" strokeWidth="1.2" />
      <circle cx="-3" cy="-3" r="3" fill="#fff" opacity="0.7" />
    </g>
  </>
);

const ART: Record<string, (p: { gid: string }) => ReactElement> = {
  hokm: HokmArt,
  shelem: ShelemArt,
  spades: SpadesArt,
  backgammon: BackgammonArt,
  football: FootballArt,
  paintball: PaintballArt,
  tournament: TournamentArt,
  treasure: TreasureArt,
};

/** v41 — لوگوی طراحیشدهٔ هر بازی؛ بازی بدون آیکون اختصاصی با ایموجی رندر می‌شود */
export function GameLogo({ id, emoji = '🎮', size = 84, className }: GameLogoProps) {
  const gid = `gl-${id}`;
  const Art = ART[id];
  return (
    <svg
      viewBox="0 0 120 120"
      width={size}
      height={size}
      role="img"
      aria-label={id}
      className={cn('glogo pointer-events-none select-none', className)}
      style={{ filter: 'drop-shadow(0 10px 18px rgba(0,0,0,0.45))' }}
    >
      {Art ? (
        <>
          <Defs gid={gid} />
          <Art gid={gid} />
        </>
      ) : (
        <text x="60" y="86" textAnchor="middle" fontSize="72">
          {emoji}
        </text>
      )}
    </svg>
  );
}
