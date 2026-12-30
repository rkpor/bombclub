import { useEffect, useMemo, useRef, useState, CSSProperties, ReactNode } from "react";
import { api, apiState } from "@/lib/api"; /* v92: ثبت واقعی خرید روی سرور */
import {
  BgTheme,
  boardThemeFromItemId,
  BoardTheme,
  CheckerTheme,
  deckThemeFromItemId,
  DeckTheme,
  diceThemeFromItemId,
  DiceTheme,
  healthUnitsOf,
  itemsByKind,
  itemById,
  packChargeOf,
  packGoldOf,
  RARITY_FA,
  StoreItem,
  StoreKind,
  StoreState,
  avaFrameIdFromItemId, /* v78: id قاب آواتار از قلم فروشگاه */
  frameIdFromItemId, /* v78: id قاب اسم از قلم فروشگاه */
} from "../game/store";
import { discountedPrice, storePriceOf } from "../game/admin";
import { godOn } from "../game/god"; /* v89: حالت GoD — خرید بدون هیچ پرداختی */
import { pushSec, rateLimit } from "../game/security";
import { TableTheme } from "../game/club";
import { fmtMG } from "../game/format";
import { sfx } from "../game/sound";
import { I } from "./icons";
import { Pay3DButton } from "./Pay3D";
import { useLang } from "../lib/i18n";
import { tuneBool, tuneNum, tuneStr } from "../lib/tune"; /* v81: استودیو به‌روزرسانی */
import { dailyDeals, isDailyDeal, secsToMidnight, bestSellerIds } from "../game/deals"; /* v102: پیشنهاد ویژهٔ امروز */

/** v81: قلم‌های تازهٔ فروشگاه — نشان «جدید» با کلید پنل مدیریت کنترل می‌شود */
const NEW_STORE_IDS = ["avaframe-wave", "avaframe-champion"];
import { FramedAvatar } from "../ui/kit"; /* v78: پری‌ویو قاب آواتار روی آواتار نمونه */
import { IMG } from "../lib/assets"; /* v78: آواتار نمونه برای پری‌ویو */

/** local Toman equivalent — the admin-pegged BombGold price is passed from App */
const tomanOf = (mg: number, bombGoldToman: number, t: (fa: string, en: string) => string): string =>
  `${Math.round(mg * bombGoldToman).toLocaleString("en-US")} ${t("تومان", "Toman")}`;

/* ————— visual previews (mirror the real in-game skins) ————— */

function TablePreview({ item }: { item: StoreItem }) {
  const [c1, c2] = item.swatch;
  const isVip = item.id === "table-vipclub";
  return (
    <div className="stp-table" style={{ background: `radial-gradient(65% 60% at 50% 40%, ${c1} 0%, ${c1} 45%, ${c2} 100%)` }}>
      <span className="stp-rim" />
      {isVip ? (
        /* v51: نشان تاج VIP باشگاه — مطابق میز کازینویی مرجع */
        <svg viewBox="0 0 100 100" className="stp-motif" aria-hidden>
          <circle cx="50" cy="50" r="34" fill="none" stroke="#f3d27c" strokeOpacity="0.55" strokeWidth="1.4" />
          <path d="M32 52 L28 34 L40 44 L50 28 L60 44 L72 34 L68 52 Z" fill="#f3d27c" fillOpacity="0.9" stroke="#b98a2e" strokeWidth="1" />
          <text x="50" y="68" textAnchor="middle" fontSize="13" fontWeight="900" fill="#f7e6b4" fontFamily="Georgia, serif">VIP</text>
          <g fill="#f3d27c" fillOpacity="0.85">
            <circle cx="41" cy="77" r="1.6" />
            <circle cx="50" cy="79" r="1.9" />
            <circle cx="59" cy="77" r="1.6" />
          </g>
        </svg>
      ) : (
        <svg viewBox="0 0 100 100" className="stp-motif" aria-hidden>
          <g fill="none" stroke="#f3d27c" strokeOpacity="0.35" strokeWidth="1.6">
            <path d="M50 12 L61 39 L88 50 L61 61 L50 88 L39 61 L12 50 L39 39 Z" />
            <circle cx="50" cy="50" r="7" />
          </g>
        </svg>
      )}
      <span className="stp-deck" />
    </div>
  );
}

function BackgroundPreview({ item }: { item: StoreItem }) {
  const [c1, c2] = item.swatch;
  return (
    <div className="stp-bg" style={{ background: `radial-gradient(120% 90% at 50% 110%, ${c1} 0%, ${c1} 40%, ${c2} 100%)` }}>
      <span className="stp-bg-lamp" />
      <span className="stp-bg-pattern" />
    </div>
  );
}

function CheckersPreview({ item }: { item: StoreItem }) {
  const [c1, c2] = item.swatch;
  return (
    <div className="stp-checkers" aria-hidden>
      <span className="stp-chk me" style={{ background: `radial-gradient(circle at 50% 42%, ${c1} 0 46%, ${c1} 66%, ${c2} 100%)` }}>
        <i />
      </span>
      <span className="stp-chk ai" style={{ background: `radial-gradient(circle at 50% 42%, ${c2} 0 44%, ${c2} 70%, ${c1} 100%)` }}>
        <i />
      </span>
    </div>
  );
}

/** miniature 3D die, tilted like a product shot — reuses the real in-game skin CSS */
const MINI_FACES = [1, 2, 3, 4, 5, 6];
const MINI_DOTS: Record<number, Array<[number, number]>> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[30, 30], [70, 30], [50, 50], [30, 70], [70, 70]],
  6: [[30, 24], [70, 24], [30, 50], [70, 50], [30, 76], [70, 76]],
};

function DicePreview({ item }: { item: StoreItem }) {
  const miniStyle = { "--dx": "-24deg", "--dy": "34deg", "--tx": "0deg", "--ty": "0deg" } as CSSProperties;
  return (
    <div className="stp-dice" data-dice={diceThemeFromItemId(item.id)} aria-hidden>
      <span className="stp-dice-glow" />
      <div className="die-cube die-mini" style={miniStyle}>
        <div className="die-body">
          {MINI_FACES.map((v) => (
            <div key={v} className={`die-face df-${v}`}>
              {(MINI_DOTS[v] ?? []).map(([x, y], i) => (
                <span key={i} className="die-pip" style={{ left: `${x}%`, top: `${y}%` }} />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** v34: miniature backgammon board — frame + felt + two point wedges per half,
    mirroring the real in-game ground with the same swatch colors. */
function BoardPreview({ item }: { item: StoreItem }) {
  const [c1, c2] = item.swatch;
  const wedge = (up: boolean, dark: boolean) => (
    <span
      className="stb-wedge"
      style={{
        background: dark
          ? `linear-gradient(${up ? "180deg" : "0deg"}, ${c2}cc 0%, ${c2}77 55%, ${c1} 100%)`
          : `linear-gradient(${up ? "180deg" : "0deg"}, #f6e7c4 0%, #dcc08c 60%, #a97e3d 100%)`,
        transform: up ? undefined : "rotate(180deg)",
      }}
      aria-hidden
    />
  );
  return (
    <div
      className="stp-board"
      style={{
        background: `linear-gradient(150deg, ${c2} 0%, ${c2}66 45%, #241806 100%)`,
        boxShadow: `inset 0 0 0 2.5px #f2cd7e, inset 0 0 0 5px #241806, 0 6px 14px rgba(0,0,0,.45)`,
      }}
      aria-hidden
    >
      <span className="stb-felt" style={{ background: `radial-gradient(85% 75% at 50% 45%, ${c1} 0%, ${c1}dd 55%, #10131c 130%)` }}>
        <span className="stb-row">
          {wedge(true, false)}{wedge(true, true)}{wedge(true, false)}
        </span>
        <span className="stb-bar" />
        <span className="stb-row">
          {wedge(false, true)}{wedge(false, false)}{wedge(false, true)}
        </span>
      </span>
      <i className="stb-chk a" style={{ background: `radial-gradient(circle at 50% 42%, #fffdf6 0 46%, #f3e5c6 70%, #a9853f 100%)` }} />
      <i className="stb-chk b" style={{ background: `radial-gradient(circle at 50% 42%, ${c2} 0 46%, ${c2}aa 70%, #241806 100%)` }} />
    </div>
  );
}

/* ————— v51: پیش‌نمایش دک پاسور — ردیف بادبزنی A/K/Q/J با رنگ‌بندی خودِ دک ————— */
const DECK_FAN: Array<{ rank: string; suit: string; red: boolean }> = [
  { rank: "A", suit: "♥", red: true },
  { rank: "K", suit: "♠", red: false },
  { rank: "Q", suit: "♣", red: false },
  { rank: "J", suit: "♦", red: true },
];

function DeckPreview({ item }: { item: StoreItem }) {
  const deck = deckThemeFromItemId(item.id);
  return (
    <div className="stp-decks" data-dp={deck} aria-hidden>
      {DECK_FAN.map((c, i) => (
        <span key={i} className="dpc" style={{ transform: `translate(-50%,-50%) translateX(${((i - 1.5) * 26)}px) rotate(${(i - 1.5) * 9}deg) translateY(${Math.abs(i - 1.5) * 2.5}px)` }}>
          <b className="dpc-r">{c.rank}</b>
          <i className={`dpc-s ${c.red ? "red" : ""}`}>{c.suit}</i>
        </span>
      ))}
      <span className="spd-glow" />
    </div>
  );
}

/* ————— v67: پیش‌نمایش سه‌بعدی بخش ViP — به‌جای دیسک‌های مهر بی‌ربط، نشان شیشه‌ای واقعی ————— */
function VipPreview({ item }: { item: StoreItem }) {
  const pass = item.id === "vip-chatpass";
  return (
    <div className={`stv-wrap ${pass ? "stv-pass" : "stv-id"}`} aria-hidden>
      <span className="stv-halo" />
      <span className="stv-disc">
        <i className="stv-gloss" />
        {pass ? (
          <svg viewBox="0 0 48 48" className="stv-ico">
            <defs>
              <linearGradient id="stvGold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#ffe9a8" />
                <stop offset="1" stopColor="#e2a33d" />
              </linearGradient>
            </defs>
            <path d="M10 16 q0 -6 6 -6 h16 q6 0 6 6 v10 q0 6 -6 6 h-9 l-7 6 v-6 h0 q-6 0 -6 -6 z" fill="url(#stvGold)" stroke="#8a5a17" strokeWidth="1.2" />
            <circle cx="19" cy="21" r="1.8" fill="#4a2c07" />
            <circle cx="24" cy="21" r="1.8" fill="#4a2c07" />
            <circle cx="29" cy="21" r="1.8" fill="#4a2c07" />
            <path d="M34 30 l5 5 m0 -5 l-5 5" stroke="#8aff57" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        ) : (
          <svg viewBox="0 0 48 48" className="stv-ico">
            <defs>
              <linearGradient id="stvSilver" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#f1f5ff" />
                <stop offset="1" stopColor="#a9b6d8" />
              </linearGradient>
            </defs>
            <rect x="8" y="12" width="32" height="24" rx="4" fill="url(#stvSilver)" stroke="#42527a" strokeWidth="1.2" />
            <circle cx="17" cy="22" r="4" fill="#42527a" opacity="0.85" />
            <rect x="24" y="19" width="12" height="2.6" rx="1.3" fill="#42527a" opacity="0.8" />
            <rect x="24" y="24" width="9" height="2.6" rx="1.3" fill="#42527a" opacity="0.6" />
            <rect x="12" y="29" width="24" height="3" rx="1.5" fill="#42527a" opacity="0.45" />
            <path d="M36 34 l6 6 m0 -6 l-6 6" stroke="#8aff57" strokeWidth="2.4" strokeLinecap="round" />
          </svg>
        )}
      </span>
      <span className="stv-orbit" />
    </div>
  );
}

function ItemPreview({ item }: { item: StoreItem }) {
  if (item.kind === "table") return <TablePreview item={item} />;
  if (item.kind === "background") return <BackgroundPreview item={item} />;
  if (item.kind === "dice") return <DicePreview item={item} />;
  if (item.kind === "board") return <BoardPreview item={item} />;
  if (item.kind === "health") return <HealthPreview item={item} />;
  if (item.kind === "deck") return <DeckPreview item={item} />;
  if (item.kind === "pack") return <PackPreview item={item} />;
  if (item.kind === "vip") return <VipPreview item={item} />; /* v67 */
  /* v78: پری‌ویو حرفه‌ای قاب‌ها — قاب اسم دور نام نمونه، قاب آواتار روی آواتار نمونه */
  if (item.kind === "frame") return <FramePreview item={item} />;
  if (item.kind === "avaframe") return <AvaFramePreview item={item} />;
  return <CheckersPreview item={item} />;
}

/* ————— v78: پری‌ویو قاب اسم — هنر واقعی قاب دور یک نام نمونه ————— */
function FramePreview({ item }: { item: StoreItem }) {
  return (
    <div className="stf-wrap" aria-hidden>
      <img src={item.img} alt="" draggable={false} className="stf-art" />
      <b className="stf-name">بمب</b>
    </div>
  );
}

/* ————— v78: پری‌ویو قاب آواتار — آواتار نمونه با قاب واقعی (همان هندسهٔ بازی) ————— */
function AvaFramePreview({ item }: { item: StoreItem }) {
  return (
    <div className="stf-ava" aria-hidden>
      <FramedAvatar src={IMG.avatar1} size={52} ring frame={avaFrameIdFromItemId(item.id) as never} />
    </div>
  );
}

/* ————— v35: health pack preview — the lightning bolt + segmented energy bar
   styled after the club's reference art (green cells over navy bar) ————— */
function HealthPreview({ item }: { item: StoreItem }) {
  const units = healthUnitsOf(item);
  const cells = Math.min(12, Math.max(4, units <= 1 ? 4 : units <= 10 ? 10 : 12));
  const filled = units <= 1 ? 1 : units <= 10 ? Math.max(4, Math.round((units / 10) * 10)) : 12;
  return (
    <div className="stp-health" aria-hidden>
      <span className="stph-bolt">{I.bolt}</span>
      <span className="stph-bar">
        {Array.from({ length: cells }, (_, i) => (
          <i key={i} className={i < filled ? "on" : "off"} />
        ))}
      </span>
      <b className="stph-count" dir="ltr">
        ×{units}
      </b>
    </div>
  );
}

/* ————— v55: pack preview — the gift bundle: coin stack + battery cells ————— */
function PackPreview({ item }: { item: StoreItem }) {
  const gold = packGoldOf(item);
  const charge = packChargeOf(item);
  const [c1, c2] = item.swatch;
  return (
    <div className="stp-health" aria-hidden>
      <span className="stph-bolt" style={{ background: `linear-gradient(140deg, ${c1}, ${c2})`, color: "#1c1004" }}>{I.gift}</span>
      <span className="stph-bar">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} className={i < Math.min(8, Math.max(2, Math.round((charge / 80) * 8))) ? "on" : "off"} />
        ))}
      </span>
      <b className="stph-count" dir="ltr">+{gold}MG +{charge}⚡</b>
    </div>
  );
}

/* ————— the 3D shop hub: big circular category medallions ————— */

const CATS: Array<{ id: StoreKind; label: string; desc: string; icon: ReactNode }> = [
  { id: "table", label: "میزهای کارتی", desc: "نمد و قاب میز", icon: I.crown },
  /* v78: به درخواست کاربر — دستهٔ «قاب اسم» دوباره فعال شد + دستهٔ تازهٔ «قاب آواتار» */
  { id: "frame", label: "قاب اسم", desc: "دور نام شما در چت و پروفایل", icon: I.user },
  { id: "avaframe", label: "قاب آواتار", desc: "دور عکس پروفایل شما", icon: I.crown },
  { id: "vip", label: "ViP — ویژه", desc: "ChatPass و Change ID", icon: I.crown },
  { id: "deck", label: "دک‌های پاسور", desc: "پوستهٔ کارت‌های بازی", icon: I.card },
  { id: "pack", label: "بسته‌های ویژه", desc: "شارژ + بمب گلد هدیه", icon: I.gift },
  { id: "background", label: "زمینه", desc: "فضای باشگاه", icon: I.palette },
  { id: "board", label: "زمینهٔ تخته نرد", desc: "قاب و زمین تخته", icon: I.board },
  { id: "checkers", label: "مهرهای تخته", desc: "مهره‌های نرد", icon: I.checkers },
  { id: "dice", label: "تاس گرافیکی", desc: "تاس سه‌بعدی", icon: I.dice },
  { id: "health", label: "انرژی سلامت", desc: "شارژ جان روزانهٔ بازی", icon: I.bolt },
];

/** English counterparts of the Persian CATS labels */
const CATS_EN: Record<StoreKind, string> = {
  table: "Card Tables",
  vip: "ViP Club Features",
  /* v78: هر دو دستهٔ قاب فعال شدند */
  frame: "Name Frames",
  avaframe: "Avatar Frames",
  deck: "Poker Decks",
  pack: "Value Bundles",
  background: "Backgrounds",
  board: "Backgammon Boards",
  checkers: "Backgammon Checkers",
  dice: "3D Dice",
  health: "Health Energy",
};

/** English rarity labels (RARITY_FA is Persian data) */
const RARITY_EN: Record<StoreItem["rarity"], string> = {
  free: "Free",
  common: "Common",
  rare: "Rare",
  epic: "Epic",
  legendary: "Legendary",
};

/* ————— store modal ————— */

export function StoreModal({
  open,
  onClose,
  coins,
  store,
  tableTheme,
  storeEnabled,
  prices,
  bombGoldToman = 25000,
  health = 10,
  healthUnitPrice = 0.5,
  discountPct = 0,
  level = 1,
  onBuy,
  onBuyHealth,
  onBuyPack,
  kindsOff,
  onEquipTable,
  onEquipBackground,
  onEquipCheckers,
  onEquipDice,
  onEquipBoard,
  onEquipDeck,
  /** v59: تخفیف شخصی نشان سیستمی (٪) — روی همهٔ اقلام */
  badgeDiscount = 0,
  onOpenWallet,
  /* v82: سامانهٔ ViP — اکانت VIP با کلید ادمین باز/بسته می‌شود؛ فروشگاه ویژه فقط برای اعضای VIP */
  vipShopOpen = true,
  vipPrice,
  isVipUser = false,
  onOpenVipShop,
  /* v78: قاب‌ها — مالکیت/فعالیت از دو استور افتخارات + فروشگاه یک‌جا این‌جا می‌آید */
  ownedNameFrameIds = [],
  ownedAvaFrameIds = [],
  activeNameFrameId = null,
  activeAvaFrameId = null,
  onEquipFrame,
  onEquipAvaFrame,
}: {
  open: boolean;
  onClose: () => void;
  coins: number;
  store: StoreState;
  tableTheme: TableTheme;
  storeEnabled: boolean;
  /** admin-managed prices (id → BombGold); catalog default when absent */
  prices?: Record<string, number>;
  /** admin-pegged BombGold price in Toman — for the live Toman equivalents */
  bombGoldToman?: number;
  /** v35: current health of the player + price of one unit (BombGold) + store-wide discount ٪ */
  health?: number;
  healthUnitPrice?: number;
  discountPct?: number;
  /** v51: level of the player — items with minLevel stay locked below it (سطح ۵۰) */
  level?: number;
  onBuy: (item: StoreItem) => void;
  /** v35: purchase N units of health energy */
  onBuyHealth: (units: number) => void;
  /** v55: purchase a value bundle — grants gift BombGold + battery charge */
  onBuyPack: (gold: number, charge: number, price: number) => void;
  /** v55: دسته‌هایی که مدیر باشگاه بسته است (کلید = kind؛ غایب = باز) */
  kindsOff?: Record<string, boolean>;
  onEquipTable: (t: TableTheme) => void;
  onEquipBackground: (b: BgTheme) => void;
  onEquipCheckers: (c: CheckerTheme) => void;
  onEquipDice: (d: DiceTheme) => void;
  onEquipBoard: (b: BoardTheme) => void;
  /** v51: equip a پاسور deck — restyles every card in the club */
  onEquipDeck: (d: DeckTheme) => void;
  /** v59: personal badge discount ٪ */
  badgeDiscount?: number;
  onOpenWallet: () => void;
  /** v78: قاب‌های اسم دارایی (از افتخارات + فروشگاه) — شناسه‌های کوتاه مثل f07 */
  ownedNameFrameIds?: string[];
  /** v78: قاب‌های آواتار دارایی — wave / champion */
  ownedAvaFrameIds?: string[];
  /** v78: قاب اسم فعال فعلاً */
  activeNameFrameId?: string | null;
  /** v78: قاب آواتار فعال فعلی */
  activeAvaFrameId?: string | null;
  /** v78: تجهیز قاب اسم از خود فروشگاه (قلم دارایی) */
  onEquipFrame?: (frameId: string) => void;
  /** v78: تجهیز قاب آواتار از خود فروشگاه */
  onEquipAvaFrame?: (frameId: string) => void;
  /** v82: گیت ادمین برای خرید اکانت ViP از فروشگاه */
  vipShopOpen?: boolean;
  /** v82: قیمت اکانت ViP از پنل مدیریت (پیش‌فرض: قیمت کاتالوگ) */
  vipPrice?: number;
  /** v82: کاربر فعلی عضو ViP است؟ */
  isVipUser?: boolean;
  /** v82: باز کردن فروشگاه ویژهٔ ViP */
  onOpenVipShop?: () => void;
}) {
  const [tab, setTab] = useState<StoreKind>("table");
  const [view, setView] = useState<"hub" | "items">("hub");
  const [flash, setFlash] = useState("");
  /* v56: جستجو و مرتب‌سازی اقلام داخل هر دسته */
  const [iq, setIq] = useState("");
  const [sort, setSort] = useState<"default" | "cheap" | "expensive" | "rare">("default");
  /* v68: انفجار جشن خرید — سکه‌های شناور بالای مودال */
  const [burst, setBurst] = useState<{ id: number; ic: string } | null>(null);
  const burstTimer = useRef<number>(0);
  const fireBurst = (ic: string) => {
    /* v81: شدت جلوهٔ جشن خرید از استودیو به‌روزرسانی — خاموش/ساده/کامل */
    const fx = tuneStr("shopFx", "full");
    if (fx === "off") return;
    setBurst({ id: Date.now(), ic: fx === "simple" ? "✨" : ic });
    window.clearTimeout(burstTimer.current);
    burstTimer.current = window.setTimeout(() => setBurst(null), 950);
  };
  const flashTimer = useRef(0);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const { t, digits } = useLang();

  useEffect(() => () => window.clearTimeout(flashTimer.current), []);
  /* v55: هر باز شدن فروشگاه از اول شروع می‌شود — مدال دسته‌ها، نه آخرین دستهٔ باز
     (قبلاً با بستن و باز کردن، فروشگاه همان صفحهٔ اقلام قدیمی را نشان می‌داد) */
  useEffect(() => {
    if (open) {
      setTab("table");
      setView("hub");
      setFlash("");
      setIq("");
      setSort("default");
    }
  }, [open]);

  const items = useMemo(() =>
    itemsByKind(tab).filter((i) =>
      /* v82: اکانت ViP فقط وقتی کلید ادمین باز است در فروشگاه دیده می‌شود */
      i.id !== "vip-account" || vipShopOpen,
    ), [tab, vipShopOpen]);

  /* ————— v102: پیشنهادهای ویژهٔ امروز + شمارش معکوس تا نیمه‌شب (هوک‌ها قبل از early-return) ————— */
  const dealsOn = tuneBool("shopDealsOn", true);
  const dealCount = dealsOn ? Math.max(0, Math.round(tuneNum("shopDealCount", 2))) : 0;
  const dealItems = useMemo(() => dailyDeals(dealCount).filter((i) => !store.owned.includes(i.id)), [dealCount, store.owned]);
  const [dealLeft, setDealLeft] = useState(secsToMidnight());
  useEffect(() => {
    if (!dealsOn || !tuneBool("shopDealTimer", true) || !open) return;
    const iv = window.setInterval(() => setDealLeft(secsToMidnight()), 1000);
    return () => window.clearInterval(iv);
  }, [dealsOn, open]);
  const dealClock = `${String(Math.floor(dealLeft / 3600)).padStart(2, "0")}:${String(Math.floor((dealLeft % 3600) / 60)).padStart(2, "0")}:${String(dealLeft % 60).padStart(2, "0")}`;
  /* v102: پرفروش‌های امروز — با کلید استودیو shopRibbons */
  const bestSellerIdsList = useMemo(() => (tuneBool("shopRibbons", true) ? bestSellerIds(3) : []), []);

  if (!open) return null;

  /** the price a player actually pays — admin override wins over catalog default,
   *  then the store-wide discount (٪ تخفیف پنل مدیریت) + the personal badge
   *  discount (نشان قفل‌شکن/چرخ‌دنده) apply on top.
   *  Health packs are priced from the admin's per-unit price instead. */
  const totalDiscount = Math.min(60, Math.max(0, discountPct) + Math.max(0, badgeDiscount));
  /* ————— v102: درصد تخفیف پیشنهاد ویژه — هم‌سان با مسیر خرید در ClubOverlays ————— */
  const dealPct = dealsOn ? Math.max(0, Math.min(50, Math.round(tuneNum("shopDealPct", 15)))) : 0;
  const dealPctOf = (item: StoreItem): number => (item.kind === "vip" ? 0 : isDailyDeal(item.id, dealCount) ? dealPct : 0);
  const basePriceOf = (item: StoreItem): number => {
    /* v82: قیمت اکانت ViP از پنل مدیریت */
    if (item.id === "vip-account" && typeof vipPrice === "number" && vipPrice > 0) return vipPrice;
    return item.kind === "health" ? Math.round(healthUnitsOf(item) * healthUnitPrice * 100) / 100 : storePriceOf(item, prices);
  };
  const priceOf = (item: StoreItem): number => {
    if (godOn()) return 0; /* v89: چشم خدا — همهٔ اقلام رایگان */
    const pct = Math.min(60, totalDiscount + dealPctOf(item));
    return Math.round(discountedPrice(basePriceOf(item), pct) * 100) / 100;
  };

  const equippedIdFor = (kind: StoreKind): string => {
    if (kind === "table") return `table-${tableTheme}`;
    if (kind === "background") return `bg-${store.background}`;
    if (kind === "dice") return `dice-${store.dice}`;
    if (kind === "board") return `board-${store.board}`;
    if (kind === "deck") return `deck-${store.deck}`;
    /* v78: قاب‌ها — از وضعیت واقعی افتخارات می‌آیند */
    if (kind === "frame") return activeNameFrameId ? `frame-${activeNameFrameId}` : "";
    if (kind === "avaframe") return activeAvaFrameId ? `avaframe-${activeAvaFrameId}` : "";
    if (kind === "health" || kind === "pack") return ""; /* مصرفی — فعال‌سازی ندارد */
    return `chk-${store.checkers}`;
  };

  const equippedId = (item: StoreItem): boolean => item.kind !== "health" && item.kind !== "pack" && item.id === equippedIdFor(item.kind);

  /* v78: مالکیت قاب‌ها — علاوه بر store.owned، استور افتخارات هم لحاظ می‌شود
     (قاب اهدایی مدیریت در store.owned ثبت نمی‌شود) */
  const ownedOf = (item: StoreItem): boolean => {
    if (item.kind === "frame") return store.owned.includes(item.id) || ownedNameFrameIds.includes(frameIdFromItemId(item.id));
    if (item.kind === "avaframe") return store.owned.includes(item.id) || ownedAvaFrameIds.includes(avaFrameIdFromItemId(item.id));
    return store.owned.includes(item.id);
  };

  /** v55: دستهٔ فروشگاه بسته است؟ — خاموش/روشن هر دسته از پنل مدیریت */
  const kindOff = (kind: StoreKind): boolean => !!kindsOff?.[kind];

  /** v51: قفل سطح — اقلام minLevel تا رسیدن به آن سطح قابل خرید نیستند */
  const levelLocked = (item: StoreItem): boolean => !store.owned.includes(item.id) && !!item.minLevel && level < item.minLevel;

  const openCategory = (kind: StoreKind) => {
    if (kindOff(kind)) {
      sfx.illegal();
      setFlash(t("این دستهٔ فروشگاه فعلاً توسط مدیر باشگاه بسته شده است.", "This store category is currently closed by the club admin."));
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
      return;
    }
    sfx.click();
    setTab(kind);
    setView("items");
    window.setTimeout(() => scrollRef.current?.scrollTo({ top: 0 }), 0);
  };

  /* v92: خرید در حالت زنده روی سرور هم ثبت می‌شود (بدون توقف تجربهٔ محلی) */
  const serverBuy = (itemId: string, price: number) => {
    if (!apiState.token) return;
    void api.shopBuy(itemId, price).catch(() => { /* قطعی موقت — همگام‌سازی بعدی جبران می‌کند */ });
  };

  const handleAction = (item: StoreItem) => {
    /* ————— v52: لیمیتر خرید — خریدهای سریعِ پشت سر هم از سقف امن عبور نمی‌کنند
        v81: کلید لیمیتر از استودیو به‌روزرسانی ————— */
    if (tuneBool("shopSafeLimit", true)) {
      const rl = rateLimit("store-buy", 8, 10_000);
      if (!rl.ok) {
        sfx.illegal();
        setFlash(t("تعداد درخواست‌های خرید بیش از حد مجاز است — چند لحظه صبر کنید.", "Too many purchase attempts — wait a few seconds."));
        pushSec("ddos", "warn", "موج خرید سریع در فروشگاه مسدود شد (لیمیتر ۸ در ۱۰ ثانیه)");
        window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
        return;
      }
    }
    /* ————— v51: قفل سطح ۵۰ — خرید قلم‌های سطح‌دار تا رسیدن بازیکن به آن سطح بسته است ————— */
    if (item.kind !== "health" && !store.owned.includes(item.id) && item.minLevel && level < item.minLevel) {
      sfx.illegal();
      setFlash(
        t(
          `«${item.name}» مخصوص بازیکنان سطح ${digits(item.minLevel)} به بالا است — سطح شما: ${digits(level)}؛ با بازی و XP بالا بیایید.`,
          `“${item.name}” is reserved for level ${item.minLevel}+ players — you are level ${level}; keep playing to earn XP.`
        )
      );
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
      return;
    }
    /* ————— v35: health packs are consumables — always purchasable, never owned ————— */
    if (item.kind === "health") {
      if (!storeEnabled) {
        setFlash(t("فروشگاه موقتاً توسط مدیر باشگاه بسته شده است.", "The store is temporarily closed by the club admin."));
        return;
      }
      const units = healthUnitsOf(item);
      const price = priceOf(item);
      if (coins < price) {
        sfx.illegal();
        setFlash(t(`برای «${item.name}» ${fmtMG(price - coins)} بمب گلد کم دارید.`, `You need ${fmtMG(price - coins)} more BombGold for “${item.name}”.`));
        return;
      }
      sfx.coin();
      fireBurst("⚡");
      onBuyHealth(units);
      serverBuy(item.id, price); /* v92: ثبت سرور */
      setFlash(t(`+${units} انرژی سلامت به موجودی شما اضافه شد — جمع: ${health + units}`, `+${units} health energy added — total: ${health + units}`));
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
      return;
    }
    /* ————— v55: بسته‌های ویژه — مصرفی مثل سلامت؛ بمب گلد هدیه + شارژ باتری یک‌جا ————— */
    if (item.kind === "pack") {
      if (!storeEnabled) {
        setFlash(t("فروشگاه موقتاً توسط مدیر باشگاه بسته شده است.", "The store is temporarily closed by the club admin."));
        return;
      }
      const gold = packGoldOf(item);
      const charge = packChargeOf(item);
      const price = priceOf(item);
      if (coins < price) {
        sfx.illegal();
        setFlash(t(`برای «${item.name}» ${fmtMG(price - coins)} بمب گلد کم دارید.`, `You need ${fmtMG(price - coins)} more BombGold for “${item.name}”.`));
        return;
      }
      sfx.coin();
      fireBurst("🎁");
      onBuyPack(gold, charge, price);
      serverBuy(item.id, price); /* v92: ثبت سرور */
      setFlash(t(`«${item.name}» باز شد — +${digits(gold)} بمب گلد هدیه و +${digits(charge)} شارژ باتری اضافه شد!`, `“${item.name}” opened — +${gold} gift BombGold and +${charge} battery charge added!`));
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
      return;
    }
    const owned = ownedOf(item);
    /* ————— v82: خودِ اکانت ViP — فقط با کلید باز ادمین خرید می‌شود؛ دارنده پیام فعال بودن می‌گیرد ————— */
    if (item.id === "vip-account") {
      if (isVipUser) {
        sfx.click();
        setFlash(t("اکانت ViP شما فعال است — فروشگاه ویژهٔ ViP هم از همین‌جا باز می‌شود.", "Your ViP account is active — the exclusive ViP shop opens from here too."));
        window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
        return;
      }
      if (!vipShopOpen) {
        sfx.illegal();
        setFlash(t("خرید اکانت ViP فعلاً توسط مدیریت کلاب بسته شده است — بعداً مراجعه کنید.", "ViP purchases are currently closed by club management — check back later."));
        window.clearTimeout(flashTimer.current);
        flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
        return;
      }
    }
    /* v65: Change ID قابل خرید دوباره است — هر خرید یک اعتبار تغییر شناسه می‌دهد */
    if (owned && item.id === "vip-changeid") {
      if (!storeEnabled) {
        setFlash(t("فروشگاه موقتاً توسط مدیر باشگاه بسته شده است.", "The store is temporarily closed by the club admin."));
        return;
      }
      const price = priceOf(item);
      if (coins < price) {
        sfx.illegal();
        setFlash(t(`برای «${item.name}» ${fmtMG(price - coins)} بمب گلد کم دارید.`, `You need ${fmtMG(price - coins)} more BombGold for “${item.name}”.`));
        return;
      }
      sfx.coin();
      fireBurst("🪪");
      onBuy(item);
      serverBuy(item.id, price); /* v92: ثبت سرور */
      setFlash(t(`یک اعتبار تغییر شناسهٔ تازه اضافه شد — از پروفایل استفاده کنید!`, `A fresh Change ID credit was added — use it from your profile!`));
      window.clearTimeout(flashTimer.current);
      flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
      return;
    }
    if (!owned) {
      if (!storeEnabled) {
        setFlash(t("فروشگاه موقتاً توسط مدیر باشگاه بسته شده است.", "The store is temporarily closed by the club admin."));
        return;
      }
      const price = priceOf(item);
      if (coins < price) {
        sfx.illegal();
        setFlash(t(`برای «${item.name}» ${fmtMG(price - coins)} بمب گلد کم دارید.`, `You need ${fmtMG(price - coins)} more BombGold for “${item.name}”.`));
        return;
      }
      sfx.coin();
      fireBurst("💎");
      onBuy(item);
      serverBuy(item.id, price); /* v92: ثبت سرور */
      setFlash(t(`«${item.name}» خریداری شد — همین حالا فعال است!`, `“${item.name}” purchased — active right now!`));
    } else {
      sfx.click();
      if (item.kind === "table") onEquipTable(item.id.replace("table-", "") as TableTheme);
      else if (item.kind === "vip") setFlash(t(item.id === "vip-chatpass" ? "ChatPass فعال است — دکمهٔ چت خصوصی روی پروفایل همهٔ بازیکنان باز است." : item.id === "vip-account" ? "اکانت ViP فعال است — رنک ViP و فروشگاه ویژه در پروفایل شماست." : "Change ID فعال است — از پروفایل، شناسهٔ بازی را عوض کنید.", item.id === "vip-chatpass" ? "ChatPass is active — the private-chat button is open on every player's profile." : item.id === "vip-account" ? "ViP account is active — your ViP rank and exclusive shop live in your profile." : "Change ID is active — change your game ID from your profile."));
      else if (item.kind === "background") onEquipBackground(item.id.replace("bg-", "") as BgTheme);
      else if (item.kind === "dice") onEquipDice(diceThemeFromItemId(item.id));
      else if (item.kind === "board") onEquipBoard(boardThemeFromItemId(item.id));
      else if (item.kind === "deck") onEquipDeck(deckThemeFromItemId(item.id));
      /* v78: تجهیز قاب‌ها از خود فروشگاه — تایع واقعی افتخارات، نه کلید مهره‌ها */
      else if (item.kind === "frame" && onEquipFrame) onEquipFrame(frameIdFromItemId(item.id));
      else if (item.kind === "avaframe" && onEquipAvaFrame) onEquipAvaFrame(avaFrameIdFromItemId(item.id));
      else onEquipCheckers(item.id.replace("chk-", "") as CheckerTheme);
      setFlash(t(`«${item.name}» فعال شد.`, `“${item.name}” equipped.`));
    }
    window.clearTimeout(flashTimer.current);
    flashTimer.current = window.setTimeout(() => setFlash(""), 2600);
  };

  const catMeta = CATS.find((c) => c.id === tab)!;

  /* ————— v56: قلم ویژهٔ بنر قهرمان + فیلتر/مرتب‌سازی اقلام —————
     (محاسبهٔ ساده بعد از early-return — بدون هوک، تا قواعد هوک‌ها سالم بماند) */
  const heroItem = (() => {
    const vip = itemById("table-vipclub");
    if (vip && !store.owned.includes(vip.id)) return vip;
    const leg = itemsByKind("table").find((i) => i.rarity === "legendary" && !store.owned.includes(i.id));
    return leg ?? itemById("table-vipclub");
  })();
  const heroPrice = heroItem ? priceOf(heroItem) : 0;
  const RARE_RANK: Record<StoreItem["rarity"], number> = { free: 0, common: 1, rare: 2, epic: 3, legendary: 4 };
  const q2 = iq.trim().toLowerCase();
  const viewItems = (() => {
    let list = items.filter((i) => !q2 || i.name.toLowerCase().includes(q2) || i.desc.toLowerCase().includes(q2));
    if (sort === "cheap") list = [...list].sort((a, b) => priceOf(a) - priceOf(b));
    else if (sort === "expensive") list = [...list].sort((a, b) => priceOf(b) - priceOf(a));
    else if (sort === "rare") list = [...list].sort((a, b) => RARE_RANK[b.rarity] - RARE_RANK[a.rarity]);
    return list;
  })();

  return (
    <div className="overlay" onPointerDown={onClose}>
      <div className="panel store-panel" onPointerDown={(e) => e.stopPropagation()}>
        <div className="modal-head store-head-anim">
          <div className="store-head-title">
            {I.bag}
            <span className="overline-fa">{view === "hub" ? t("فروشگاه حرفه‌ای BombClub", "BombClub Pro Store") : t(`فروشگاه · ${catMeta.label}`, `Store · ${t(catMeta.label, CATS_EN[catMeta.id])}`)}</span>
          </div>
          <button type="button" className="icon-btn sm" onClick={onClose} aria-label={t("بستن", "Close")}>{I.close}</button>
        </div>

        {/* balance strip */}
        <div className="store-balance" style={{ flex: "none" }}>
          <div className="sb-coin">
            {I.coin}<b dir="ltr">{fmtMG(coins)}</b>
            <span className="sb-meta">
              <small>{t("بمب گلد", "BombGold")}</small>
              <small dir="ltr">≈ {tomanOf(coins, bombGoldToman, t)}</small>
            </span>
          </div>
          {/* v35: موجودی انرژی سلامت — همیشه جلوی چشم خریدار */}
          <div className="sb-health" title={t("موجودی انرژی سلامت شما", "Your health energy balance")}>
            <span className="sbh-bolt">{I.bolt}</span>
            <b dir="ltr">{health}</b>
            <small>{t("انرژی", "energy")}</small>
          </div>
          {/* v37: کادر سه‌بعدی شارژ کارت‌به‌کارت / ترون */}
          <Pay3DButton
            compact
            className="store-pay3d"
            label={t("شارژ کارت‌به‌کارت / ترون", "Card-to-card / TRON top-up")}
            sub={t("آنی · امن · تأیید توسط مدیر", "Instant · secure · admin-approved")}
            onClick={() => { sfx.click(); onOpenWallet(); }}
          />
        </div>

        {/* ————— v82: ورودی فروشگاه ویژهٔ ViP — فقط و فقط برای دارندهٔ اکانت ViP ————— */}
        {isVipUser && (
          <button
            type="button"
            data-testid="vip-shop-entry"
            onClick={() => { sfx.click(); onOpenVipShop?.(); }}
            className="vip-shop-entry"
          >
            <span className="vse-crown" aria-hidden>♛</span>
            <span className="min-w-0 flex-1">
              <b>{t("فروشگاه ویژهٔ ViP", "Exclusive ViP Shop")}</b>
              <small>{t("اقلام مخصوص اعضای ViP — فقط با اکانت ویژه دیده می‌شود", "Items reserved for ViP members — visible only with a ViP account")}</small>
            </span>
            <span className="vse-go" dir="ltr">→</span>
          </button>
        )}

        {/* v35: بنر تخفیف سراسری فروشگاه — از پنل مدیریت */}
        {discountPct > 0 && (
          <div className="store-discount-banner" style={{ flex: "none" }}>
            <span className="sdb-badge" dir="ltr">−{discountPct}٪</span>
            <span>{t(`جشنوارهٔ تخفیف فروشگاه فعال است — همهٔ قیمت‌ها ${discountPct}٪ کمتر شده‌اند (شامل بسته‌های انرژی).`, `Store sale is on — every price is ${discountPct}% lower (health packs included).`)}</span>
          </div>
        )}

        {!storeEnabled && (
          <div className="store-closed-banner" style={{ flex: "none" }}>
            {I.lock}
            <span>{tuneBool("shopEmptyHint", true)
              ? t("فروشگاه توسط مدیر باشگاه موقتاً غیرفعال شده است — به‌زودی دوباره باز می‌شود؛ تا آن موقع همهٔ قیمت‌ها همین‌جا قابل مشاهده است.", "The store is temporarily disabled by the club admin — it will reopen soon; meanwhile all prices stay visible here.")
              : t("فروشگاه توسط مدیر باشگاه موقتاً غیرفعال شده است — خرید امکان‌پذیر نیست.", "The store has been temporarily disabled by the club admin — purchases are unavailable.")}
            </span>
          </div>
        )}

        <div className="store-scroll" ref={scrollRef}>
          {view === "hub" ? (
            /* ————— 3D category hub ————— */
            <div className="store-hub">
              {/* ————— v56: بنر قهرمان فروشگاه — قلم ویژهٔ هفته با درخشش و قیمت زنده ————— */}
              {heroItem && tuneBool("shopHeroBanner", true) && !kindOff(heroItem.kind) && ( /* v81: بنر قهرمان با کلید پنل */
                <button type="button" className="store-hero" data-testid="store-hero" onClick={() => openCategory(heroItem.kind)}>
                  <span className="sh-glow" aria-hidden />
                  <span className="sh-preview"><ItemPreview item={heroItem} /></span>
                  <span className="sh-meta">
                    <small className="sh-tag">{t("قلم ویژهٔ هفته", "Featured this week")}</small>
                    <b>{heroItem.name}</b>
                    <small className="sh-desc">{heroItem.desc}</small>
                    <span className="sh-cta">
                      <span className="sh-price">
                        {I.coin} <bdi dir="ltr">{fmtMG(heroPrice)}</bdi>
                      </span>
                      <span className="sh-go">{t("مشاهده", "View")} ‹</span>
                    </span>
                  </span>
                </button>
              )}
              {/* ————— v102: پیشنهاد ویژهٔ امروز — تخفیف واقعیِ هم‌سان با مسیر خرید + شمارش معکوس ————— */}
              {dealsOn && dealItems.length > 0 && dealPct > 0 && (
                <div className="store-deals" data-testid="store-deals">
                  <div className="sd-head">
                    <span className="sd-flame" aria-hidden>🔥</span>
                    <b>{t("پیشنهاد ویژهٔ امروز", "Today's special deals")}</b>
                    {tuneBool("shopDealTimer", true) && <span className="sd-clock" dir="ltr">{dealClock}</span>}
                    <small>{t(`${dealPct}٪ تخفیف واقعی`, `${dealPct}% real off`)}</small>
                  </div>
                  <div className="sd-row">
                    {dealItems.map((d) => {
                      const p = priceOf(d);
                      const base = basePriceOf(d);
                      return (
                        <button
                          key={d.id}
                          type="button"
                          className="sd-card"
                          onClick={() => { sfx.click(); openCategory(d.kind); }}
                        >
                          <span className="sd-pct" dir="ltr">−{dealPct}٪</span>
                          <b>{d.name}</b>
                          <small className="sd-price">
                            <del dir="ltr">{fmtMG(base)}</del>
                            <span dir="ltr">{I.coin} {fmtMG(p)}</span>
                          </small>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <div className="hub-title">
                <b>{t("چه چیزی می‌خواهید؟", "What are you looking for?")}</b>
                <small>{t("یک دسته را انتخاب کنید — همهٔ قیمت‌ها با بمب گلد و از پنل مدیر تنظیم می‌شود", "Pick a category — all prices are in BombGold, set from the admin panel")}</small>
              </div>
              <div className="hub-stage">
                {CATS.map((c, idx) => {
                  const equippedItem = c.id === "health" || c.id === "pack" ? undefined : itemById(equippedIdFor(c.id));
                  const catItems = itemsByKind(c.id);
                  const freeCount = catItems.filter((i) => priceOf(i) === 0).length;
                  const ownedCount = catItems.filter((i) => ownedOf(i)).length;
                  const unitsTotal = catItems.reduce((s, i) => s + healthUnitsOf(i), 0);
                  const off = kindOff(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      className={`hub-medal hm-${idx} ${c.id === "table" ? "hm-hot" : ""} ${c.id === "health" ? "hm-health" : ""} ${c.id === "deck" ? "hm-deck" : ""} ${c.id === "pack" ? "hm-pack" : ""} ${off ? "hub-medal-off" : ""}`}
                      onClick={() => openCategory(c.id)}
                      aria-label={`${t(c.label, CATS_EN[c.id])} — ${t(`${catItems.length} قلم`, `${catItems.length} items`)}`}
                    >
                      <span className="hm-orbit" aria-hidden />
                      <span className="hm-disc" aria-hidden>
                        <i className="hm-gloss" />
                        <span className="hm-ico">{c.icon}</span>
                      </span>
                      <span className="hm-label">{t(c.label, CATS_EN[c.id])}</span>
                      <span className="hm-sub">
                        {c.id === "health"
                          ? t(`${catItems.length} بسته · ${unitsTotal} واحد`, `${catItems.length} packs · ${unitsTotal} units`)
                          : c.id === "pack"
                            ? t(`${catItems.length} بسته · شارژ + بمب گلد هدیه`, `${catItems.length} bundles · charge + gift gold`)
                            : <>
                              {t(`${catItems.length} قلم`, `${catItems.length} items`)}
                              {freeCount > 0 ? t(` · ${freeCount} رایگان`, ` · ${freeCount} free`) : ""} · {t(`${ownedCount} مال شما`, `${ownedCount} yours`)}
                            </>}
                      </span>
                      {off ? (
                        <span className="hm-on hm-on-off">{I.lock} {t("دسته بسته است", "Category closed")}</span>
                      ) : c.id === "health" ? (
                        <span className="hm-on">
                          {I.bolt} {t("موجودی شما:", "Your balance:")} {health}
                        </span>
                      ) : equippedItem ? (
                        <span className="hm-on">
                          {I.check} {t("فعال:", "Equipped:")} {equippedItem.name}
                        </span>
                      ) : null}
                      <span className="hm-go" aria-hidden>‹</span>
                    </button>
                  );
                })}
              </div>
              <div className="hub-feats">
                <span>{I.shield} {t("خرید امن با بمب گلد", "Secure checkout with BombGold")}</span>
                <span>{I.card} {t("دک پاسور روی همهٔ کارت‌های حکم، شلم و اسپیک می‌نشیند", "A poker deck restyles every Hokm, Shelem & Spades card")}</span>
                <span>{I.crown} {t("میز VIP و دک‌های افسانه‌ای مخصوص بازیکنان سطح ۵۰ به بالا است", "The VIP table & legendary decks are reserved for level-50+ players")}</span>
                <span>{I.dice} {t("تاس‌ها زنده روی تخته می‌ریزند", "Dice roll live on the board")}</span>
                <span>{I.board} {t("زمینهٔ تخته همان لحظه روی تخته می‌نشیند", "The board ground applies instantly on the table")}</span>
                <span>{I.bolt} {t("انرژی سلامت با باخت کم می‌شود — از همین‌جا شارژ کن", "Health drops when you lose — top up right here")}</span>
              </div>
            </div>
          ) : (
            /* ————— items of the chosen category ————— */
            <>
              <div className="store-crumbs">
                <button type="button" className="crumb-back" onClick={() => { sfx.click(); setView("hub"); }}>
                  {t("‹ دسته‌ها", "‹ Categories")}
                </button>
                <span className="crumb-cat">
                  <i>{catMeta.icon}</i>
                  <b>{t(catMeta.label, CATS_EN[catMeta.id])}</b>
                  <small>{t(`${items.length} قلم`, `${items.length} items`)} · {t(`${items.filter((i) => ownedOf(i)).length} مال شما`, `${items.filter((i) => ownedOf(i)).length} yours`)}</small>
                </span>
              </div>

              {/* ————— v56: نوار پیشرفت گنجینهٔ این دسته ————— */}
              <div className="stc-progress" data-testid="store-progress">
                <span className="stp-track" aria-hidden>
                  <span className="stp-fill" style={{ width: `${items.length ? Math.round((items.filter((i) => ownedOf(i)).length / items.length) * 100) : 0}%` }} />
                </span>
                <small>{t(`${items.filter((i) => ownedOf(i)).length} از ${items.length} قلم در گنجینهٔ شما`, `${items.filter((i) => ownedOf(i)).length} of ${items.length} items in your collection`)}</small>
              </div>

              {/* ————— v56: جستجو + مرتب‌سازی اقلام دسته ————— */}
              <div className="stc-toolbar">
                <label className="stc-search">
                  {I.search}
                  <input
                    data-testid="store-search"
                    value={iq}
                    onChange={(e) => setIq(e.target.value)}
                    placeholder={t("جستجو در این دسته…", "Search this category…")}
                  />
                  {iq && <button type="button" onClick={() => setIq("")} aria-label={t("پاک کردن", "Clear")}>{I.close}</button>}
                </label>
                <div className="stc-sort" data-testid="store-sort">
                  {([
                    ["default", t("پیش‌فرض", "Default")],
                    ["cheap", t("ارزان‌ترین", "Cheapest")],
                    ["expensive", t("گران‌ترین", "Priciest")],
                    ["rare", t("کمیاب‌ترین", "Rarest")],
                  ] as Array<[typeof sort, string]>).map(([k, l]) => (
                    <button key={k} type="button" className={sort === k ? "on" : ""} onClick={() => { sfx.click(); setSort(k); }}>{l}</button>
                  ))}
                </div>
              </div>

              <div className="store-grid">
                {viewItems.length === 0 && (
                  <div className="stc-empty" data-testid="store-empty">
                    {I.search}
                    <span>{t("قلمی با این نام در این دسته نیست — عبارت دیگری بگیرید.", "No item matches that name in this category — try another search.")}</span>
                  </div>
                )}
                {viewItems.map((item) => {
                  const isHealth = item.kind === "health";
                  const isPack = item.kind === "pack";
                  const consumable = isHealth || isPack;
                  const owned = !consumable && ownedOf(item);
                  const equipped = equippedId(item);
                  const locked = levelLocked(item);
                  const base = basePriceOf(item);
                  const price = priceOf(item);
                  /* v102: درصد کل واقعی این قلم = تخفیف سراسری + تخفیف پیشنهاد ویژهٔ امروز */
                  const itemPct = Math.min(60, totalDiscount + dealPctOf(item));
                  const hasDiscount = itemPct > 0 && price < base;
                  const isDeal = dealsOn && dealPct > 0 && isDailyDeal(item.id, dealCount);
                  const isBest = tuneBool("shopRibbons", true) && !isDeal && bestSellerIdsList.includes(item.id);
                  const affordable = coins >= price;
                  const isFree = price === 0;
                  return (
                    <div
                      className={`store-card rarity-${item.rarity} kind-${item.kind} ${equipped ? "equipped" : ""} ${owned ? "owned" : ""} ${isHealth ? "health-card" : ""} ${isPack ? "health-card pack-card" : ""} ${locked ? "level-locked" : ""}`}
                      key={item.id}
                      data-testid={locked ? "level-lock" : undefined}
                    >
                      <div className="stc-preview">
                        <ItemPreview item={item} />
                        <span className="stc-spec" aria-hidden />
                        {item.tag && <span className="stc-tag">{item.tag}</span>}
                        {tuneBool("shopNewBadge", true) && NEW_STORE_IDS.includes(item.id) && <span className="stc-new-badge" data-testid="stc-new-badge">{t("جدید", "New")}</span>}
                        {isDeal && <span className="stc-deal-badge" data-testid="stc-deal-badge">🔥 {t("پیشنهاد امروز", "Today's deal")}</span>}
                        {isBest && <span className="stc-best-badge" data-testid="stc-best-badge">🔥 {t("پرفروش", "Best seller")}</span>}
                        {locked && (
                          <span className="stc-lock" data-testid="stc-lock-badge">
                            {I.lock} {t(`سطح ${digits(item.minLevel ?? 0)}`, `Level ${item.minLevel}`)}
                          </span>
                        )}
                        {hasDiscount && <span className="stc-discount" dir="ltr">−{itemPct}٪</span>}
                        <span className={`stc-rarity r-${item.rarity}`}>{t(RARITY_FA[item.rarity], RARITY_EN[item.rarity])}</span>
                      </div>
                      <div className="stc-body">
                        <b className="stc-name">
                          {isHealth && <span className="stc-bolt">{I.bolt}</span>}
                          {isPack && <span className="stc-bolt">{I.gift}</span>}
                          {item.name}
                        </b>
                        <small className="stc-desc">{item.desc}</small>
                      </div>
                      <button
                        type="button"
                        className={`stc-buy ${equipped ? "on" : owned ? "own" : ""} ${!owned && !affordable && !locked ? "poor" : ""}`}
                        disabled={equipped || locked}
                        onClick={() => handleAction(item)}
                      >
                        {equipped ? (
                          <>{I.check} {t("فعال", "Equipped")}</>
                        ) : locked ? (
                          <>{I.lock} {t(`نیازمند سطح ${digits(item.minLevel ?? 0)}`, `Requires level ${item.minLevel}`)}</>
                        ) : owned ? (
                          <>{t("فعال‌سازی", "Equip")}</>
                        ) : isFree ? (
                          <>{t("رایگان — بگیر!", "Free — grab it!")}</>
                        ) : (
                          <>
                            {isHealth ? I.bolt : I.coin}<bdi dir="ltr">{fmtMG(price)}</bdi>
                          </>
                        )}
                      </button>
                      {/* always rendered (reserves one line) so card heights never jump */}
                      <small className="stc-need">
                        {!tuneBool("shopPricesShow", true) && !locked && !equipped ? "\u00A0" : locked
                          ? <span className="stc-lvl-now">{t(`سطح شما: ${digits(level)} — تا سطح ${digits(item.minLevel ?? 0)} بازی کن`, `You are level ${level} — play up to level ${item.minLevel}`)}</span>
                          : equipped
                            ? "\u00A0"
                            : owned
                              ? t("این قلم در گنجینهٔ شماست", "Already in your collection")
                              : !affordable
                                ? t(`کمبود ${fmtMG(price - coins)} بمب گلد`, `Need ${fmtMG(price - coins)} more BombGold`)
                                : isPack
                                  ? <span className="stc-have">{I.gift} {t(`هدیه: +${digits(packGoldOf(item))} بمب گلد + ${digits(packChargeOf(item))} شارژ`, `Gift: +${packGoldOf(item)} BombGold + ${packChargeOf(item)} charge`)}</span>
                                  : isHealth
                                    ? <span className="stc-have">{I.bolt} {t(`موجودی فعلی: ${health}`, `Current balance: ${health}`)}</span>
                                    : hasDiscount
                                      ? <span className="stc-old"><del dir="ltr">{fmtMG(base)}</del> ≈ {tomanOf(price, bombGoldToman, t)}</span>
                                      : isFree
                                        ? "\u00A0"
                                        : `≈ ${tomanOf(price, bombGoldToman, t)}`}
                      </small>
                    </div>
                  );
                })}
              </div>

              <div className="store-foot-note">
                <span>{t("دک پاسور روی کارت‌های حکم، شلم و اسپیک در کل باشگاه می‌نشیند · میز VIP و دک‌های افسانه‌ای مخصوص بازیکنان سطح ۵۰ به بالاست و تا رسیدن به سطح، خریدشان قفل است · مهرها، تاس و زمینهٔ تخته در تخته نرد روی خود تخته اعمال می‌شوند · میزها و زمینه بلافاصله فعال می‌شوند · انرژی سلامت مصرفی است · قیمت‌ها، تخفیف و شروع میزها توسط مدیر باشگاه در پنل مدیریت تعیین می‌شود.", "A poker deck restyles every Hokm, Shelem & Spades card across the club · the VIP table & legendary decks are reserved for level-50+ players and stay locked until then · backgammon checkers, dice & board grounds apply on the board itself · tables and backdrops apply instantly · health energy is consumable · prices, discounts and table starts are set by the club admin in the management panel.")}</span>
              </div>
            </>
          )}
        </div>

        {/* v68: انفجار جشن خرید — سکهٔ شناور بالای مودال */}
        {burst && <span key={burst.id} className="store-burst" style={{ insetInlineStart: "50%", top: 90 }} aria-hidden>{burst.ic}</span>}
        {flash && <div className="store-flash">{I.gift}<span>{flash}</span></div>}
      </div>
    </div>
  );
}
