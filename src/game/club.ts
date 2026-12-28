import { DEFAULT_RATES, fmtTrx, Rates } from "./currency";
import { guardRead, guardWrite } from "./vault"; /* v52: خزانهٔ امنیت */

export type TableTheme =
  | "emerald" | "crimson" | "sapphire" | "obsidian" | "desert" | "violet"
  | "royalvelvet" | "persianmajestic" | "emeraldlux"
  | "desertruby" | "oceansapphire" | "cosmicnebula"
  | "vipclub"
  | "turquoisegem" | "rosewood" | "saffronloom" | "marble" | "matcha";
/** the only two top-up channels of the club: Toman card-to-card or Tron (TRX) */
export type PayMethod = "CARD" | "TRX";

export interface DepositRecord {
  id: string;
  /** CARD = Toman card-to-card · TRX = Tron crypto */
  currency: PayMethod;
  /** paid amount: Toman for CARD, TRX for TRX */
  payAmount: number;
  coinsAdded: number;
  txHash: string;
  ts: number;
  /** v95: وضعیت رسید — تا تأیید ادمین هیچ گلدی اعمال نمی‌شود */
  status?: 'pending' | 'approved' | 'rejected';
}

export interface ClubProfile {
  coins: number;
  xp: number;
  theme: TableTheme;
  deposits: DepositRecord[];
  /** اولین روز عضویت در کلاب (timestamp) — کارت پروفایل (v31) */
  since: number;
}

const CLUB_KEY = "bombclub-profile-v2";

/** Live BombGold→crypto rates (synced from admin settings by the App). */
let rates: Rates = { ...DEFAULT_RATES };
export function syncClubRates(r: Rates) {
  rates = r;
}

/** BombGold → TRX display value (uses the admin-pegged rates). */
export const coinsToTrx = (coins: number): string => fmtTrx((coins * rates.bombGoldToman) / rates.trxToman);

/** Toman value of a BombGold amount. */
export const coinsToToman = (coins: number): number => coins * rates.bombGoldToman;

export interface CryptoPack {
  id: string;
  /** BombGold credited (before bonus) */
  bomb: number;
  bonusPct: number;
  tag?: string;
}

/** Top-up packs, denominated in BombGold — Toman/TRX values are derived live.
 *  Effective price per gold (with 1 MG = 25,000 T): p5 = 25,000 · p15 = 22,727 ·
 *  p35 = 20,833 · p70 = 18,518 Toman — a fair, progressive discount ladder. */
export const BOMB_PACKS: CryptoPack[] = [
  { id: "p5", bomb: 5, bonusPct: 0, tag: "شروع" },
  { id: "p15", bomb: 15, bonusPct: 10, tag: "محبوب" },
  { id: "p35", bomb: 35, bonusPct: 20, tag: "بصرفه" },
  { id: "p70", bomb: 70, bonusPct: 35, tag: "VIP طلایی" },
];

/** Admin-editable fallbacks — live values come from the admin panel settings. */
export const CARD_INFO_FALLBACK = {
  number: "6037-9975-1234-5678",
  holder: "باشگاه بازی بمب",
  bank: "بانک ملی ایران",
};

export const TRX_FALLBACK = {
  address: "TBombClub9xK4pL2wN7cYf5bHj3dMeTRX99",
  network: "شبکه ترون (Mainnet)",
  minLabel: "حداقل 25 TRX · تأیید زیر 1 دقیقه",
};

export const TABLE_THEMES: Array<{ id: TableTheme; name: string; swatch: string; desc: string }> = [
  { id: "emerald", name: "زمردی سلطنتی", swatch: "#0f6b46", desc: "نمد سبز کلاسیک و چوب گردو" },
  { id: "crimson", name: "یاقوتی VIP", swatch: "#7c1d2e", desc: "نمد زرشکی مجلل با قاب طلا" },
  { id: "sapphire", name: "آبی شب", swatch: "#163b68", desc: "نمد سرمه‌ای کازینویی و برنجی" },
  { id: "obsidian", name: "ابسیدین بلک", swatch: "#1d1f24", desc: "نمد مشکی الماسی‌پولیش با حاشیهٔ طلا" },
  { id: "desert", name: "طلای کویر", swatch: "#8a5a1d", desc: "نمد کهربایی گرم با قاب برنز" },
  { id: "violet", name: "بنفش سلطنتی", swatch: "#3b2464", desc: "نمد بنفش تیره با رگه‌های کبود" },
  { id: "royalvelvet", name: "مخمل شاهی و طلا", swatch: "#16294f", desc: "مخمل سرمه‌ای سلطنتی با قاب کنده‌کاری طلا و ستارهٔ هشت‌پر" },
  { id: "persianmajestic", name: "فرش عهد باستان", swatch: "#8e2f21", desc: "قالیچهٔ Persian Majestic با نقش‌مایه‌های اصیل ایرانی" },
  { id: "emeraldlux", name: "زمرد لوکس", swatch: "#0b5c38", desc: "سبز زمردی پرقدرت با نشان طلایی BombClub" },
  { id: "desertruby", name: "یاقوت کویر", swatch: "#8a3226", desc: "سنگ‌تراشی Desert Ruby با نگین‌های یاقوت روی ماسه‌سنگ" },
  { id: "oceansapphire", name: "اقیانوس یاقوت کبود", swatch: "#0e3a5c", desc: "نیلگون عمیق با صدف و نگین‌های یاقوت کبود پنهان" },
  { id: "cosmicnebula", name: "سحابی کیهانی", swatch: "#4a2a7e", desc: "Cosmic Nebula؛ بنفش ستاره‌ای با صور فلکی طلا" },
  { id: "vipclub", name: "میز VIP باشگاه", swatch: "#4c1d95", desc: "مخمل بنفش VIP با قاب چوب و طلای برلیان — سطح ۵۰" },
  { id: "turquoisegem", name: "فیروزهٔ کاشان", swatch: "#14b8a6", desc: "نمد فیروزه‌ای با قاب سنگ فیروزه — رنگ گنبد‌های یزدی" },
  { id: "rosewood", name: "گل‌محمدی کاشان", swatch: "#be185d", desc: "نمد گل‌بهی با عطر گلاب و قاب مسی چکش‌کاری" },
  { id: "saffronloom", name: "زعفران قائنات", swatch: "#ea580c", desc: "نمد زعفرانی سرخ‌آب با نقش‌مایهٔ بافت قائنات" },
  { id: "marble", name: "مرمر شاهانه", swatch: "#94a3b8", desc: "نمد مرمری نقره‌ای با رگه‌های یاقوت کبود" },
  { id: "matcha", name: "باغ چای لاهیجان", swatch: "#65a30d", desc: "نمد سبز ماتچا با قاب سدر شمالی — مه باغ‌های چای" },
];

export function todayKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function loadClub(): ClubProfile {
  /* v52: خزانهٔ امنیت — امضای یکپارچگی؛ دستکاری بیرونی ثبت و دادهٔ خراب به پیش‌فرض امن برمی‌گردد */
  const res = guardRead(CLUB_KEY, JSON.parse, (v) => !!v && typeof v === "object");
  /* v54: دسترسی دوم به حافظه حالا هم با try/catch — در مرورگرهای حافظه‌مسدود
     (iOS Safari با جلوگیری از ردیابی، iframe پیش‌نمایش، حالت خصوصی) دسترسی خام
     به localStorage با SecurityError «The operation is insecure» منفجر می‌شد و
     اپ همان اولِ کار روی صفحهٔ خطا می‌افتد. */
  let raw: string | null = res.value ?? null;
  if (!raw) {
    try {
      raw = localStorage.getItem("bombclub-profile-v1");
    } catch {
      raw = null;
    }
  }
  if (raw) {
    try {
      const p = JSON.parse(raw) as Partial<ClubProfile>;
      const theme: TableTheme = TABLE_THEMES.some((t) => t.id === p.theme)
        ? (p.theme as TableTheme)
        : "emerald";
      const deposits = Array.isArray(p.deposits) ? p.deposits.slice(0, 12) : [];
      return {
        coins: typeof p.coins === "number" && isFinite(p.coins) ? Math.max(0, Math.round(p.coins * 100) / 100) : 5,
        xp: typeof p.xp === "number" && isFinite(p.xp) ? Math.max(0, Math.min(2_000_000, Math.round(p.xp))) : 120,
        theme,
        deposits,
        since: typeof p.since === "number" && isFinite(p.since) && p.since > 0 ? p.since : Date.now(),
      };
    } catch {
      /* دادهٔ خراب — به پیش‌فرض می‌افتد */
    }
  }
  return { coins: 5, xp: 120, theme: "emerald", deposits: [], since: Date.now() };
}

export function saveClub(p: ClubProfile) {
  guardWrite(CLUB_KEY, JSON.stringify(p));
}

export function levelOf(xp: number): { level: number; rank: string; progress: number } {
  const level = Math.floor(xp / 250) + 1;
  const progress = Math.round(((xp % 250) / 250) * 100);
  const rank =
    level >= 15 ? "الماسی" : level >= 8 ? "طلایی" : level >= 4 ? "نقره‌ای" : "برنزی";
  return { level, rank, progress };
}

export function fakeTxHash(): string {
  const hex = "0123456789abcdef";
  let h = "";
  for (let i = 0; i < 16; i++) h += hex[Math.floor(Math.random() * 16)];
  return `0x${h.slice(0, 6)}…${h.slice(10)}`;
}

/* ————————————————— مسیر گنجینه (Daily Treasure Path) —————————————————
   Replaces the old lucky wheel: keep playing matches during the day to fill
   the 10-step progress bar and unlock 4 chests (bronze / bronze / silver /
   legendary). Chests grant BombGold and store items (dice skins & boards).
   Everything resets at midnight. ————————————————————————————————————— */

export type ChestTier = "bronze" | "bronze2" | "silver" | "legend";

export interface TreasureChest {
  id: string;
  tier: ChestTier;
  /** matches that must be finished today before this chest unlocks */
  threshold: number;
  label: string;
  /** gold granted along with the item */
  gold: number;
  /** optional store item reward (dice skin / board) */
  itemId?: string;
  /** "dice+ground" → the chest always grants one RANDOM un-owned dice skin
   *  plus one RANDOM un-owned ground (table felt / room background) */
  loot?: "dice+ground";
  /** gold paid instead when the item is already owned (or pool exhausted) */
  fallbackGold: number;
  /** extra gold on top of each item when granted for the first time */
  itemBonusGold?: number;
  /** 0..1 — chance the chest opens empty (پوچ) */
  pouchChance: number;
}

export const TREASURE_MAX = 10;

export const TREASURE_CHESTS: TreasureChest[] = [
  { id: "c1", tier: "bronze", threshold: 2, label: "صندوق برنزی", gold: 0.5, fallbackGold: 0.5, pouchChance: 0.28 },
  { id: "c2", tier: "bronze2", threshold: 4, label: "صندوق برنزی دوم", gold: 0.75, itemId: "dice-cyber", fallbackGold: 2, itemBonusGold: 0.75, pouchChance: 0.24 },
  { id: "c3", tier: "silver", threshold: 6, label: "صندوق نقره‌ای", gold: 1, itemId: "bg-desert", fallbackGold: 1.5, itemBonusGold: 0.75, pouchChance: 0.16 },
  /* صندوقچه طلایی — همیشه یک تاس شانسی + یک زمین بازی شانسی (بدون پوچ) */
  { id: "c4", tier: "legend", threshold: 10, label: "صندوقچه طلایی", gold: 2, loot: "dice+ground", fallbackGold: 3, itemBonusGold: 1, pouchChance: 0 },
];

/** payload handed to the gift-opening ceremony once a chest is opened */
export interface ChestRevealData {
  chest: TreasureChest;
  /** true → the chest opened empty (پوچ) */
  pouch: boolean;
  /** BombGold actually credited (0 when pouch) */
  gold: number;
  /** store items granted (0, 1 or 2 — the golden chest grants two) */
  itemIds: string[];
  /** opened through the admin free-test mode */
  test: boolean;
}

export interface TreasureState {
  day: string;
  /** matches finished today */
  played: number;
  /** ids of chests claimed today */
  claimed: string[];
  /** golden ticket bought today: all gold rewards ×2 */
  ticket: boolean;
}

const TREASURE_KEY = "bombclub-treasure-v1";

export function loadTreasure(): TreasureState {
  try {
    const raw = localStorage.getItem(TREASURE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<TreasureState>;
      if (p.day === todayKey()) {
        return {
          day: p.day,
          played: typeof p.played === "number" && p.played > 0 ? Math.min(TREASURE_MAX, Math.round(p.played)) : 0,
          claimed: Array.isArray(p.claimed) ? p.claimed.filter((x) => typeof x === "string") : [],
          ticket: !!p.ticket,
        };
      }
    }
  } catch {
    /* noop */
  }
  return { day: todayKey(), played: 0, claimed: [], ticket: false };
}

export function saveTreasure(t: TreasureState) {
  try {
    localStorage.setItem(TREASURE_KEY, JSON.stringify(t));
  } catch {
    /* noop */
  }
}

/** milliseconds until the daily reset (midnight, local time) */
export function treasureResetMs(): number {
  const now = new Date();
  const mid = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0);
  return Math.max(0, mid.getTime() - now.getTime());
}

/** price of the daily golden ticket (doubles today's gold rewards) */
export const GOLD_TICKET_PRICE = 2.5;

/* ————— اقلام دریافتی — reward & item journal for the player profile —————
   Every chest opened on the Treasure Path and every shop purchase is
   journaled here so the profile can show exactly what the player received. */

export interface RewardLogEntry {
  ts: number;
  /** chest = صندوق مسیر گنجینه · shop = خرید فروشگاه */
  kind: "chest" | "shop";
  label: string;
  /** store item ids granted with this entry */
  itemIds: string[];
  /** BombGold moved: positive = earned, negative = spent */
  gold: number;
  /** the chest opened empty (پوچ) */
  pouch?: boolean;
}

const REWARDS_KEY = "bombclub-rewards-v1";
const REWARDS_MAX = 40;

export function loadRewards(): RewardLogEntry[] {
  try {
    const raw = localStorage.getItem(REWARDS_KEY);
    const list = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(list)) return [];
    return list
      .filter((x) => x && typeof x === "object" && typeof (x as RewardLogEntry).ts === "number")
      .map((x) => {
        const e = x as RewardLogEntry;
        return {
          ts: e.ts,
          kind: e.kind === "shop" ? "shop" : "chest",
          label: typeof e.label === "string" ? e.label : "جوایز باشگاه",
          itemIds: Array.isArray(e.itemIds) ? e.itemIds.filter((i) => typeof i === "string") : [],
          gold: typeof e.gold === "number" && isFinite(e.gold) ? Math.round(e.gold * 100) / 100 : 0,
          pouch: !!e.pouch,
        } as RewardLogEntry;
      })
      .slice(0, REWARDS_MAX);
  } catch {
    return [];
  }
}

export function logReward(e: RewardLogEntry): RewardLogEntry[] {
  const next = [e, ...loadRewards()].slice(0, REWARDS_MAX);
  try {
    localStorage.setItem(REWARDS_KEY, JSON.stringify(next));
  } catch {
    /* noop */
  }
  return next;
}

/** Featured club leaderboard (برترین کاربران) — refreshed live in demo. */
export interface TopPlayer {
  name: string;
  tag: string;
  level: number;
  coins: number;
  color: string;
  you?: boolean;
}

export const TOP_PLAYERS: TopPlayer[] = [
  { name: "Parsa_Pro", tag: "الماسی", level: 17, coins: 342, color: "linear-gradient(160deg,#8a63ff,#3b1d8f)" },
  { name: "RezaKing", tag: "الماسی", level: 14, coins: 129, color: "linear-gradient(160deg,#ff8a6b,#8c1d12)" },
  { name: "Amir_77", tag: "VIP", level: 11, coins: 48.5, color: "linear-gradient(160deg,#ffd76b,#a86a10)" },
  { name: "Sina_VIP", tag: "طلایی", level: 12, coins: 41.2, color: "linear-gradient(160deg,#f7dc94,#b07a1c)" },
  { name: "Sara.Queen", tag: "طلایی", level: 9, coins: 21.8, color: "linear-gradient(160deg,#ff8fc2,#8c2051)" },
  { name: "Mina.Club", tag: "نقره‌ای", level: 8, coins: 16.7, color: "linear-gradient(160deg,#dfe8f2,#7a8ca0)" },
  { name: "Niloofar", tag: "نقره‌ای", level: 6, coins: 7200, color: "linear-gradient(160deg,#7ef2c2,#128552)" },
];
