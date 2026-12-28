import { memo, useId } from "react";

/**
 * MiraClub 5D Royal Emblem:
 * A layered backgammon board (dice + checkers) fused with a royal playing-card fan,
 * crown, spade/heart suits, extruded gold wordmark, depth shadows, specular
 * highlights, glow and floating light particles — all pure vector SVG.
 */
export const MiraLogo = memo(function MiraLogo({ compact = false }: { compact?: boolean }) {
  const uid = useId().replace(/:/g, "");
  const gold = `g-${uid}`;
  const goldDeep = `gd-${uid}`;
  const ivory = `iv-${uid}`;
  const ruby = `rb-${uid}`;
  const emerald = `em-${uid}`;
  const face = `fc-${uid}`;
  const glow = `gl-${uid}`;

  return (
    <div className={`mira-logo ${compact ? "compact" : ""}`}>
      <svg viewBox="0 0 340 214" className="mira-logo-svg" role="img" aria-label="MiraClub — حکم، اسپیک و تخته نرد" direction="ltr">
        <defs>
          <linearGradient id={gold} x1="0" y1="0" x2="0.3" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="28%" stopColor="#ddd3ff" />
            <stop offset="55%" stopColor="#a78bfa" />
            <stop offset="80%" stopColor="#7c3aed" />
            <stop offset="100%" stopColor="#4c1d95" />
          </linearGradient>
          <linearGradient id={goldDeep} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#6d5bb8" />
            <stop offset="100%" stopColor="#241d4d" />
          </linearGradient>
          <linearGradient id={ivory} x1="0.2" y1="0" x2="0.8" y2="1">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="55%" stopColor="#e9e4fb" />
            <stop offset="100%" stopColor="#9d8fd6" />
          </linearGradient>
          <linearGradient id={ruby} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#8fb4ff" />
            <stop offset="45%" stopColor="#4f7bff" />
            <stop offset="100%" stopColor="#1e2f8a" />
          </linearGradient>
          <linearGradient id={emerald} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#68f0a9" />
            <stop offset="55%" stopColor="#128552" />
            <stop offset="100%" stopColor="#053a23" />
          </linearGradient>
          <linearGradient id={face} x1="0" y1="0" x2="0.6" y2="1">
            <stop offset="0%" stopColor="#fffbe8" />
            <stop offset="38%" stopColor="#ffe9a6" />
            <stop offset="62%" stopColor="#e8bb58" />
            <stop offset="100%" stopColor="#b07f22" />
          </linearGradient>
          <radialGradient id={glow} cx="50%" cy="45%" r="55%">
            <stop offset="0%" stopColor="#a78bfa" stopOpacity="0.4" />
            <stop offset="55%" stopColor="#7c3aed" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#000000" stopOpacity="0" />
          </radialGradient>
          <filter id={`sh-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity="0.6" />
          </filter>
          <filter id={`soft-${uid}`} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="2" stdDeviation="2.5" floodColor="#1b0d03" floodOpacity="0.7" />
          </filter>
        </defs>

        {/* ambient halo */}
        <ellipse cx="170" cy="98" rx="150" ry="94" fill={`url(#${glow})`} />

        {/* floating sparkles (5D depth layers) */}
        {[
          [44, 42, 1.6], [296, 52, 1.3], [62, 118, 1.1], [282, 128, 1.7], [110, 24, 0.9],
          [236, 20, 1.1], [318, 92, 0.9], [24, 80, 1.2],
        ].map(([x, y, r], i) => (
          <g key={i} className="logo-spark" style={{ animationDelay: `${i * 0.34}s` }}>
            <path
              d={`M${x} ${y - 8 * r} L${x + 2.4 * r} ${y - 2.4 * r} L${x + 8 * r} ${y} L${x + 2.4 * r} ${y + 2.4 * r} L${x} ${y + 8 * r} L${x - 2.4 * r} ${y + 2.4 * r} L${x - 8 * r} ${y} L${x - 2.4 * r} ${y - 2.4 * r} Z`}
              fill={i % 3 === 0 ? `url(#${emerald})` : `url(#${gold})`}
              opacity="0.85"
            />
          </g>
        ))}

        {/* ——— Card fan (behind, deepest layer) ——— */}
        <g filter={`url(#sh-${uid})`}>
          <g transform="rotate(-23 118 92)">
            <rect x="64" y="46" width="70" height="96" rx="7" fill="#fbf4e2" stroke="#8d6520" strokeWidth="2" />
            <rect x="69" y="51" width="60" height="86" rx="5" fill="none" stroke="#d8b876" strokeWidth="1" />
            <path d="M99 76 C92 88 82 95 82 103 c0 5 4 8 8 8 4 0 7-2 9-5 2 3 5 5 9 5 4 0 8-3 8-8 0-8-10-15-17-24Z" fill="#c82d2d" transform="translate(0,-6) scale(0.72) translate(48,22)" />
            <text x="99" y="60" textAnchor="middle" fontSize="16" fontWeight="900" fill="#c82d2d" fontFamily="Trebuchet MS, sans-serif">A♥</text>
          </g>
          <g transform="rotate(23 222 92)">
            <rect x="206" y="46" width="70" height="96" rx="7" fill="#241d4d" stroke="#8d6520" strokeWidth="0" />
            <rect x="206" y="46" width="70" height="96" rx="7" fill="#241d4d" stroke="#6d5bb8" strokeWidth="2" />
            <rect x="211" y="51" width="60" height="86" rx="5" fill="none" stroke="rgba(196,181,253,0.6)" strokeWidth="1" />
            <path d="M241 71 c-7 5-15 12-15 20 0 5 4 8 8 8 3 0 5-1 7-3 2 2 4 3 7 3 4 0 8-3 8-8 0-8-8-15-15-20Z" fill="#c4b5fd" opacity="0.9" />
            <path d="M241 79 l3 7 8 1 -6 5 2 8 -7-4 -7 4 2-8 -6-5 8-1Z" fill="#4c1d95" opacity="0.9" />
          </g>
        </g>

        {/* ——— Backgammon board (middle depth layer, 5D perspective) ——— */}
        <g filter={`url(#sh-${uid})`}>
          <path d="M96 74 L244 74 L258 122 L82 122 Z" fill={`url(#${goldDeep})`} stroke="#312a5e" strokeWidth="2" />
          <path d="M100 77 L240 77 L253 119 L87 119 Z" fill="#dcd6f2" stroke="#8b78c9" strokeWidth="1.4" />
          {/* board points */}
          {Array.from({ length: 6 }, (_, i) => {
            const x0 = 101 + i * 23.3;
            return (
              <g key={i}>
                <path d={`M${x0} 77 L${x0 + 23.3} 77 L${x0 + 11.65} 99 Z`} fill={i % 2 ? "#6d28d9" : "#312a5e"} opacity="0.92" />
                <path d={`M${x0} 119 L${x0 + 23.3} 119 L${x0 + 11.65} 98 Z`} fill={i % 2 ? "#312a5e" : "#6d28d9"} opacity="0.92" />
              </g>
            );
          })}
          {/* central bar */}
          <rect x="163" y="77" width="14" height="42" fill={`url(#${goldDeep})`} stroke="#1e1940" strokeWidth="1" />
          {/* 3D checkers */}
          {[
            [108, 84, "ivory"], [108, 90, "ivory"], [108, 96, "ivory"],
            [206, 84, "ruby"], [206, 90, "ruby"], [200, 110, "ivory"], [130, 104, "ruby"],
          ].map(([x, y, kind], i) => (
            <g key={i} filter={`url(#soft-${uid})`}>
              <ellipse cx={Number(x)} cy={Number(y) + 2.6} rx="6.4" ry="2.6" fill="#000" opacity="0.32" />
              <circle cx={Number(x)} cy={Number(y)} r="6.2" fill={kind === "ivory" ? `url(#${ivory})` : `url(#${ruby})`} stroke="#463c8c" strokeWidth="0.9" />
              <circle cx={Number(x)} cy={Number(y)} r="3.9" fill="none" stroke={kind === "ivory" ? "#9d8fd6" : "#c7d7ff"} strokeWidth="0.7" opacity="0.75" />
              <path d={`M${Number(x) - 4} ${Number(y) - 2.6} a4.4 4.4 0 0 1 5.4 -0.6`} stroke="#fff" strokeWidth="1.1" opacity="0.7" fill="none" />
            </g>
          ))}
          {/* two 3D dice sitting on the board */}
          {[[150, 60, 17], [176, 57, 15]].map(([x, y, s], i) => (
            <g key={i} filter={`url(#sh-${uid})`} transform={`rotate(${i ? 8 : -9} ${x} ${y})`}>
              <path d={`M${x} ${y} l${s} -5 l0 ${s} l${-s} 5 Z`} fill="#a78bfa" stroke="#241d4d" strokeWidth="1" />
              <path d={`M${x + s} ${y - 5} l${s * 0.62} 4 l0 ${s} l${-s * 0.62} -4 Z`} fill="#6d5bb8" stroke="#241d4d" strokeWidth="1" />
              <rect x={x} y={y} width={s} height={s} rx="2.6" fill="#fffdf4" stroke="#312a5e" strokeWidth="1.2" />
              <circle cx={Number(x) + 4.5} cy={Number(y) + 4.5} r="1.6" fill="#c0242f" />
              <circle cx={Number(x) + Number(s) - 4.5} cy={Number(y) + 4.5} r="1.6" fill="#1c2430" />
              <circle cx={Number(x) + Number(s) / 2} cy={Number(y) + Number(s) / 2} r="1.6" fill="#c0242f" />
              <circle cx={Number(x) + 4.5} cy={Number(y) + Number(s) - 4.5} r="1.6" fill="#1c2430" />
              <circle cx={Number(x) + Number(s) - 4.5} cy={Number(y) + Number(s) - 4.5} r="1.6" fill="#c0242f" />
            </g>
          ))}
        </g>

        {/* ——— Central crest: spade shield with crown (front depth layer) ——— */}
        <g filter={`url(#sh-${uid})`}>
          <circle cx="170" cy="74" r="31" fill="#17132e" stroke={`url(#${gold})`} strokeWidth="3" />
          <circle cx="170" cy="74" r="25.5" fill="none" stroke="#c4b5fd" strokeWidth="0.9" strokeDasharray="3 3" opacity="0.75" />
          <path
            d="M170 54 c-6 8-16 15-16 23 0 5 4 8 8 8 3 0 5-1.4 6.3-3 -.4 3.6-1.6 6.3-4.3 8.6h12c-2.7-2.3-3.9-5-4.3-8.6 1.3 1.6 3.3 3 6.3 3 4 0 8-3 8-8 0-8-10-15-16-23Z"
            fill={`url(#${gold})`}
            stroke="#312a5e"
            strokeWidth="1.4"
          />
          {/* nested die inside spade */}
          <g transform="translate(163.5, 66) rotate(-9 6.5 6.5)">
            <rect x="0" y="0" width="13" height="13" rx="2.6" fill="#fffdf3" stroke="#312a5e" strokeWidth="1.1" />
            <circle cx="4" cy="4" r="1.25" fill="#c0242f" />
            <circle cx="9" cy="4" r="1.25" fill="#1c2430" />
            <circle cx="6.5" cy="6.5" r="1.2" fill="#c0242f" />
            <circle cx="4" cy="9" r="1.25" fill="#1c2430" />
            <circle cx="9" cy="9" r="1.25" fill="#c0242f" />
          </g>
          {/* crown */}
          <g filter={`url(#sh-${uid})`}>
            <path d="M149 47 L145 30 L158 39 L170 24 L182 39 L195 30 L191 47 Z" fill={`url(#${face})`} stroke="#7a5310" strokeWidth="1.7" strokeLinejoin="round" />
            <rect x="149" y="45" width="42" height="6" rx="2" fill="#fff4c9" stroke="#7a5310" strokeWidth="1.3" />
            <circle cx="145" cy="28" r="2.5" fill={`url(#${gold})`} stroke="#7a5310" strokeWidth="0.8" />
            <circle cx="170" cy="21" r="2.7" fill={`url(#${gold})`} stroke="#7a5310" strokeWidth="0.8" />
            <circle cx="195" cy="28" r="2.5" fill={`url(#${gold})`} stroke="#7a5310" strokeWidth="0.8" />
            <circle cx="170" cy="48" r="2.2" fill={`url(#${ruby})`} stroke="#7a5310" strokeWidth="0.7" />
            <circle cx="158" cy="48" r="1.6" fill={`url(#${emerald})`} />
            <circle cx="182" cy="48" r="1.6" fill={`url(#${emerald})`} />
          </g>
        </g>

        {/* ——— Wings / flourishes ——— */}
        <g opacity="0.85">
          <path d="M32 74 Q68 56 100 68 Q78 80 52 88 Q78 87 104 80" fill="none" stroke={`url(#${gold})`} strokeWidth="2.4" strokeLinecap="round" />
          <path d="M308 74 Q272 56 240 68 Q262 80 288 88 Q262 87 236 80" fill="none" stroke={`url(#${gold})`} strokeWidth="2.4" strokeLinecap="round" />
        </g>

        {/* ——— 5D extruded wordmark ——— */}
        <g textAnchor="middle" fontFamily="Lalezar, 'Trebuchet MS', sans-serif" fontSize="46" letterSpacing="1.4">
          {[10, 8, 6, 4.5, 3, 1.6].map((dy, i) => (
            <text key={i} x="170" y={157 + dy} fill={i > 3 ? "#241d4d" : "#463c8c"} opacity={i > 3 ? 0.55 : 0.95}>
              MiraClub
            </text>
          ))}
          <text x="170" y="155" fill="none" stroke="#1e1940" strokeWidth="5" strokeLinejoin="round">MiraClub</text>
          <text x="170" y="154" fill={`url(#${face})`} stroke="#463c8c" strokeWidth="1.4">MiraClub</text>
          <text x="170" y="154" fill="none" stroke="#fffbe6" strokeWidth="0.55" opacity="0.8">MiraClub</text>
        </g>

        {/* specular sweep across the wordmark */}
        <g style={{ mixBlendMode: "screen" }} opacity="0.6">
          <polygon points="96,126 128,190 168,190 136,126" fill="#fff" opacity="0.16" transform="skewX(-14)" />
        </g>
      </svg>
    </div>
  );
});
