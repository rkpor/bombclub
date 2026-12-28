import { memo, useId } from "react";
import { Suit, SUIT_RED } from "../game/cards";
import { SUIT_PATH } from "./SuitIcon";

interface CourtProps {
  rank: 11 | 12 | 13;
  suit: Suit;
}

/** Palette tuned to feel like luxury royal playing cards (red suits vs black suits). */
function palette(suit: Suit) {
  const red = SUIT_RED[suit];
  return red
    ? {
        primary: "#b8242a",
        primaryDark: "#7d1419",
        accent: "#1c3354",
        accentLight: "#2c4c78",
        gold: "#dfb24c",
        goldBright: "#f6d77d",
        goldDark: "#966d1f",
        skin: "#f9dfc3",
        skinShade: "#e7be94",
        hair: "#5a321a",
        hairLight: "#864e2b",
        ink: "#261a14",
        suitColor: "#c82d2d",
        bgTop: "#fdf5e2",
        bgBot: "#f2e2be",
      }
    : {
        primary: "#1e2e47",
        primaryDark: "#121d2e",
        accent: "#9f222b",
        accentLight: "#c4353f",
        gold: "#dfb24c",
        goldBright: "#f6d77d",
        goldDark: "#966d1f",
        skin: "#f8dec2",
        skinShade: "#e4b98f",
        hair: "#2b2421",
        hairLight: "#4c413b",
        ink: "#1c1f24",
        suitColor: "#1b2430",
        bgTop: "#f9f4e6",
        bgBot: "#e9dec6",
      };
}

/**
 * Half-figure of the King (شاه): 5-point jewelled crown, bearded royal face,
 * ermine collar, embroidered tunic, raised sword. Drawn in top half (y: 0..95)
 * of a 120×190 court frame; mirrored 180° for classic double-headed card symmetry.
 */
function KingHalf({ suit }: { suit: Suit }) {
  const c = palette(suit);
  return (
    <g>
      {/* Royal cloak & shoulders */}
      <path d="M12 96 C14 74 28 65 60 65 C92 65 106 74 108 96 Z" fill={c.primary} stroke={c.ink} strokeWidth="1.4" />
      {/* Gold embroidered tunic chest */}
      <path d="M36 66 L60 76 L84 66 L90 96 L30 96 Z" fill={c.accent} stroke={c.gold} strokeWidth="1.5" />
      {/* Diagonal sash & chest ornament */}
      <path d="M34 96 L80 68 L87 72 L45 96 Z" fill={c.gold} opacity="0.92" />
      <path d="M60 74 L65 82 L60 90 L55 82 Z" fill={c.goldBright} stroke={c.goldDark} strokeWidth="1" />
      {/* White ermine collar with spots */}
      <path d="M30 66 Q60 76 90 66 Q86 60 60 62 Q34 60 30 66 Z" fill="#fbf7ee" stroke={c.ink} strokeWidth="1.2" />
      <circle cx="42" cy="66" r="1.4" fill={c.ink} />
      <circle cx="52" cy="68" r="1.4" fill={c.ink} />
      <circle cx="68" cy="68" r="1.4" fill={c.ink} />
      <circle cx="78" cy="66" r="1.4" fill={c.ink} />

      {/* Raised royal sword (left side) */}
      <g transform="translate(18, 18)">
        {/* blade */}
        <path d="M5 0 L9 6 L8 42 L2 42 L1 6 Z" fill="#d9e1ea" stroke={c.ink} strokeWidth="1.1" />
        <line x1="5" y1="3" x2="5" y2="41" stroke="#ffffff" strokeWidth="1.1" opacity="0.85" />
        {/* crossguard & pommel */}
        <rect x="-3" y="40" width="16" height="4" rx="1.6" fill={c.gold} stroke={c.ink} strokeWidth="1" />
        <rect x="3" y="44" width="4" height="9" fill={c.primaryDark} stroke={c.ink} strokeWidth="0.9" />
        <circle cx="5" cy="54.5" r="2.8" fill={c.goldBright} stroke={c.ink} strokeWidth="1" />
      </g>
      {/* Gauntleted hand holding hilt */}
      <ellipse cx="23" cy="66" rx="5.5" ry="4.5" fill={c.skin} stroke={c.ink} strokeWidth="1.1" />

      {/* Back hair curls */}
      <path d="M37 36 C33 44 33 56 38 62 L82 62 C87 56 87 44 83 36 Z" fill={c.hair} stroke={c.ink} strokeWidth="1.2" />
      {/* Neck */}
      <rect x="53" y="55" width="14" height="10" rx="3" fill={c.skinShade} />
      {/* Face */}
      <path d="M43 36 C43 28 77 28 77 36 L76 49 C76 58 68 64 60 64 C52 64 44 58 44 49 Z" fill={c.skin} stroke={c.ink} strokeWidth="1.3" />
      {/* Cheek shading */}
      <ellipse cx="48" cy="48" rx="3.2" ry="1.8" fill="#e59685" opacity="0.45" />
      <ellipse cx="72" cy="48" rx="3.2" ry="1.8" fill="#e59685" opacity="0.45" />
      {/* Eyebrows & eyes */}
      <path d="M47 40 Q52 37.5 56 39.5" fill="none" stroke={c.ink} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M64 39.5 Q68 37.5 73 40" fill="none" stroke={c.ink} strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="52" cy="43" r="1.7" fill={c.ink} />
      <circle cx="68" cy="43" r="1.7" fill={c.ink} />
      <circle cx="51.4" cy="42.4" r="0.55" fill="#fff" />
      <circle cx="67.4" cy="42.4" r="0.55" fill="#fff" />
      {/* Nose */}
      <path d="M60 41 L58.6 48.5 L61.4 48.5" fill="none" stroke={c.ink} strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" />
      {/* Royal beard & moustache */}
      <path d="M44 49 C45 60 52 66 60 67 C68 66 75 60 76 49 C72 53 67 54 60 54 C53 54 48 53 44 49 Z" fill={c.hair} stroke={c.ink} strokeWidth="1.1" />
      <path d="M49 51 Q54 48.5 60 52 Q66 48.5 71 51 Q66 55 60 53.5 Q54 55 49 51 Z" fill={c.hairLight} stroke={c.ink} strokeWidth="0.9" />
      {/* Subtle mouth */}
      <path d="M56.5 55.5 Q60 57 63.5 55.5" fill="none" stroke="#a63c3c" strokeWidth="1.2" strokeLinecap="round" />

      {/* 5-point jewelled Crown */}
      <path
        d="M38 33 L35 16 L47 24 L53 12 L60 22 L67 12 L73 24 L85 16 L82 33 Z"
        fill={c.gold}
        stroke={c.ink}
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
      <rect x="38" y="30" width="44" height="5.5" rx="1.6" fill={c.goldBright} stroke={c.ink} strokeWidth="1.2" />
      {/* Crown pearls & gems */}
      <circle cx="35" cy="15" r="2.1" fill={c.goldBright} stroke={c.ink} strokeWidth="0.9" />
      <circle cx="53" cy="11.5" r="2.2" fill={c.goldBright} stroke={c.ink} strokeWidth="0.9" />
      <circle cx="67" cy="11.5" r="2.2" fill={c.goldBright} stroke={c.ink} strokeWidth="0.9" />
      <circle cx="85" cy="15" r="2.1" fill={c.goldBright} stroke={c.ink} strokeWidth="0.9" />
      <circle cx="60" cy="32.7" r="2.1" fill="#c82d2d" stroke={c.ink} strokeWidth="0.7" />
      <circle cx="48" cy="32.7" r="1.6" fill="#2b5fa8" stroke={c.ink} strokeWidth="0.6" />
      <circle cx="72" cy="32.7" r="1.6" fill="#2b5fa8" stroke={c.ink} strokeWidth="0.6" />

      {/* Suit emblem in upper-right corner of the frame */}
      <g transform="translate(88, 10) scale(0.88)">
        <path d={SUIT_PATH[suit]} fill={c.suitColor} />
      </g>
    </g>
  );
}

/**
 * Half-figure of the Queen (بی‌بی): graceful coronet & veil, flowing hair,
 * pearl necklace, embroidered royal gown, red rose held in hand.
 */
function QueenHalf({ suit }: { suit: Suit }) {
  const c = palette(suit);
  return (
    <g>
      {/* Royal veil behind head */}
      <path d="M35 30 C27 48 26 70 30 96 L90 96 C94 70 93 48 85 30 Z" fill={c.primaryDark} opacity="0.22" />
      {/* Royal gown & puffed shoulders */}
      <path d="M14 96 C16 74 30 65 60 65 C90 65 104 74 106 96 Z" fill={c.primary} stroke={c.ink} strokeWidth="1.4" />
      {/* Corset bodice with gold lacing */}
      <path d="M40 67 L60 77 L80 67 L84 96 L36 96 Z" fill={c.accent} stroke={c.gold} strokeWidth="1.4" />
      <path d="M46 72 L74 88 M74 72 L46 88" stroke={c.goldBright} strokeWidth="1.2" opacity="0.85" />
      {/* Lace sweetheart collar */}
      <path d="M36 66 Q48 74 60 71 Q72 74 84 66 Q74 61 60 63 Q46 61 36 66 Z" fill="#fffaf0" stroke={c.goldDark} strokeWidth="1.1" />
      {/* Brooch */}
      <circle cx="60" cy="73" r="3.4" fill={c.goldBright} stroke={c.ink} strokeWidth="1" />
      <circle cx="60" cy="73" r="1.6" fill="#c82d2d" />

      {/* Red rose held on the left */}
      <g transform="translate(15, 34)">
        <path d="M12 42 Q14 26 10 14" fill="none" stroke="#2c7a45" strokeWidth="2" strokeLinecap="round" />
        <path d="M12 31 Q5 27 4 22 Q10 23 12 28 Z" fill="#3a9456" stroke={c.ink} strokeWidth="0.7" />
        <path d="M12 27 Q19 23 20 18 Q14 19 12 24 Z" fill="#3a9456" stroke={c.ink} strokeWidth="0.7" />
        {/* rose blossom */}
        <circle cx="10" cy="11" r="7.5" fill="#d9323a" stroke={c.ink} strokeWidth="1.1" />
        <path d="M6 10 Q10 5 14 10 Q12 15 8 14 Q6 12 10 9" fill="none" stroke="#ffbec0" strokeWidth="1.1" strokeLinecap="round" />
        <circle cx="10" cy="11" r="2.2" fill="#9c161d" />
      </g>
      <ellipse cx="26" cy="74" rx="4.8" ry="4" fill={c.skin} stroke={c.ink} strokeWidth="1" />

      {/* Flowing hair waves */}
      <path
        d="M36 33 C30 43 30 58 37 68 C40 62 43 56 44 50 L76 50 C77 56 80 62 83 68 C90 58 90 43 84 33 C78 24 42 24 36 33 Z"
        fill={c.hair}
        stroke={c.ink}
        strokeWidth="1.2"
      />
      {/* Neck & pearl necklace */}
      <rect x="54.5" y="54" width="11" height="11" rx="3" fill={c.skinShade} />
      <circle cx="52" cy="64" r="1.7" fill="#fffdf8" stroke={c.goldDark} strokeWidth="0.6" />
      <circle cx="56" cy="65.8" r="1.8" fill="#fffdf8" stroke={c.goldDark} strokeWidth="0.6" />
      <circle cx="60" cy="66.5" r="2" fill="#fffdf8" stroke={c.goldDark} strokeWidth="0.6" />
      <circle cx="64" cy="65.8" r="1.8" fill="#fffdf8" stroke={c.goldDark} strokeWidth="0.6" />
      <circle cx="68" cy="64" r="1.7" fill="#fffdf8" stroke={c.goldDark} strokeWidth="0.6" />

      {/* Delicate face */}
      <path d="M44 35 C44 27 76 27 76 35 L75 47 C75 56 67 61 60 61 C53 61 45 56 45 47 Z" fill={c.skin} stroke={c.ink} strokeWidth="1.2" />
      {/* Hair bangs */}
      <path d="M43 36 C47 30 55 29 60 32 C65 29 73 30 77 36 C74 28 46 28 43 36 Z" fill={c.hairLight} />
      {/* Rosy cheeks */}
      <ellipse cx="49" cy="48" rx="3.4" ry="2" fill="#ea8a88" opacity="0.5" />
      <ellipse cx="71" cy="48" rx="3.4" ry="2" fill="#ea8a88" opacity="0.5" />
      {/* Arched brows & expressive eyes */}
      <path d="M48 39.5 Q52.5 37 56.5 39" fill="none" stroke={c.ink} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M63.5 39 Q67.5 37 72 39.5" fill="none" stroke={c.ink} strokeWidth="1.1" strokeLinecap="round" />
      <circle cx="52.5" cy="43" r="1.8" fill={c.ink} />
      <circle cx="67.5" cy="43" r="1.8" fill={c.ink} />
      <circle cx="51.9" cy="42.4" r="0.6" fill="#fff" />
      <circle cx="66.9" cy="42.4" r="0.6" fill="#fff" />
      {/* Nose & red lips */}
      <path d="M60 42 L59 47.5 L61 47.5" fill="none" stroke={c.skinShade} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M55.5 52.5 Q58 51 60 52.2 Q62 51 64.5 52.5 Q60 55.8 55.5 52.5 Z" fill="#c93038" stroke={c.ink} strokeWidth="0.6" />
      {/* Gold earrings */}
      <circle cx="43.5" cy="48" r="2" fill={c.goldBright} stroke={c.ink} strokeWidth="0.7" />
      <circle cx="76.5" cy="48" r="2" fill={c.goldBright} stroke={c.ink} strokeWidth="0.7" />

      {/* Graceful Queen's Tiara / Coronet */}
      <path
        d="M41 31 L43 18 L51 24 L60 11 L69 24 L77 18 L79 31 Z"
        fill={c.gold}
        stroke={c.ink}
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
      <rect x="41" y="28.5" width="38" height="4.8" rx="1.6" fill={c.goldBright} stroke={c.ink} strokeWidth="1.1" />
      <circle cx="60" cy="10.5" r="2.4" fill="#fffdf8" stroke={c.ink} strokeWidth="0.8" />
      <circle cx="43" cy="17.5" r="1.8" fill="#fffdf8" stroke={c.ink} strokeWidth="0.7" />
      <circle cx="77" cy="17.5" r="1.8" fill="#fffdf8" stroke={c.ink} strokeWidth="0.7" />
      <path d="M60 21 L62.4 24.5 L60 27.5 L57.6 24.5 Z" fill="#c82d2d" stroke={c.ink} strokeWidth="0.6" />

      {/* Suit emblem in upper-right corner */}
      <g transform="translate(88, 10) scale(0.88)">
        <path d={SUIT_PATH[suit]} fill={c.suitColor} />
      </g>
    </g>
  );
}

/**
 * Half-figure of the Jack / Knave (سرباز): feathered cavalier cap, youthful face,
 * doublet with shoulder sash, gleaming halberd.
 */
function JackHalf({ suit }: { suit: Suit }) {
  const c = palette(suit);
  return (
    <g>
      {/* Guard doublet & cape */}
      <path d="M14 96 C16 74 30 66 60 66 C90 66 104 74 106 96 Z" fill={c.accent} stroke={c.ink} strokeWidth="1.4" />
      {/* Contrasting chest vest & gold trim */}
      <path d="M37 67 L60 76 L83 67 L88 96 L32 96 Z" fill={c.primary} stroke={c.gold} strokeWidth="1.4" />
      <line x1="60" y1="74" x2="60" y2="96" stroke={c.goldBright} strokeWidth="2" />
      <circle cx="60" cy="80" r="1.8" fill={c.goldBright} stroke={c.ink} strokeWidth="0.6" />
      <circle cx="60" cy="88" r="1.8" fill={c.goldBright} stroke={c.ink} strokeWidth="0.6" />
      {/* Diagonal leather/gold belt */}
      <path d="M30 75 L79 96 L87 96 L36 71 Z" fill={c.gold} stroke={c.ink} strokeWidth="0.9" />
      {/* Ruffled cavalier collar */}
      <path d="M40 66 Q45 72 50 67 Q55 73 60 68 Q65 73 70 67 Q75 72 80 66 Q70 61 60 62 Q50 61 40 66 Z" fill="#fffaf0" stroke={c.ink} strokeWidth="1.1" />

      {/* Halberd (نیزه / تبرزین) on left */}
      <g transform="translate(14, 12)">
        <rect x="7" y="10" width="3" height="72" fill="#8b5a2b" stroke={c.ink} strokeWidth="0.9" />
        {/* spear point */}
        <path d="M8.5 0 L12 14 L5 14 Z" fill="#d9e1ea" stroke={c.ink} strokeWidth="1" />
        {/* curved axe blade */}
        <path d="M10 15 C20 14 23 26 16 35 C14 29 12 27 10 27 Z" fill="#cfd8e2" stroke={c.ink} strokeWidth="1.1" />
        {/* back spike */}
        <path d="M7 19 L1 22 L7 25 Z" fill="#b8c4d0" stroke={c.ink} strokeWidth="0.9" />
        {/* red/gold tassel */}
        <path d="M7 30 L4 39 M8.5 30 L8.5 40 M10 30 L13 39" stroke={c.gold} strokeWidth="1.3" strokeLinecap="round" />
      </g>
      <ellipse cx="22.5" cy="70" rx="5" ry="4.2" fill={c.skin} stroke={c.ink} strokeWidth="1.1" />

      {/* Curly pageboy hair */}
      <path d="M39 36 C34 43 35 55 41 60 L79 60 C85 55 86 43 81 36 Z" fill={c.hair} stroke={c.ink} strokeWidth="1.2" />
      {/* Neck */}
      <rect x="54" y="54" width="12" height="10" rx="3" fill={c.skinShade} />
      {/* Youthful clean-shaven face */}
      <path d="M44 35 C44 27 76 27 76 35 L75 49 C75 57 67 62 60 62 C53 62 45 57 45 49 Z" fill={c.skin} stroke={c.ink} strokeWidth="1.25" />
      {/* Confident eyebrows & eyes */}
      <path d="M47.5 40 L56 39" fill="none" stroke={c.ink} strokeWidth="1.4" strokeLinecap="round" />
      <path d="M64 39 L72.5 40" fill="none" stroke={c.ink} strokeWidth="1.4" strokeLinecap="round" />
      <circle cx="52" cy="43.5" r="1.7" fill={c.ink} />
      <circle cx="68" cy="43.5" r="1.7" fill={c.ink} />
      <circle cx="51.4" cy="42.9" r="0.55" fill="#fff" />
      <circle cx="67.4" cy="42.9" r="0.55" fill="#fff" />
      {/* Nose & determined smile */}
      <path d="M60 41.5 L58.8 48.5 L61.2 48.5" fill="none" stroke={c.ink} strokeWidth="1.1" strokeLinecap="round" />
      <path d="M55 53.5 Q60 56.5 65 53.5" fill="none" stroke="#9e433c" strokeWidth="1.4" strokeLinecap="round" />

      {/* Jaunty feathered cavalier cap */}
      {/* Feather plume */}
      <path d="M69 20 C79 8 92 9 94 18 C87 17 81 21 75 26 Z" fill="#d9323a" stroke={c.ink} strokeWidth="1.1" />
      <path d="M72 20 C80 13 88 13 91 17" fill="none" stroke={c.goldBright} strokeWidth="1.1" strokeLinecap="round" />
      {/* Cap crown */}
      <path d="M36 33 C37 18 54 15 68 18 C79 20 84 26 83 33 Z" fill={c.primary} stroke={c.ink} strokeWidth="1.3" />
      {/* Gold cap band & medallion */}
      <path d="M36 30 Q60 26 84 30 L83 35 Q60 31 37 35 Z" fill={c.gold} stroke={c.ink} strokeWidth="1.1" />
      <circle cx="68" cy="28.5" r="3" fill={c.goldBright} stroke={c.ink} strokeWidth="0.9" />
      <circle cx="68" cy="28.5" r="1.3" fill={c.accent} />

      {/* Suit emblem in upper-right corner */}
      <g transform="translate(88, 10) scale(0.88)">
        <path d={SUIT_PATH[suit]} fill={c.suitColor} />
      </g>
    </g>
  );
}

/**
 * Full double-headed court illustration inside the inner frame (120×190 viewBox).
 */
export const CourtIllustration = memo(function CourtIllustration({ rank, suit }: CourtProps) {
  const uid = useId().replace(/:/g, "");
  const c = palette(suit);
  const Half = rank === 13 ? KingHalf : rank === 12 ? QueenHalf : JackHalf;
  const bgId = `bg-${uid}`;
  const clipTop = `ct-${uid}`;
  const clipBot = `cb-${uid}`;

  return (
    <svg
      viewBox="0 0 120 190"
      preserveAspectRatio="none"
      className="court-svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={c.bgTop} />
          <stop offset="50%" stopColor={c.bgBot} />
          <stop offset="100%" stopColor={c.bgTop} />
        </linearGradient>
        <clipPath id={clipTop}>
          <rect x="3" y="3" width="114" height="92" />
        </clipPath>
        <clipPath id={clipBot}>
          <rect x="3" y="95" width="114" height="92" />
        </clipPath>
      </defs>

      {/* Cream-gold inner card backdrop */}
      <rect x="2" y="2" width="116" height="186" rx="4" fill={`url(#${bgId})`} />
      {/* Subtle diamond lattice pattern */}
      <g stroke={c.gold} strokeWidth="0.6" opacity="0.22">
        <line x1="2" y1="45" x2="118" y2="45" />
        <line x1="2" y1="145" x2="118" y2="145" />
        <line x1="60" y1="4" x2="60" y2="186" />
      </g>

      {/* Top half character */}
      <g clipPath={`url(#${clipTop})`}>
        <Half suit={suit} />
      </g>

      {/* Mirrored bottom half character (classic double-headed symmetry) */}
      <g clipPath={`url(#${clipBot})`}>
        <g transform="rotate(180 60 95)">
          <Half suit={suit} />
        </g>
      </g>

      {/* Ornamental centre waistband divider */}
      <line x1="4" y1="95" x2="116" y2="95" stroke={c.goldDark} strokeWidth="1.8" />
      <line x1="4" y1="95" x2="116" y2="95" stroke={c.goldBright} strokeWidth="0.7" />
      <path d="M60 89 L66 95 L60 101 L54 95 Z" fill={c.goldBright} stroke={c.ink} strokeWidth="1" />
      <circle cx="60" cy="95" r="1.8" fill={c.suitColor} />

      {/* Double royal frame */}
      <rect x="2" y="2" width="116" height="186" rx="4" fill="none" stroke={c.goldDark} strokeWidth="2.2" />
      <rect x="4.6" y="4.6" width="110.8" height="180.8" rx="2.5" fill="none" stroke={c.goldBright} strokeWidth="0.9" opacity="0.85" />
    </svg>
  );
});

/** Ornate Ace centrepiece (especially grand for Ace of Spades). */
export const AceArt = memo(function AceArt({ suit }: { suit: Suit }) {
  const red = SUIT_RED[suit];
  const color = red ? "#c82d2d" : "#1b2430";
  const gold = "#d9ad46";
  const goldDark = "#916b1d";

  return (
    <svg viewBox="0 0 120 160" className="ace-svg" aria-hidden="true">
      {/* Subtle ornamental sunburst ring */}
      <circle cx="60" cy="80" r="38" fill="none" stroke={gold} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.75" />
      <circle cx="60" cy="80" r="33" fill="none" stroke={goldDark} strokeWidth="0.8" opacity="0.45" />
      {/* Corner filigree dots */}
      <circle cx="60" cy="36" r="2" fill={gold} />
      <circle cx="60" cy="124" r="2" fill={gold} />
      <circle cx="16" cy="80" r="2" fill={gold} />
      <circle cx="104" cy="80" r="2" fill={gold} />

      {/* Main oversized suit emblem */}
      <g transform="translate(26, 46) scale(2.83)">
        <path d={SUIT_PATH[suit]} fill={color} />
      </g>

      {/* Extra royal filigree on the iconic Ace of Spades */}
      {suit === "spades" && (
        <g>
          <path
            d="M60 66 L64.5 76 L74 78.5 L64.5 81 L60 91 L55.5 81 L46 78.5 L55.5 76 Z"
            fill={gold}
            opacity="0.92"
          />
          <circle cx="60" cy="78.5" r="2.8" fill="#1b2430" />
        </g>
      )}
    </svg>
  );
});
